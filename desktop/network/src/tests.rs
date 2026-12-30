use super::*;
use serde_json::json;
use std::{
    fs,
    io::{Read, Write},
    net::TcpStream,
    path::PathBuf,
    sync::atomic::AtomicU64,
    time::Instant,
};

const HELLO: &str = "CONNECT fixture.invalid:443 HTTP/1.1\r\nHost: fixture.invalid\r\n\r\n";
const OK: &str = "HTTP/1.1 200 Connection Established\r\n\r\n";

struct Sandbox(PathBuf);
impl Sandbox {
    fn new() -> Self {
        static INDEX: AtomicU64 = AtomicU64::new(0);
        let root = std::env::temp_dir().join(format!(
            "jozmoz-net-{}-{}",
            std::process::id(),
            INDEX.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir(&root).unwrap();
        Self(root)
    }
}
impl Drop for Sandbox {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn fake() -> (TcpListener, Value) {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
    let profile = json!({"id":"demo","proxy":{"host":"127.0.0.1","port":listener.local_addr().unwrap().port(),"type":"http"}});
    (listener, profile)
}

fn client(relay: &Relay, request: &str) -> TcpStream {
    let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, relay.port())).unwrap();
    stream
        .set_read_timeout(Some(Duration::from_secs(6)))
        .unwrap();
    stream.write_all(request.as_bytes()).unwrap();
    stream
}

fn reply(relay: &Relay, request: &str) -> Vec<u8> {
    let mut message = Vec::new();
    client(relay, request).read_to_end(&mut message).unwrap();
    message
}

fn read_header(s: &mut TcpStream) -> String {
    let mut data = Vec::new();
    let mut b = [0];
    while !data.ends_with(b"\r\n\r\n") && data.len() < 65536 {
        s.read_exact(&mut b).unwrap();
        data.push(b[0]);
    }
    String::from_utf8(data).unwrap()
}

#[test]
fn blocks_local_and_alternate_targets_before_sending_upstream() {
    let dir = Sandbox::new();
    let (proxy, p) = fake();
    let relay = start(&dir.0, &p).unwrap();
    for target in [
        "localhost",
        "foo.localhost.",
        "0x7f000001",
        "127.0.0.1",
        "127.1",
        "0177.0.0.1",
        "2130706433",
        "169.254.169.254",
        "[::ffff:7f00:1]",
        "[::1]",
        "[fe80::1]",
        "[2002:7f00::]",
        "10.1.2.3",
        "172.16.0.5",
        "192.168.0.254",
        "100.100.100.100",
        "224.1.2.3",
        "a.internal",
        "local.lan",
        "user:pass@site.test",
    ] {
        for req in [
            format!("CONNECT {target}:443"),
            format!("GET http://{target}/"),
        ] {
            assert!(
                reply(&relay, &format!("{req} HTTP/1.1\r\n\r\n")).starts_with(b"HTTP/1.1 403"),
                "{req}"
            );
        }
    }
    for request in [
        "CONNECT fixture.invalid:22 HTTP/1.1",
        "GET /relative HTTP/1.1",
        "GET https://fixture.invalid/ HTTP/1.1",
        "POST http://fixture.invalid HTTP/1.1\r\nContent-Length: 0\r\nTransfer-Encoding: chunked",
        "POST http://fixture.invalid HTTP/1.1\r\nContent-Length: 1\r\nContent-Length: 2",
    ] {
        assert!(reply(&relay, &format!("{request}\r\n\r\n")).starts_with(b"HTTP/1.1 403"));
    }
    proxy.set_nonblocking(true).unwrap();
    assert_eq!(
        proxy.accept().unwrap_err().kind(),
        io::ErrorKind::WouldBlock
    );
}

#[test]
fn connect_forwards_pipelined_payload_and_replaces_client_credentials() {
    let dir = Sandbox::new();
    let (proxy, mut profile) = fake();
    profile["proxy"]["username"] = json!("test");
    profile["proxy"]["password"] = json!("abc");
    let relay = start(&dir.0, &profile).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        let req = read_header(&mut s);
        assert!(req.starts_with("CONNECT fixture.invalid:443 HTTP/1.1"));
        assert!(req.contains("Proxy-Authorization: Basic dGVzdDphYmM=\r\n"));
        assert!(!req.contains("bad"));
        s.write_all(format!("{OK}first").as_bytes()).unwrap();
        let mut body = [0; 4];
        s.read_exact(&mut body).unwrap();
        assert_eq!(&body, b"ping");
        s.write_all(b"pong").unwrap();
    });
    let back = reply(
        &relay,
        "CONNECT fixture.invalid:443 HTTP/1.1\r\nProxy-Authorization: Basic bad\r\n\r\nping",
    );
    assert_eq!(back, format!("{OK}firstpong").as_bytes());
    server.join().unwrap();
    let stats = relay.stats();
    assert_eq!(stats["up"], 4);
    assert_eq!(stats["down"], 9);
    assert_eq!(stats["day"], 13);
    drop(relay);
    assert_eq!(usage(&dir.0, "demo")["month"], 13);
}

#[test]
fn static_windows_routing_no_local_dns_and_no_http_pipelining() {
    let dir = Sandbox::new();
    let (proxy, profile) = fake();
    let port = proxy.local_addr().unwrap().port();
    let routes = Routes::parse(
        &format!("http=127.0.0.1:{port};https=127.0.0.1:1"),
        "*.bypass.test;<local>",
    )
    .unwrap();
    let direct = Target::parse(&Url::parse("http://www.bypass.test").unwrap(), false).unwrap();
    assert!(routes.select(&direct, false).is_none());
    let relay = launch(&dir.0, &profile, routes).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        let req = read_header(&mut s);
        assert!(req.starts_with("POST http://fixture.invalid/path?q=1 HTTP/1.1"));
        assert!(req.contains("Host: fixture.invalid\r\n"));
        assert!(!req.contains("bad"));
        let mut bytes = [0; 4];
        s.read_exact(&mut bytes).unwrap();
        assert_eq!(&bytes, b"body");
        s.set_read_timeout(Some(Duration::from_millis(120)))
            .unwrap();
        assert!(s.read(&mut bytes).is_err());
        s.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK")
            .unwrap();
    });
    let body = reply(
        &relay,
        "POST http://fixture.invalid/path?q=1 HTTP/1.1\r\nHost: bad\r\nProxy-Authorization: bad\r\nContent-Length: 4\r\n\r\nbodyGET http://localhost/ HTTP/1.1\r\n\r\n",
    );
    assert!(body.ends_with(b"OK"));
    server.join().unwrap();
}

#[test]
fn socks5_auth_remote_resolution_and_chunked_http() {
    let dir = Sandbox::new();
    let (proxy, mut p) = fake();
    p["proxy"]["type"] = json!("socks5");
    p["proxy"]["username"] = json!("u");
    p["proxy"]["password"] = json!("p");
    let relay = start(&dir.0, &p).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        for (expected, reply) in [
            (&b"\x05\x01\x02"[..], &b"\x05\x02"[..]),
            (b"\x01\x01u\x01p", b"\x01\x00"),
            (
                b"\x05\x01\x00\x03\x0ffixture.invalid\x00\x50",
                b"\x05\x00\x00\x01\x00\x00\x00\x00\x00\x00",
            ),
        ] {
            let mut bytes = vec![0; expected.len()];
            s.read_exact(&mut bytes).unwrap();
            assert_eq!(bytes, expected);
            s.write_all(reply).unwrap();
        }
        let req = read_header(&mut s);
        assert!(req.starts_with("POST /path HTTP/1.1"));
        assert!(!req.contains("Proxy-Authorization"));
        let mut body = [0; 14];
        s.read_exact(&mut body).unwrap();
        assert_eq!(&body, b"4\r\nbody\r\n0\r\n\r\n");
        s.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK")
            .unwrap();
    });
    assert!(reply(&relay,"POST http://fixture.invalid/path HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n4\r\nbody\r\n0\r\n\r\n").ends_with(b"OK"));
    server.join().unwrap();
}

#[test]
fn broken_dedicated_proxy_fails_closed_and_sets_status() {
    let dir = Sandbox::new();
    let (proxy, p) = fake();
    let relay = start(&dir.0, &p).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        read_header(&mut s);
        s.write_all(b"HTTP/1.1 407 Authentication required\r\n\r\n")
            .unwrap();
    });
    assert!(reply(&relay, HELLO).starts_with(b"HTTP/1.1 502"));
    assert_eq!(relay.stats()["failed"], true);
    server.join().unwrap();
    assert!(start(&dir.0, &json!({"id":"bad","proxy":{"host":"","port":8080}})).is_err());
    assert!(Routes::parse("ftp=127.0.0.1:8888", "").is_err());
}

#[test]
fn concurrent_sessions_share_one_persistent_cap_and_block_further_dials() {
    let dir = Sandbox::new();
    let (proxy, mut p) = fake();
    p["dailyMiB"] = json!(1);
    p["monthlyMiB"] = json!(3);
    let relay = start(&dir.0, &p).unwrap();
    assert!(start(&dir.0, &p).is_err());
    let mut a = client(&relay, HELLO);
    let mut b = client(&relay, HELLO);
    let (mut one, _) = proxy.accept().unwrap();
    let (mut two, _) = proxy.accept().unwrap();
    read_header(&mut one);
    read_header(&mut two);
    let server = thread::spawn(move || {
        for socket in [&mut one, &mut two] {
            socket.write_all(OK.as_bytes()).unwrap();
        }
        for _ in 0..48 {
            for socket in [&mut one, &mut two] {
                let _ = socket.write_all(&[7; 16384]);
            }
        }
    });
    // Drain both windows together, so one stalled socket cannot block the other.
    let drain = |stream: &mut TcpStream| {
        let mut bytes = Vec::new();
        if let Err(e) = stream.read_to_end(&mut bytes) {
            assert_eq!(e.kind(), io::ErrorKind::ConnectionReset);
        }
        assert!(bytes.starts_with(OK.as_bytes()));
        bytes.len() - OK.len()
    };
    let first = thread::spawn(move || drain(&mut a));
    let second = drain(&mut b);
    server.join().unwrap();
    assert_eq!(first.join().unwrap() + second, 1_048_576);
    assert_eq!(relay.stats()["blocked"], true);
    drop(relay);
    let relay = start(&dir.0, &p).unwrap();
    assert_eq!(relay.stats()["month"], 1_048_576);
    assert!(reply(&relay, HELLO).starts_with(b"HTTP/1.1 429"));
    assert_eq!(relay.stats()["down"], 0);
}

#[test]
fn aggregate_pacing_and_drop_closes_active_tunnels() {
    for direction in ["download", "upload"] {
        let dir = Sandbox::new();
        let (proxy, mut p) = fake();
        p["bandwidth"][direction] = json!(128);
        let relay = start(&dir.0, &p).unwrap();
        let mut streams = Vec::new();
        for _ in 0..2 {
            let mut c = client(&relay, HELLO);
            let (mut s, _) = proxy.accept().unwrap();
            s.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
            read_header(&mut s);
            s.write_all(OK.as_bytes()).unwrap();
            read_header(&mut c);
            streams.push(if direction == "download" {
                (s, c)
            } else {
                (c, s)
            });
        }
        let at = Instant::now();
        for (from, _) in &mut streams {
            from.write_all(&[0; 32768]).unwrap();
        }
        for (_, to) in &mut streams {
            to.read_exact(&mut [0; 32768]).unwrap();
        }
        eprintln!(
            "64 KiB across two tabs at 128 KiB/s ({direction}): {:?}",
            at.elapsed()
        );
        assert!(at.elapsed() >= Duration::from_millis(495));
        drop(relay);
        for (mut a, mut b) in streams {
            for s in [&mut a, &mut b] {
                assert!(!matches!(s.read(&mut [0]), Ok(1..)));
            }
        }
    }
}

#[test]
fn monthly_budget_counts_upload_and_download_even_when_daily_limit_is_unlimited() {
    let dir = Sandbox::new();
    let (proxy, mut p) = fake();
    p["monthlyMiB"] = json!(1);
    let prior =
        json!({"date":chrono::Local::now().date_naive().to_string(),"day":0,"month":1048570});
    fs::write(dir.0.join("usage-demo.json"), prior.to_string()).unwrap();
    let relay = start(&dir.0, &p).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        read_header(&mut s);
        s.write_all(OK.as_bytes()).unwrap();
        let mut buf = [0; 4];
        s.read_exact(&mut buf).unwrap();
        s.write_all(b"pong").unwrap();
    });
    let data = reply(&relay, &format!("{HELLO}ping"));
    server.join().unwrap();
    assert_eq!(&data[OK.len()..], b"po");
    let stats = relay.stats();
    assert_eq!(stats["up"], 4);
    assert_eq!(stats["down"], 2);
    assert_eq!(stats["day"], 6);
    assert_eq!(stats["month"], 1_048_576);
    assert_eq!(stats["blocked"], true);
}

#[test]
fn rejects_malformed_limits_and_profiles_and_fails_closed_on_lost_usage() {
    let dir = Sandbox::new();
    let (_, profile) = fake();
    for (field, bad) in [
        ("id", json!("../id")),
        ("dailyMiB", json!(-1)),
        ("monthlyMiB", json!(1.2)),
        ("bandwidth", json!({"upload":1048577})),
    ] {
        let mut invalid = profile.clone();
        invalid[field] = bad;
        assert!(start(&dir.0, &invalid).is_err());
    }
    fs::write(dir.0.join("usage-demo.json"), "partial").unwrap();
    assert!(start(&dir.0, &profile).is_err());
    assert_eq!(usage(&dir.0, "demo")["failed"], true);
}

#[test]
fn https_proxy_rejects_plaintext_before_any_proxy_credential_is_sent() {
    let dir = Sandbox::new();
    let (proxy, mut p) = fake();
    p["proxy"]["type"] = json!("https");
    p["proxy"]["username"] = json!("user");
    p["proxy"]["password"] = json!("secret");
    let relay = start(&dir.0, &p).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        let mut buf = [0; 3];
        s.read_exact(&mut buf).unwrap();
        assert_eq!(buf[0], 22); // TLS handshake record
        s.write_all(b"HTTP/1.1 200 OK\r\n\r\n").unwrap();
    });
    assert!(reply(&relay, HELLO).starts_with(b"HTTP/1.1 502"));
    server.join().unwrap();
    assert_eq!(relay.stats()["failed"], true);
}

#[test]
fn rejected_forward_proxy_never_challenges_the_browser_or_exposes_auth() {
    let dir = Sandbox::new();
    let (proxy, mut p) = fake();
    p["proxy"]["username"] = json!("test");
    p["proxy"]["password"] = json!("abc");
    let relay = start(&dir.0, &p).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        let headers = read_header(&mut s);
        assert!(headers.contains("Proxy-Authorization: Basic dGVzdDphYmM="));
        s.write_all(b"HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 407 Authentication required\r\nProxy-Authenticate: Basic\r\n\r\ndGVzdDphYmM=").unwrap();
    });
    let back = reply(&relay, "GET http://fixture.invalid/ HTTP/1.1\r\n\r\n");
    server.join().unwrap();
    let response = String::from_utf8(back).unwrap();
    assert!(response.contains("502 Bad Gateway"));
    assert!(!response.contains("Proxy-Authenticate"));
    assert!(!response.contains("dGVzdDphYmM="));
    assert_eq!(relay.stats()["failed"], true);
}

#[test]
fn dedicated_route_stays_mandatory_after_success_then_disconnect() {
    let dir = Sandbox::new();
    let (proxy, p) = fake();
    let relay = start(&dir.0, &p).unwrap();
    let server = thread::spawn(move || {
        let (mut s, _) = proxy.accept().unwrap();
        read_header(&mut s);
        s.write_all(OK.as_bytes()).unwrap();
    });
    assert_eq!(reply(&relay, HELLO), OK.as_bytes());
    server.join().unwrap();
    for req in [HELLO, "GET http://fixture.invalid/ HTTP/1.1\r\n\r\n"] {
        assert!(reply(&relay, req).starts_with(b"HTTP/1.1 502"));
        assert_eq!(relay.stats()["failed"], true);
    }
}

#[test]
fn exact_cap_closes_idle_tunnels_without_waiting_for_new_traffic() {
    let dir = Sandbox::new();
    let (proxy, mut p) = fake();
    p["dailyMiB"] = json!(1);
    let prior =
        json!({"date":chrono::Local::now().date_naive().to_string(),"day":1048572,"month":1048572});
    fs::write(dir.0.join("usage-demo.json"), prior.to_string()).unwrap();
    let relay = start(&dir.0, &p).unwrap();
    let mut idle = client(&relay, HELLO);
    let (mut first, _) = proxy.accept().unwrap();
    read_header(&mut first);
    first.write_all(OK.as_bytes()).unwrap();
    read_header(&mut idle);
    let mut active = client(&relay, HELLO);
    let (mut next, _) = proxy.accept().unwrap();
    read_header(&mut next);
    next.write_all(OK.as_bytes()).unwrap();
    read_header(&mut active);
    next.write_all(b"last").unwrap();
    let mut data = [0; 4];
    active.read_exact(&mut data).unwrap();
    assert_eq!(&data, b"last");
    assert_eq!(relay.stats()["blocked"], true);
    for mut socket in [idle, active] {
        socket
            .set_read_timeout(Some(Duration::from_secs(2)))
            .unwrap();
        match socket.read(&mut [0]) {
            Ok(0) => (),
            Err(e) if e.kind() == io::ErrorKind::ConnectionReset => (),
            _ => panic!("tunnel still open after last permitted byte"),
        }
    }
}
