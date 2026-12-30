use super::*;
use std::io::{Read, Write};
use std::net::TcpStream;

fn initialized() -> (tempfile::TempDir, App) {
    let dir = tempfile::tempdir().unwrap();
    let mut app = App::init(dir.path().into(), env::current_exe().unwrap()).unwrap();
    app.auto = false;
    settle(&mut app);
    (dir, app)
}
fn settle(app: &mut App) {
    let limit = Instant::now() + Duration::from_secs(10);
    while app.backup == "running" && Instant::now() < limit {
        app.tick();
        thread::sleep(Duration::from_millis(10));
    }
    assert_ne!(app.backup, "running");
    assert_ne!(app.backup, "error");
}
fn request(app: &mut App, server: Option<&Server>, http: &str) -> String {
    let listener = server.or(app.api.as_ref()).unwrap();
    let addr = listener.server_addr().to_string();
    let mut tcp = TcpStream::connect(&addr).unwrap();
    tcp.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
    let frame = http.replace("HOST", &addr);
    write!(tcp, "{frame}\r\nConnection: close\r\n\r\n").unwrap();
    let req = listener
        .recv_timeout(Duration::from_secs(3))
        .unwrap()
        .unwrap();
    if server.is_none() {
        app.api_request(req)
    } else {
        app.manager_request(req, &addr, "/test/")
    };
    let mut body = String::new();
    tcp.read_to_string(&mut body).unwrap();
    body
}

#[test]
fn api_off_by_default_and_locked() {
    let (_d, mut a) = initialized();
    assert!(a.api.is_none());
    let port = std::net::TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    a.configure(true, port, false).unwrap();
    let valid = format!(
        "GET /api/v1/profiles HTTP/1.1\r\nHost: HOST\r\nAuthorization: Bearer {}",
        a.token
    );
    let denied = request(&mut a, None, "GET /api/v1/profiles HTTP/1.1\r\nHost: HOST");
    assert!(denied.starts_with("HTTP/1.1 401"));
    a.rows[0]["proxy"] = json!({"password":"fixture-private-field"});
    let ok = request(&mut a, None, &valid);
    assert!(ok.starts_with("HTTP/1.1 200") && !ok.contains("fixture-private-field"));
    let cross = request(
        &mut a,
        None,
        &format!("{valid}\r\nOrigin: https://example.invalid"),
    );
    assert!(cross.starts_with("HTTP/1.1 403"));
    a.locked = true;
    assert!(request(&mut a, None, &valid).starts_with("HTTP/1.1 423"));
    a.locked = false;
    a.configure(true, port, true).unwrap();
    assert!(request(&mut a, None, &valid).starts_with("HTTP/1.1 401"));
}
#[test]
fn origin_token_authority_and_escaping() {
    let (_d, mut a) = initialized();
    let server = Server::http("127.0.0.1:0").unwrap();
    a.rows[0]["name"] = json!("<script>not executable</script>");
    for req in [
        "GET / HTTP/1.1\r\nHost: HOST",
        "GET /test/ HTTP/1.1\r\nHost: bad.example",
        "POST /test/do HTTP/1.1\r\nHost: HOST\r\nOrigin: http://bad.example\r\nContent-Length: 0",
    ] {
        assert!(request(&mut a, Some(&server), req).starts_with("HTTP/1.1 403"));
    }
    let body = request(&mut a, Some(&server), "GET /test/ HTTP/1.1\r\nHost: HOST");
    assert!(
        body.contains("script-src 'none'")
            && !body.contains("<script>")
            && body.contains("&lt;script&gt;")
    );
    a.locked = true;
    let locked = request(
        &mut a,
        Some(&server),
        "GET /test/meter HTTP/1.1\r\nHost: HOST",
    );
    assert!(!locked.contains("not executable") && locked.contains("unlock"));
}
#[test]
fn recovery_after_manager_edits() {
    let (_d, mut a) = initialized();
    let id = s(&a.rows[0], "id");
    let name = s(&a.rows[0], "name");
    let mut form = Form::from([
        ("op".into(), "save".into()),
        ("name".into(), "Demo".into()),
        ("route".into(), "system".into()),
        ("id".into(), id),
        ("monthlyMiB".into(), "۸۰".into()),
    ]);
    a.act(&form).unwrap();
    settle(&mut a);
    assert_eq!(load(&a.root).unwrap()[0]["monthlyMiB"], 80);
    form.insert("op".into(), "restore".into());
    assert!(a.act(&form).is_err());
    form.insert("confirm".into(), "yes".into());
    a.act(&form).unwrap();
    settle(&mut a);
    assert_eq!(a.rows[0]["name"], name);
}
#[test]
fn view_bilingual_no_embedded_secret() {
    let (_d, mut a) = initialized();
    let id = s(&a.rows[0], "id");
    a.rows[0]["proxy"] = json!({"password":"fixture-only-secret"});
    for lang in [true, false] {
        a.fa = lang;
        for page in [
            "",
            "meter",
            "security",
            "edit",
            "pulse",
            "proxies",
            "dashboard",
        ] {
            let body = view::page(&a, page, &Form::from([("id".into(), id.clone())]));
            assert!(!body.contains("fixture-only-secret") && !body.contains("<script"));
            assert!(body.contains(if lang { "dir=\"rtl\"" } else { "dir=\"ltr\"" }));
        }
    }
}
#[test]
fn locked_shortcuts_and_changes() {
    let (_d, mut a) = initialized();
    a.locked = true;
    assert!(a.launch("profile-default-01").is_err());
    assert!(a.act(&Form::from([("op".into(), "save".into())])).is_err());
    assert!(
        a.act(&Form::from([("op".into(), "backup".into())]))
            .is_err()
    );
}
