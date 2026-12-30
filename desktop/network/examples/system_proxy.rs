//! Opt-in connectivity smoke test. No personal profiles, credentials or cookies.
//! cargo run -p jozmoz-network --example system_proxy
use jozmoz_network::{Relay, start};
use serde_json::json;
use std::{
    fs,
    io::{BufRead, BufReader, Read, Write},
    net::{Ipv4Addr, TcpStream},
    time::Duration,
};

fn head(relay: &Relay, host: &str) -> Result<u16, &'static str> {
    let mut socket =
        TcpStream::connect((Ipv4Addr::LOCALHOST, relay.port())).map_err(|_| "relay unavailable")?;
    socket
        .set_read_timeout(Some(Duration::from_secs(25)))
        .map_err(|_| "timeout configuration")?;
    socket
        .write_all(format!("CONNECT {host}:443 HTTP/1.1\r\nHost: {host}:443\r\n\r\n").as_bytes())
        .map_err(|_| "proxy request")?;
    let mut response = Vec::new();
    let mut single = [0];
    while !response.ends_with(b"\r\n\r\n") && response.len() < 1024 {
        socket
            .read_exact(&mut single)
            .map_err(|_| "proxy response")?;
        response.push(single[0]);
    }
    if !response.starts_with(b"HTTP/1.1 200 ") {
        return Err("proxy CONNECT rejected");
    }
    let mut tls = native_tls::TlsConnector::new()
        .map_err(|_| "TLS configuration")?
        .connect(host, socket)
        .map_err(|_| "TLS handshake")?;
    tls.write_all(
        format!("HEAD / HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n\r\n").as_bytes(),
    )
    .map_err(|_| "HTTP request")?;
    let mut line = String::new();
    BufReader::new(tls.take(1024))
        .read_line(&mut line)
        .map_err(|_| "HTTP response")?;
    line.split_whitespace()
        .nth(1)
        .and_then(|str| str.parse::<u16>().ok())
        .ok_or("invalid status")
}

fn main() {
    let root = std::env::temp_dir().join(format!("jozmoz-system-proxy-{}", std::process::id()));
    fs::create_dir(&root).unwrap();
    let mut failures = 0;
    for limited in [false, true] {
        let mut p = json!({"id":"fixture"});
        if limited {
            p["bandwidth"] = json!({"download":512,"upload":128});
        }
        let relay = start(&root, &p).expect("system routing");
        for host in ["example.com", "whoer.net"] {
            let status = head(&relay, host);
            println!("host={host} limited={limited} status={status:?}");
            if !matches!(status, Ok(200..=399)) {
                failures += 1;
            }
        }
    }
    fs::remove_dir_all(&root).unwrap();
    assert_eq!(failures, 0);
}
