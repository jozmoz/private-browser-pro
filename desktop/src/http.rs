use super::*;
use std::io::Read;
use subtle::ConstantTimeEq;
use tiny_http::{Header, Method, Response};

fn header(r: &Request, name: &'static str) -> String {
    r.headers()
        .iter()
        .find(|h| h.field.equiv(name))
        .map(|h| h.value.to_string())
        .unwrap_or_default()
}
fn send(req: Request, status: u16, ct: &str, body: impl Into<Vec<u8>>, headers: &[(&str, &str)]) {
    let mut res = Response::from_data(body).with_status_code(status);
    for &(k,v) in [
 ("Content-Type",ct),("Cache-Control","no-store"),("Referrer-Policy","same-origin"),
 ("Cross-Origin-Resource-Policy","same-origin"),("X-Content-Type-Options","nosniff"),
 ("Content-Security-Policy","default-src 'none'; script-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'; style-src 'self'; img-src 'self'; frame-src 'self'"),
 ("Permissions-Policy","camera=(), microphone=(), geolocation=()")
 ].iter().chain(headers){
 if let Ok(h)=Header::from_bytes(k,v){res.add_header(h)}
 }
    let _ = req.respond(res);
}
fn api_json(req: Request, status: u16, v: V) {
    send(req, status, "application/json", v.to_string(), &[])
}
fn forbidden(req: Request) {
    send(req, 403, "text/plain", "Forbidden", &[])
}
fn form_parse(raw: &[u8]) -> Form {
    url::form_urlencoded::parse(raw).into_owned().collect()
}
fn redact(row: &V) -> V {
    let mut v = row.clone();
    if let Some(p) = v.get_mut("proxy").filter(|x| x.is_object()) {
        p["hasAuth"] = json!(!s(p, "password").is_empty() || !s(p, "username").is_empty());
        p["password"] = json!("");
    }
    v
}
impl App {
    pub fn load_api(&mut self) -> R<()> {
        let cfg = read_json(&self.root.join("api-config.json"))?;
        self.port = cfg["port"]
            .as_u64()
            .filter(|n| (1024..=65535).contains(n))
            .unwrap_or(39145) as u16;
        let secret = s(&cfg, "token");
        if !secret.is_empty() {
            self.token = db::unprotect_token_at(&self.root, &secret)?;
        }
        if cfg["enabled"] == true {
            self.configure(true, self.port, false)?
        }
        Ok(())
    }
    pub fn configure(&mut self, enabled: bool, port: u16, rotate: bool) -> R<()> {
        let token = if rotate || self.token.len() < 32 {
            format!("{}{}", uid(), uid())
        } else {
            self.token.clone()
        };
        let new = if enabled && (self.api.is_none() || port != self.port) {
            Some(Server::http(("127.0.0.1", port)).map_err(|_| "API_PORT")?)
        } else {
            None
        };
        db::write_json(
            &self.root,
            "api-config.json",
            &json!({"enabled":enabled,"port":port,"token":db::protect_token(&token)?}),
        )?;
        if !enabled {
            self.api = None
        } else if new.is_some() {
            self.api = new
        }
        self.port = port;
        self.token = token;
        Ok(())
    }
    pub fn api_request(&mut self, req: Request) {
        if !jozmoz::policy::allowed_host(&header(&req, "host"), self.port)
            || !header(&req, "origin").is_empty()
        {
            return forbidden(req);
        }
        let auth = header(&req, "authorization");
        if self.token.len() < 32
            || !bool::from(
                auth.strip_prefix("Bearer ")
                    .unwrap_or_default()
                    .as_bytes()
                    .ct_eq(self.token.as_bytes()),
            )
        {
            return api_json(req, 401, json!({"ok":false,"error":"UNAUTHORIZED"}));
        }
        if self.locked {
            return api_json(req, 423, json!({"ok":false,"error":"VAULT_LOCKED"}));
        }
        let url = req.url().to_owned();
        match (req.method(), url.as_str()) {
            (Method::Get, "/api/v1/profiles") => api_json(
                req,
                200,
                json!({"ok":true,"profiles":self.rows.iter().map(redact).collect::<Vec<_>>()}),
            ),
            (Method::Get, "/api/v1/status") => {
                let running: Vec<_> = self.running.keys().collect();
                let counts: BTreeMap<_, _> = running.iter().map(|id| (*id, 1)).collect();
                api_json(
                    req,
                    200,
                    json!({"ok":true,"running":{"running":running,"counts":counts},"engine":"jozmoz"}),
                )
            }
            (Method::Post, path) if path.starts_with("/api/v1/profiles/") => {
                let (id, op) = path
                    .trim_start_matches("/api/v1/profiles/")
                    .split_once('/')
                    .unwrap_or_default();
                if !safe_id(id) || self.position(id).is_err() || !matches!(op, "launch" | "stop") {
                    return api_json(req, 404, json!({"ok":false,"error":"NOT_FOUND"}));
                }
                let result = if op == "launch" {
                    self.launch(id)
                } else {
                    self.running
                        .get_mut(id)
                        .ok_or("NOT_RUNNING".into())
                        .map(|r| r.stop())
                };
                match result {
                    Ok(()) => api_json(
                        req,
                        200,
                        json!({"ok":true,"profileId":id,"stopped":u8::from(op=="stop")}),
                    ),
                    Err(e) => api_json(req, 409, json!({"ok":false,"error":e})),
                }
            }
            _ => api_json(req, 404, json!({"ok":false,"error":"NOT_FOUND"})),
        }
    }
    pub fn manager_request(&mut self, mut req: Request, host: &str, key: &str) {
        if header(&req, "host") != host || !req.url().starts_with(key) {
            return forbidden(req);
        }
        let url = req.url()[key.len()..].to_owned();
        let (page, q) = url.split_once('?').unwrap_or((&url, ""));
        if req.method() == &Method::Get {
            match page {
                "app.css" => return send(req, 200, "text/css", include_str!("app.css"), &[]),
                "icon" => {
                    return send(
                        req,
                        200,
                        "image/x-icon",
                        include_bytes!("../../jozmoz.ico").as_slice(),
                        &[],
                    );
                }
                _ => {}
            }
            let body = view::page(self, page, &form_parse(q.as_bytes()));
            if !matches!(page, "meter" | "pulse") {
                self.notice.clear();
            }
            return send(req, 200, "text/html; charset=utf-8", body, &[]);
        }
        if req.method() != &Method::Post
            || page != "do"
            || header(&req, "origin") != format!("http://{host}")
            || !header(&req, "content-type").starts_with("application/x-www-form-urlencoded")
            || req.body_length().is_none_or(|l| l > 2_000_000)
        {
            return forbidden(req);
        }
        let mut bytes = Vec::new();
        if req
            .as_reader()
            .take(2_000_001)
            .read_to_end(&mut bytes)
            .is_err()
            || bytes.len() > 2_000_000
        {
            return forbidden(req);
        }
        let f = form_parse(&bytes);
        let op = field(&f, "op");
        let dest;
        if !self.locked && matches!(op, "cookies" | "cookies-json" | "cookies-net") {
            let id = field(&f, "id");
            let result = self
                .position(id)
                .and_then(|_| browser::storage(&self.root, id))
                .and_then(|dir| {
                    if op == "cookies" {
                        db::import_cookies(&dir, field(&f, "cookies")).map(|_| None)
                    } else {
                        db::export_cookies(&dir, op == "cookies-net").map(Some)
                    }
                });
            match result {
                Ok(Some(data)) => {
                    return send(
                        req,
                        200,
                        "application/octet-stream",
                        data,
                        &[(
                            "Content-Disposition",
                            if op == "cookies-net" {
                                "attachment; filename=staged.txt"
                            } else {
                                "attachment; filename=staged.json"
                            },
                        )],
                    );
                }
                Ok(None) => self.notice = "SAVED".into(),
                Err(e) => self.notice = e,
            }
            dest = "";
        } else if !self.locked && op == "export" {
            match db::export(&self.root, field(&f, "pw")) {
                Ok(bundle) => {
                    return send(
                        req,
                        200,
                        "application/octet-stream",
                        bundle,
                        &[(
                            "Content-Disposition",
                            "attachment; filename=jozmoz-backup.jozmoz",
                        )],
                    );
                }
                Err(e) => {
                    self.notice = e;
                    dest = "security";
                }
            }
        } else {
            match self.act(&f) {
                Ok(next) => {
                    dest = next;
                    self.notice = match op {
                        "lang" | "unlock" | "lock" | "launch" | "stop" | "stop-all" => "",
                        "shortcut" => "SHORTCUT_READY",
                        "backup" | "update" => "STARTED",
                        _ => "SAVED",
                    }
                    .into();
                }
                Err(e) => {
                    self.notice = e;
                    dest = match op {
                        "proxy-add" | "test" | "proxy-import" => "proxies",
                        "import" | "api" | "restore" | "password" => "security",
                        _ => "",
                    }
                }
            }
        }
        if matches!(op, "stop" | "stop-all" | "bulk") {
            let until = Instant::now() + Duration::from_millis(1250);
            if op != "bulk" || field(&f, "mode") == "stop" {
                while Instant::now() < until
                    && self.running.iter_mut().any(|(id, r)| {
                        let requested = op == "stop-all"
                            || id == field(&f, "id")
                            || f.contains_key(&format!("select-{id}"));
                        requested && matches!(r.child.try_wait(), Ok(None))
                    })
                {
                    thread::sleep(Duration::from_millis(60));
                }
                self.sample();
            }
        }
        send(
            req,
            303,
            "text/plain",
            "",
            &[("Location", &format!("{key}{dest}"))],
        )
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn redact_proxy() {
        let p = json!({"proxy":{"password":"sensitive","username":"abc","port":8080}});
        let out = redact(&p);
        assert!(!out.to_string().contains("sensitive"));
        assert_eq!(out["proxy"]["hasAuth"], true);
        assert_eq!(p["proxy"]["password"], "sensitive");
    }
    #[test]
    fn form_roundtrip() {
        assert_eq!(
            form_parse("name=%D8%A8%D9%87+%26+x".as_bytes())["name"],
            "به & x"
        );
    }
}
