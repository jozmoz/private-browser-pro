//! Destination validation, system route selection and authenticated tunnels.
use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::Value;
use std::{io, net::IpAddr};
use tokio::{
    io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt, BufReader},
    net::TcpStream,
};
use url::{Host, Url};

use crate::protocol::read_head;
pub(crate) trait Stream: AsyncRead + AsyncWrite + Send + Unpin {}
impl<T: AsyncRead + AsyncWrite + Send + Unpin> Stream for T {}
pub(crate) type Socket = Box<dyn Stream>;

fn invalid() -> io::Error {
    io::ErrorKind::InvalidData.into()
}

fn public(ip: IpAddr) -> bool {
    match ip.to_canonical() {
        IpAddr::V4(v) => {
            !v.is_private()
                && !v.is_loopback()
                && !v.is_link_local()
                && !v.is_documentation()
                && !matches!(
                    v.octets(),
                    [0 | 224..=255, ..]
                        | [100, 64..=127, ..]
                        | [192, 0, 0, _]
                        | [192, 88, 99, _]
                        | [198, 18 | 19, ..]
                )
        }
        IpAddr::V6(v) => {
            matches!(v.segments()[0], 0x2000..=0x3fff)
                && !matches!(
                    v.segments(),
                    [0x2001, 0..=0x1ff | 0xdb8, ..] | [0x2002, ..] | [0x3fff, ..]
                )
        }
    }
}

pub(crate) struct Target {
    pub(crate) host: String,
    pub(crate) port: u16,
    pub(crate) authority: String,
}

impl Target {
    pub(crate) fn parse(url: &Url, tunnel: bool) -> Option<Self> {
        if !url.username().is_empty() || url.password().is_some() || url.fragment().is_some() {
            return None;
        }
        let port = url.port_or_known_default()?;
        if !matches!(
            port,
            80 | 443
                | 2052
                | 2053
                | 2082
                | 2083
                | 2086
                | 2087
                | 2095
                | 2096
                | 8000
                | 8008
                | 8080
                | 8081
                | 8443
                | 8880
                | 8888
                | 9443
        ) {
            return None;
        }
        let host = match url.host()? {
            Host::Domain(name) => {
                let name = name.trim_end_matches('.');
                if name.len() > 253
                    || !name.contains('.')
                    || name.split('.').any(|s| s.len() > 63 || s.is_empty())
                    || !name
                        .bytes()
                        .all(|b| b.is_ascii_alphanumeric() || b".-_".contains(&b))
                    || [
                        ".localhost",
                        ".local",
                        ".internal",
                        ".arpa",
                        ".home",
                        ".lan",
                    ]
                    .iter()
                    .any(|suffix| name.ends_with(suffix))
                {
                    return None;
                }
                name.to_owned()
            }
            Host::Ipv4(ip) if public(ip.into()) => ip.to_string(),
            Host::Ipv6(ip) if public(ip.into()) => ip.to_string(),
            _ => return None,
        };
        let mut authority = if host.contains(':') {
            format!("[{host}]")
        } else {
            host.clone()
        };
        if tunnel || port != 80 {
            authority.push_str(&format!(":{port}"));
        }
        Some(Self {
            host,
            port,
            authority,
        })
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Kind {
    Http,
    Https,
    Socks5,
}

#[derive(Clone)]
pub(crate) struct Proxy {
    kind: Kind,
    host: String,
    port: u16,
    user: String,
    pass: String,
}

impl Proxy {
    pub(crate) fn parse(v: &Value) -> Result<Self, String> {
        let mut host = v["host"].as_str().unwrap_or_default().trim();
        if host.starts_with('[') && host.ends_with(']') {
            host = &host[1..host.len() - 1];
        }
        if host.is_empty()
            || host.len() > 253
            || !host
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b".-_:".contains(&b))
            || (host.contains(':') && host.parse::<IpAddr>().is_err())
        {
            return Err("INVALID_PROXY".into());
        }
        let port = v["port"]
            .as_u64()
            .and_then(|n| u16::try_from(n).ok())
            .or_else(|| v["port"].as_str()?.parse().ok())
            .filter(|&n| n > 0)
            .ok_or("INVALID_PROXY")?;
        let kind = match v["type"]
            .as_str()
            .unwrap_or("http")
            .to_ascii_lowercase()
            .as_str()
        {
            "http" => Kind::Http,
            "https" => Kind::Https,
            "socks5" => Kind::Socks5,
            _ => return Err("UNSUPPORTED_PROXY".into()),
        };
        let user = v["username"].as_str().unwrap_or_default().to_owned();
        let pass = v["password"].as_str().unwrap_or_default().to_owned();
        if user.len() > 256
            || pass.len() > 256
            || user.chars().chain(pass.chars()).any(char::is_control)
            || (kind == Kind::Socks5
                && (!user.is_empty() || !pass.is_empty())
                && (user.is_empty() || pass.is_empty() || user.len() > 255 || pass.len() > 255))
            || (kind != Kind::Socks5 && user.contains(':'))
        {
            return Err("INVALID_PROXY_AUTH".into());
        }
        Ok(Self {
            kind,
            host: host.into(),
            port,
            user,
            pass,
        })
    }

    pub(crate) fn forward_http(&self) -> bool {
        self.kind != Kind::Socks5
    }
    pub(crate) fn authorization(&self) -> String {
        if self.kind == Kind::Socks5 || (self.user.is_empty() && self.pass.is_empty()) {
            return String::new();
        }
        let token = STANDARD.encode(format!("{}:{}", self.user, self.pass));
        format!("Proxy-Authorization: Basic {token}\r\n")
    }

    async fn socks(&self, socket: &mut Socket, dest: &Target) -> io::Result<()> {
        let method = if self.user.is_empty() { 0 } else { 2 };
        socket.write_all(&[5, 1, method]).await?;
        let mut reply = [0; 2];
        socket.read_exact(&mut reply).await?;
        if reply != [5, method] {
            return Err(invalid());
        }
        if method == 2 {
            let mut msg = vec![1, self.user.len() as u8];
            msg.extend_from_slice(self.user.as_bytes());
            msg.push(self.pass.len() as u8);
            msg.extend_from_slice(self.pass.as_bytes());
            socket.write_all(&msg).await?;
            socket.read_exact(&mut reply).await?;
            if reply != [1, 0] {
                return Err(invalid());
            }
        }
        let mut msg = vec![5, 1, 0];
        match dest.host.parse::<IpAddr>() {
            Ok(IpAddr::V4(ip)) => {
                msg.push(1);
                msg.extend_from_slice(&ip.octets());
            }
            Ok(IpAddr::V6(ip)) => {
                msg.push(4);
                msg.extend_from_slice(&ip.octets());
            }
            Err(_) => {
                msg.extend_from_slice(&[3, dest.host.len() as u8]);
                msg.extend_from_slice(dest.host.as_bytes());
            }
        }
        msg.extend_from_slice(&dest.port.to_be_bytes());
        socket.write_all(&msg).await?;
        let mut header = [0; 4];
        socket.read_exact(&mut header).await?;
        if header[..3] != [5, 0, 0] {
            return Err(invalid());
        }
        let count = match header[3] {
            1 => 4,
            4 => 16,
            3 => socket.read_u8().await? as usize,
            _ => return Err(invalid()),
        };
        socket.read_exact(&mut vec![0; count + 2]).await?;
        Ok(())
    }

    async fn dial(&self, target: &Target, tunnel: bool) -> io::Result<Socket> {
        let stream = TcpStream::connect((self.host.as_str(), self.port)).await?;
        stream.set_nodelay(true)?;
        let mut s: Socket = Box::new(stream);
        if self.kind == Kind::Https {
            s = secure(s, &self.host).await?;
        }
        if self.kind == Kind::Socks5 {
            self.socks(&mut s, target).await?;
        } else if tunnel {
            let h = &target.authority;
            s.write_all(
                format!(
                    "CONNECT {h} HTTP/1.1\r\nHost: {h}\r\n{}\r\n",
                    self.authorization()
                )
                .as_bytes(),
            )
            .await?;
            let mut reader = BufReader::new(s);
            let head = read_head(&mut reader).await?;
            let mut fields = [httparse::EMPTY_HEADER; 128];
            let mut response = httparse::Response::new(&mut fields);
            if !response.parse(&head).is_ok_and(|state| state.is_complete())
                || !matches!(response.code, Some(200..=299))
            {
                return Err(invalid());
            }
            // BufReader retains bytes pipelined with the CONNECT reply.
            return Ok(Box::new(reader));
        }
        Ok(s)
    }
}

pub(crate) async fn secure(stream: Socket, host: &str) -> io::Result<Socket> {
    let connector = native_tls::TlsConnector::new().map_err(io::Error::other)?;
    let tls = tokio_native_tls::TlsConnector::from(connector)
        .connect(host, stream)
        .await
        .map_err(io::Error::other)?;
    Ok(Box::new(tls))
}

#[derive(Default)]
pub(crate) struct Routes {
    http: Option<Proxy>,
    https: Option<Proxy>,
    bypass: Vec<String>,
}

impl Routes {
    pub(crate) fn load(proxy: &Value) -> Result<Self, String> {
        if !proxy.is_null() && proxy["enabled"] != false {
            let server = Proxy::parse(proxy)?;
            return Ok(Self {
                http: Some(server.clone()),
                https: Some(server),
                bypass: vec![],
            });
        }
        Self::system()
    }

    #[cfg(windows)]
    fn system() -> Result<Self, String> {
        use winreg::{RegKey, enums::HKEY_CURRENT_USER};
        let options = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Internet Settings")
            .map_err(|_| "SYSTEM_PROXY_UNAVAILABLE")?;
        let pac = options
            .get_value::<String, _>("AutoConfigURL")
            .unwrap_or_default();
        if !pac.trim().is_empty() {
            return Err("UNSUPPORTED_SYSTEM_PAC".into());
        }
        match options.get_value::<u32, _>("ProxyEnable") {
            Ok(0) => Ok(Self::default()),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Self::default()),
            Err(_) => Err("SYSTEM_PROXY_UNAVAILABLE".into()),
            Ok(_) => Self::parse(
                &options
                    .get_value::<String, _>("ProxyServer")
                    .map_err(|_| "SYSTEM_PROXY_UNAVAILABLE")?,
                &options
                    .get_value::<String, _>("ProxyOverride")
                    .unwrap_or_default(),
            ),
        }
    }

    #[cfg(not(windows))]
    fn system() -> Result<Self, String> {
        Ok(Self::default())
    }

    #[cfg(any(windows, test))]
    pub(crate) fn parse(config: &str, bypass: &str) -> Result<Self, String> {
        let mut out = Self::default();
        let mut socks = None;
        for entry in config.split(';').map(str::trim).filter(|s| !s.is_empty()) {
            let (key, address) = entry.split_once('=').unwrap_or(("", entry));
            let key = key.trim().to_ascii_lowercase();
            if !matches!(key.as_str(), "" | "socks" | "http" | "https") {
                continue;
            }
            let default = if key == "socks" { "socks5" } else { "http" };
            let (kind, address) = address
                .trim()
                .split_once("://")
                .unwrap_or((default, address.trim()));
            let (host, port) = address.rsplit_once(':').ok_or("UNSUPPORTED_SYSTEM_PROXY")?;
            let proxy = Proxy::parse(&serde_json::json!({"type":kind,"host":host,"port":port}))?;
            match key.as_str() {
                "http" => out.http = Some(proxy),
                "https" => out.https = Some(proxy),
                "socks" => socks = Some(proxy),
                _ => {
                    out.http = Some(proxy.clone());
                    out.https = Some(proxy);
                }
            }
        }
        out.http = out.http.or_else(|| socks.clone());
        out.https = out.https.or(socks);
        if out.http.is_none() && out.https.is_none() {
            return Err("UNSUPPORTED_SYSTEM_PROXY".into());
        }
        out.bypass = bypass
            .split(';')
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .collect();
        Ok(out)
    }

    pub(crate) fn select(&self, target: &Target, tunnel: bool) -> Option<&Proxy> {
        if self.bypass.iter().any(|s| {
            s == "*"
                || s == &target.host
                || s == &target.authority
                || s.strip_prefix("*.").is_some_and(|suffix| {
                    target
                        .host
                        .strip_suffix(suffix)
                        .is_some_and(|base| base.ends_with('.'))
                })
        }) {
            return None;
        }
        if tunnel {
            self.https.as_ref()
        } else {
            self.http.as_ref()
        }
    }
}

pub(crate) async fn dial(
    proxy: Option<&Proxy>,
    target: &Target,
    tunnel: bool,
) -> io::Result<Socket> {
    if let Some(proxy) = proxy {
        return proxy.dial(target, tunnel).await;
    }
    // Resolve only direct requests. Connect to exactly the vetted address.
    let mut addresses: Vec<_> = tokio::net::lookup_host((target.host.as_str(), target.port))
        .await?
        .filter(|a| public(a.ip()))
        .collect();
    addresses.sort_by_key(|a| a.is_ipv6());
    if addresses.is_empty() {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    let socket = TcpStream::connect(addresses.as_slice()).await?;
    socket.set_nodelay(true)?;
    Ok(Box::new(socket))
}
