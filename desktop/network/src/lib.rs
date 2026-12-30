//! One loopback HTTP proxy per browser profile. Dedicated proxy credentials
//! remain in process. Dropping Relay cancels the listener and every open tunnel.
#![forbid(unsafe_code)]

mod meter;
mod protocol;
mod route;

use meter::Meter;
use route::{Proxy, Routes, Target};
use serde_json::Value;
use std::{
    io,
    net::{IpAddr, Ipv4Addr, TcpListener},
    path::Path,
    sync::{Arc, atomic::Ordering},
    thread,
    time::Duration,
};
use tokio::{
    io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
    runtime::{Builder, Runtime},
    sync::{Semaphore, oneshot},
    time::timeout,
};
use url::Url;

pub use meter::usage;

pub struct Relay {
    port: u16,
    meter: Arc<Meter>,
    stop: Option<oneshot::Sender<()>>,
    worker: Option<thread::JoinHandle<()>>,
}

impl Relay {
    pub fn port(&self) -> u16 {
        self.port
    }
    pub fn stats(&self) -> Value {
        self.meter.stats()
    }
}

impl Drop for Relay {
    fn drop(&mut self) {
        if let Some(tx) = self.stop.take() {
            let _ = tx.send(());
        }
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
    }
}

fn runtime() -> io::Result<Runtime> {
    Builder::new_current_thread()
        .enable_all()
        .max_blocking_threads(8)
        .build()
}

fn unavailable(_: io::Error) -> String {
    "NETWORK_UNAVAILABLE".into()
}

pub fn start(root: &Path, profile: &Value) -> Result<Relay, String> {
    launch(root, profile, Routes::load(&profile["proxy"])?)
}

fn launch(root: &Path, profile: &Value, routes: Routes) -> Result<Relay, String> {
    let meter = Arc::new(Meter::open(root, profile)?);
    let server = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).map_err(unavailable)?;
    server.set_nonblocking(true).map_err(unavailable)?;
    let port = server.local_addr().map_err(unavailable)?.port();
    let rt = runtime().map_err(unavailable)?;
    let listener = {
        let _enter = rt.enter();
        tokio::net::TcpListener::from_std(server).map_err(unavailable)?
    };
    let routes = Arc::new(routes);
    let shared = Arc::clone(&meter);
    let (tx, mut rx) = oneshot::channel();
    let worker=thread::Builder::new().name("profile-relay".into()).spawn(move||{
        rt.block_on(async move{
            let capacity=Arc::new(Semaphore::new(128));
            loop {
                tokio::select! {
                    _=&mut rx=>break,
                    next=listener.accept()=>{
                        let Ok((socket,peer))=next else {shared.failed.store(true,Ordering::Relaxed);break;};
                        if !peer.ip().is_loopback(){continue;}
                        let Ok(slot)=Arc::clone(&capacity).try_acquire_owned() else {continue;};
                        let routes=Arc::clone(&routes);
                        let meter=Arc::clone(&shared);
                        tokio::spawn(async move{
                            let _slot=slot;
                            let _=protocol::serve(socket,&routes,&meter).await;
                        });
                    }
                }
            }
        });
        rt.shutdown_timeout(Duration::from_millis(100));
    }).map_err(unavailable)?;
    Ok(Relay {
        port,
        meter,
        stop: Some(tx),
        worker: Some(worker),
    })
}

/// Test the actual TLS path through the supplied proxy, not a direct fallback.
/// Returns the external address without exposing upstream credentials.
pub fn test_proxy(proxy: &Value) -> Result<String, String> {
    let proxy = Proxy::parse(proxy)?;
    let rt = runtime().map_err(unavailable)?;
    let result = rt.block_on(async { timeout(Duration::from_secs(15), probe(&proxy)).await });
    rt.shutdown_timeout(Duration::from_millis(100));
    result
        .map_err(|_| "PROXY_TIMEOUT")?
        .map_err(|_| "PROXY_UNAVAILABLE".into())
}

async fn probe(proxy: &Proxy) -> io::Result<String> {
    let url = Url::parse("https://api.ipify.org/").expect("valid IP service URL");
    let target = Target::parse(&url, true).expect("allowed IP service");
    let socket = route::dial(Some(proxy), &target, true).await?;
    let mut stream = BufReader::new(route::secure(socket, &target.host).await?);
    stream
        .write_all(b"GET / HTTP/1.0\r\nHost: api.ipify.org\r\nConnection: close\r\n\r\n")
        .await?;
    let head = protocol::read_head(&mut stream).await?;
    let mut headers = [httparse::EMPTY_HEADER; 64];
    let mut response = httparse::Response::new(&mut headers);
    if !response.parse(&head).is_ok_and(|s| s.is_complete()) || response.code != Some(200) {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut body = String::new();
    stream.take(128).read_line(&mut body).await?;
    body.trim()
        .parse::<IpAddr>()
        .map(|ip| ip.to_string())
        .map_err(|_| io::ErrorKind::InvalidData.into())
}

#[cfg(test)]
mod tests;
