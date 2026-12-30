//! Decode one Chromium proxy request and rebuild HTTP framing. Do not forward
//! any browser-supplied credentials for upstream proxies or pipelined requests.
use crate::{
    meter::Meter,
    route::{self, Proxy, Routes, Target},
};
use std::{io, sync::atomic::Ordering, time::Duration};
use tokio::{
    io::{
        AsyncBufRead, AsyncBufReadExt, AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt,
        BufReader,
    },
    net::TcpStream,
    time::timeout,
};
use url::Url;

const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const IDLE: Duration = Duration::from_secs(300);
const MAX_HEAD: usize = 64 * 1024;

fn invalid() -> io::Error {
    io::ErrorKind::InvalidData.into()
}

async fn line(src: &mut (impl AsyncBufRead + Unpin), buf: &mut Vec<u8>) -> io::Result<()> {
    let max = MAX_HEAD.saturating_sub(buf.len());
    if src.take(max as u64).read_until(b'\n', buf).await? == 0 || !buf.ends_with(b"\r\n") {
        return Err(invalid());
    }
    Ok(())
}

pub(crate) async fn read_head(src: &mut (impl AsyncBufRead + Unpin)) -> io::Result<Vec<u8>> {
    let mut buf = Vec::new();
    loop {
        line(src, &mut buf).await?;
        if buf.ends_with(b"\r\n\r\n") {
            return Ok(buf);
        }
    }
}

enum Body {
    Length(u64),
    Chunked,
}

struct Request {
    target: Target,
    method: String,
    tunnel: bool,
    url: Url,
    body: Body,
    fields: Vec<u8>,
}

impl Request {
    fn parse(raw: &[u8]) -> Option<Self> {
        let mut fields = [httparse::EMPTY_HEADER; 128];
        let mut r = httparse::Request::new(&mut fields);
        if !r.parse(raw).ok()?.is_complete() || r.version? > 1 {
            return None;
        }
        let method = r.method?.to_owned();
        let tunnel = method == "CONNECT";
        let path = r.path?;
        if path.contains(['\\', '#']) || path.chars().any(char::is_control) {
            return None;
        }
        let url = if tunnel {
            if path.contains(['@', '?', '/']) {
                return None;
            }
            Url::parse(&format!("https://{path}/")).ok()?
        } else {
            let url = Url::parse(path).ok()?;
            if url.scheme() != "http" {
                return None;
            }
            url
        };
        let target = Target::parse(&url, tunnel)?;
        let mut fields = Vec::new();
        let mut body = None;
        for h in r.headers.iter() {
            match h.name.to_ascii_lowercase().as_str() {
                "host"
                | "proxy-connection"
                | "proxy-authorization"
                | "connection"
                | "keep-alive"
                | "te"
                | "upgrade"
                | "trailer" => continue,
                "transfer-encoding" => {
                    if body.is_some() || !h.value.eq_ignore_ascii_case(b"chunked") {
                        return None;
                    }
                    body = Some(Body::Chunked);
                }
                "content-length" => {
                    if body.is_some() || !h.value.iter().all(u8::is_ascii_digit) {
                        return None;
                    }
                    body = Some(Body::Length(
                        std::str::from_utf8(h.value).ok()?.parse().ok()?,
                    ));
                }
                _ => (),
            }
            fields.extend_from_slice(h.name.as_bytes());
            fields.extend_from_slice(b": ");
            fields.extend_from_slice(h.value);
            fields.extend_from_slice(b"\r\n");
        }
        if tunnel && body.is_some() {
            return None;
        }
        Some(Self {
            target,
            method,
            tunnel,
            url,
            body: body.unwrap_or(Body::Length(0)),
            fields,
        })
    }

    fn http_head(&self, proxy: Option<&Proxy>) -> Vec<u8> {
        let forward = proxy.filter(|p| p.forward_http());
        let path = if forward.is_some() {
            self.url.as_str()
        } else {
            &self.url[url::Position::BeforePath..]
        };
        let auth = forward.map(Proxy::authorization).unwrap_or_default();
        let mut head = format!(
            "{} {path} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n{auth}",
            self.method, self.target.authority
        )
        .into_bytes();
        head.extend_from_slice(&self.fields);
        head.extend_from_slice(b"\r\n");
        head
    }
}

async fn pipe<R: AsyncRead + Unpin, W: AsyncWrite + Unpin>(
    src: &mut R,
    dst: &mut W,
    meter: &Meter,
    up: bool,
    mut amount: Option<u64>,
) -> io::Result<()> {
    let mut buf = vec![0; 32768];
    loop {
        let max = amount.unwrap_or(u64::MAX).min(buf.len() as u64) as usize;
        if max == 0 {
            return Ok(());
        }
        let n = timeout(IDLE, src.read(&mut buf[..max])).await??;
        if n == 0 {
            return if amount.is_some() {
                Err(io::ErrorKind::UnexpectedEof.into())
            } else {
                Ok(())
            };
        }
        timeout(IDLE, meter.send(up, &buf[..n], dst)).await??;
        if let Some(value) = amount.as_mut() {
            *value -= n as u64;
        }
    }
}

async fn chunks<R: AsyncBufRead + Unpin, W: AsyncWrite + Unpin>(
    src: &mut R,
    dst: &mut W,
    meter: &Meter,
) -> io::Result<()> {
    let mut buf = Vec::new();
    loop {
        buf.clear();
        timeout(IDLE, line(src, &mut buf)).await??;
        let line = std::str::from_utf8(&buf[..buf.len() - 2]).map_err(|_| invalid())?;
        if !line.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(invalid());
        }
        let n = u64::from_str_radix(line, 16).map_err(|_| invalid())?;
        meter.send(true, &buf, dst).await?;
        pipe(src, dst, meter, true, Some(n)).await?;
        let mut end = [0; 2];
        timeout(IDLE, src.read_exact(&mut end)).await??;
        if end != *b"\r\n" {
            return Err(invalid());
        }
        meter.send(true, &end, dst).await?;
        if n == 0 {
            return Ok(());
        }
    }
}

async fn reject(client: &mut (impl AsyncWrite + Unpin), status: &str) -> io::Result<()> {
    client
        .write_all(
            format!("HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                .as_bytes(),
        )
        .await?;
    client.shutdown().await
}

pub(crate) async fn serve(stream: TcpStream, routes: &Routes, meter: &Meter) -> io::Result<()> {
    stream.set_nodelay(true)?;
    let mut client = BufReader::new(stream);
    let raw = timeout(CONNECT_TIMEOUT, read_head(&mut client)).await??;
    let Some(request) = Request::parse(&raw) else {
        return reject(&mut client, "403 Forbidden").await;
    };
    let exhausted = meter.stop.notified();
    if meter.blocked() {
        return reject(&mut client, "429 Quota Exceeded").await;
    }
    let proxy = routes.select(&request.target, request.tunnel);
    let forward_proxy = !request.tunnel && proxy.is_some_and(Proxy::forward_http);
    tokio::pin!(exhausted);
    let dial = timeout(
        CONNECT_TIMEOUT,
        route::dial(proxy, &request.target, request.tunnel),
    );
    let connected = tokio::select! {
        biased;
        _ = &mut exhausted => return reject(&mut client, "429 Quota Exceeded").await,
        result = dial => result,
    };
    let socket = match connected {
        Ok(Ok(s)) => {
            if !forward_proxy {
                meter.failed.store(false, Ordering::Relaxed);
            }
            s
        }
        _ => {
            // A dedicated upstream is the only possible route. Never retry direct.
            if proxy.is_some() {
                meter.failed.store(true, Ordering::Relaxed);
            }
            return reject(&mut client, "502 Bad Gateway").await;
        }
    };
    let (mut incoming, mut outgoing) = tokio::io::split(client);
    let (response, mut request_stream) = tokio::io::split(socket);
    if request.tunnel {
        outgoing
            .write_all(b"HTTP/1.1 200 Connection Established\r\n\r\n")
            .await?;
    } else {
        let headers = request.http_head(proxy);
        timeout(IDLE, meter.send(true, &headers, &mut request_stream)).await??;
    }
    let upload = async {
        if request.tunnel {
            pipe(&mut incoming, &mut request_stream, meter, true, None).await?;
            request_stream.shutdown().await?;
        } else {
            match request.body {
                Body::Length(n) => {
                    pipe(&mut incoming, &mut request_stream, meter, true, Some(n)).await?
                }
                Body::Chunked => {
                    chunks(&mut BufReader::new(incoming), &mut request_stream, meter).await?
                }
            }
        }
        Ok::<(), io::Error>(())
    };
    let download = async {
        let mut response = BufReader::new(response);
        // The local relay owns proxy credentials. Never forward an upstream
        // auth challenge or reflected proxy secrets to the browser, including
        // when a 1xx response precedes the rejection.
        if forward_proxy {
            loop {
                let head = match timeout(IDLE, read_head(&mut response)).await {
                    Ok(Ok(bytes)) => bytes,
                    _ => {
                        meter.failed.store(true, Ordering::Relaxed);
                        return reject(&mut outgoing, "502 Bad Gateway").await;
                    }
                };
                let mut fields = [httparse::EMPTY_HEADER; 128];
                let mut status = httparse::Response::new(&mut fields);
                if !status.parse(&head).is_ok_and(|s| s.is_complete())
                    || matches!(status.code, None | Some(407))
                {
                    meter.failed.store(true, Ordering::Relaxed);
                    return reject(&mut outgoing, "502 Bad Gateway").await;
                }
                let interim = matches!(status.code, Some(100..=199));
                if !interim {
                    meter.failed.store(false, Ordering::Relaxed);
                }
                timeout(IDLE, meter.send(false, &head, &mut outgoing)).await??;
                if !interim {
                    break;
                }
            }
        }
        pipe(&mut response, &mut outgoing, meter, false, None).await?;
        outgoing.shutdown().await
    };
    let transfer = async {
        tokio::pin!(download);
        tokio::select! {
            result = &mut download => result,
            result = upload => { result?; download.await }
        }
    };
    tokio::select! {
        _ = exhausted => Ok(()),
        result = transfer => result,
    }
}
