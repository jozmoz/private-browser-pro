use super::*;
use std::path::{Component, Prefix};
pub fn local_dir(path: &Path) -> bool {
    matches!(path.components().next(),Some(Component::Prefix(p)) if matches!(p.kind(),Prefix::Disk(_)))
        && path.is_absolute()
        && path
            .components()
            .skip(1)
            .all(|c| matches!(c, Component::Normal(_) | Component::RootDir))
        && !path.to_string_lossy()[2..].contains([':', '\0', '"', '<', '>', '|', '?', '*'])
}
fn number(form: &Form, key: &str, limit: u64) -> R<u64> {
    let raw = field(form, key).trim();
    if raw.is_empty() {
        return Ok(0);
    }
    let norm: String = raw
        .chars()
        .map(|c| match c {
            '۰'..='۹' => (b'0' + (c as u32 - '۰' as u32) as u8) as char,
            '٠'..='٩' => (b'0' + (c as u32 - '٠' as u32) as u8) as char,
            _ => c,
        })
        .collect();
    norm.parse()
        .ok()
        .filter(|x| *x <= limit)
        .ok_or("INVALID_NUMBER".into())
}
fn short(raw: &str, limit: usize) -> String {
    raw.trim()
        .chars()
        .filter(|c| !c.is_control())
        .take(limit)
        .collect()
}
fn proxy(f: &Form, old: &V) -> R<V> {
    let host = field(f, "host").trim();
    let port = number(f, "port", 65535)?;
    let ty = field(f, "type");
    if host.is_empty()
        || host.len() > 255
        || !host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || ".-_:[]".contains(c))
        || port == 0
        || !matches!(ty, "http" | "https" | "socks5")
    {
        return Err("PROXY_INVALID".into());
    }
    let user = short(field(f, "username"), 256);
    let mut pw = field(f, "password").to_string();
    if pw.is_empty()
        && old["host"] == host
        && old["port"] == port
        && old["username"] == user
        && old["type"] == ty
        && !f.contains_key("forget")
    {
        pw = s(old, "password");
    }
    if pw.chars().any(char::is_control) || pw.len() > 512 {
        return Err("PROXY_INVALID".into());
    }
    let mut v = if old.is_object() {
        old.clone()
    } else {
        json!({})
    };
    for (key,value) in json!({"type":ty,"host":host,"port":port,"username":user,"password":pw,"enabled":true,"name":short(field(f,"proxyname"),80)}).as_object().unwrap(){v[key]=value.clone()}
    Ok(v)
}
fn edit(f: &Form, p: &mut V, proxies: &[V]) -> R<()> {
    let name = short(field(f, "name"), 80);
    if name.is_empty() {
        return Err("NAME_REQUIRED".into());
    }
    p["name"] = json!(name);
    for (k, max) in [("group", 40), ("status", 24), ("color", 7), ("notes", 2000)] {
        p[k] = json!(short(field(f, k), max));
    }
    p["tags"] = json!(
        field(f, "tags")
            .split([',', '،'])
            .map(|x| short(x, 32))
            .filter(|x| !x.is_empty())
            .take(16)
            .collect::<Vec<_>>()
    );
    p["saveData"] = json!(!f.contains_key("temporary"));
    p["pinned"] = json!(f.contains_key("pinned"));
    p["bandwidth"] =
        json!({"download":number(f,"download",1048576)?,"upload":number(f,"upload",1048576)?});
    for k in ["dailyMiB", "monthlyMiB"] {
        p[k] = json!(number(f, k, 1_000_000_000)?);
    }
    p["sleepMinutes"] = json!(number(f, "sleepMinutes", 1440)?);
    let path = field(f, "downloadDir").trim();
    if !path.is_empty() && !local_dir(Path::new(path)) {
        return Err("DOWNLOAD_PATH".into());
    }
    p["downloadDir"] = json!(path);
    let urls = field(f, "urls")
        .lines()
        .map(str::trim)
        .filter(|x| !x.is_empty())
        .map(|x| {
            if x.contains("://") {
                x.to_string()
            } else {
                format!("https://{x}")
            }
        })
        .collect::<Vec<_>>();
    if urls.len() > 15 || urls.iter().any(|u| !browser::allowed_url(u)) {
        return Err("INVALID_URL".into());
    }
    p["startupUrl"] = json!(urls.first().cloned().unwrap_or_default());
    p["startupUrls"] = json!(urls);
    let extensions = field(f, "extensions")
        .lines()
        .map(str::trim)
        .filter(|x| !x.is_empty())
        .collect::<Vec<_>>();
    if extensions
        .iter()
        .any(|x| !local_dir(Path::new(x)) || x.contains(','))
    {
        return Err("INVALID_EXTENSION".into());
    }
    p["customExtensions"] = json!(extensions);
    p["proxy"] = match field(f, "route") {
        "system" => V::Null,
        "custom" => proxy(f, &p["proxy"])?,
        id => proxies
            .iter()
            .find(|x| x["id"] == id)
            .ok_or("UNKNOWN_PROXY")?
            .clone(),
    };
    if !p["fingerprint"].is_object() {
        p["fingerprint"] = seed()["fingerprint"].clone();
    }
    for key in ["language", "os"] {
        if !field(f, key).is_empty() {
            p["fingerprint"][key] = json!(short(field(f, key), 32));
        }
    }
    for k in ["screenWidth", "screenHeight"] {
        if f.contains_key(k) {
            p["fingerprint"][k] = json!(number(f, k, 8192)?)
        }
    }
    Ok(())
}
fn import_proxy(line: &str) -> R<V> {
    let line = line.trim();
    let mut f = Form::new();
    if line.contains("://") {
        let u = url::Url::parse(line).map_err(|_| "PROXY_INVALID")?;
        for (k, v) in [
            ("host", u.host_str().ok_or("PROXY_INVALID")?),
            ("type", u.scheme()),
            ("username", u.username()),
            ("password", u.password().unwrap_or("")),
        ] {
            f.insert(k.into(), v.into());
        }
        f.insert(
            "port".into(),
            u.port_or_known_default()
                .ok_or("PROXY_INVALID")?
                .to_string(),
        );
    } else {
        let a = line.splitn(4, ':').collect::<Vec<_>>();
        if !matches!(a.len(), 2 | 4) {
            return Err("PROXY_INVALID".into());
        }
        for (i, k) in ["host", "port", "username", "password"]
            .iter()
            .enumerate()
            .take(a.len())
        {
            f.insert(k.to_string(), a[i].into());
        }
        f.insert("type".into(), "http".into());
    }
    let mut v = proxy(&f, &V::Null)?;
    v["id"] = json!(uid());
    v["name"] = v["host"].clone();
    Ok(v)
}
impl App {
    pub fn act(&mut self, f: &Form) -> R<&'static str> {
        let op = field(f, "op");
        let id = field(f, "id");
        let pw = field(f, "pw");
        if op == "lang" {
            self.fa = !self.fa;
            self.prefs()?;
            return Ok("");
        }
        if self.locked {
            if op != "unlock" || !db::verify(&self.root, pw)? {
                return Err("VAULT_LOCKED".into());
            }
            self.open()?;
            let pending = std::mem::take(&mut self.pending);
            if !pending.is_empty() {
                self.launch(&pending)?;
            }
            return Ok("");
        }
        let mut rows = self.rows.clone();
        let mut page = "";
        match op {
            "save" => {
                if !id.is_empty() && self.running.contains_key(id) {
                    return Err("STOP_FIRST".into());
                }
                let i = if id.is_empty() {
                    if rows.len() >= 200 {
                        return Err("PROFILE_LIMIT".into());
                    }
                    let mut p = seed();
                    p["id"] = json!(uid());
                    p["createdAt"] = json!(now());
                    p["fingerprint"]["seed"] = json!(Uuid::new_v4().as_u128() as u32);
                    rows.push(p);
                    rows.len() - 1
                } else {
                    self.position(id)?
                };
                edit(f, &mut rows[i], &self.proxies)?;
                self.save(rows)?;
            }
            "launch" => self.launch(id)?,
            "stop" => self.running.get_mut(id).ok_or("NOT_RUNNING")?.stop(),
            "stop-all" => {
                for r in self.running.values_mut() {
                    r.stop();
                }
            }
            "bulk" => {
                let mut any = false;
                for p in rows
                    .iter_mut()
                    .filter(|p| f.contains_key(&format!("select-{}", s(p, "id"))))
                {
                    let key = s(p, "id");
                    any = true;
                    match field(f, "mode") {
                        "launch" => {
                            if !self.running.contains_key(&key) {
                                self.launch(&key)?;
                            }
                        }
                        "stop" => {
                            if let Some(r) = self.running.get_mut(&key) {
                                r.stop()
                            }
                        }
                        "group" => p["group"] = json!(short(field(f, "group"), 40)),
                        "assign" => {
                            if self.running.contains_key(&key) {
                                return Err("STOP_FIRST".into());
                            }
                            p["proxy"] = self
                                .proxies
                                .iter()
                                .find(|x| x["id"] == field(f, "proxy"))
                                .ok_or("UNKNOWN_PROXY")?
                                .clone()
                        }
                        _ => return Err("UNKNOWN".into()),
                    }
                }
                if !any {
                    return Err("SELECT_PROFILES".into());
                }
                if matches!(field(f, "mode"), "group" | "assign") {
                    self.save(rows)?
                }
            }
            "clone" | "remove" | "cache" | "pin" | "shortcut" => {
                let i = self.position(id)?;
                if self.running.contains_key(id) && matches!(op, "remove" | "cache") {
                    return Err("STOP_FIRST".into());
                }
                match op {
                    "clone" => {
                        if rows.len() >= 200 {
                            return Err("PROFILE_LIMIT".into());
                        }
                        let mut p = rows[i].clone();
                        p["id"] = json!(uid());
                        p["name"] = json!(format!("{} · 2", s(&p, "name")));
                        p["lastLaunched"] = V::Null;
                        p["createdAt"] = json!(now());
                        rows.push(p);
                        self.save(rows)?;
                    }
                    "remove" => {
                        if field(f, "confirm") != "yes" {
                            return Err("CONFIRM".into());
                        }
                        rows.remove(i);
                        self.save(rows)?;
                    }
                    "cache" => browser::clear(&self.root, id)?,
                    "pin" => {
                        rows[i]["pinned"] = json!(rows[i]["pinned"] != true);
                        self.save(rows)?;
                    }
                    _ => engine::shortcut(&self.root, id, &s(&rows[i], "name"))?,
                }
            }
            "proxy-add" | "proxy-remove" | "proxy-import" | "test" => {
                let mut list = self.proxies.clone();
                match op {
                    "proxy-add" => {
                        let mut p = proxy(f, &V::Null)?;
                        p["id"] = json!(uid());
                        list.push(p);
                    }
                    "proxy-remove" => list.retain(|v| v["id"] != id),
                    "test" => {
                        let p = list
                            .iter_mut()
                            .find(|v| v["id"] == id)
                            .ok_or("UNKNOWN_PROXY")?;
                        let t = Instant::now();
                        let result = net::test_proxy(p);
                        p["lastTested"] = json!(now());
                        p["latencyMs"] = json!(t.elapsed().as_millis());
                        p["status"] = json!(if result.is_ok() { "alive" } else { "dead" });
                        p["ip"] = json!(result.unwrap_or_default());
                    }
                    _ => {
                        for l in field(f, "list").lines().filter(|l| !l.trim().is_empty()) {
                            list.push(import_proxy(l)?);
                        }
                    }
                }
                if list.len() > 1000 {
                    return Err("PROXY_LIMIT".into());
                }
                db::save_proxies(&self.root, &list)?;
                self.proxies = list;
                self.backup();
                page = "proxies";
            }
            "password" => {
                if db::locked(&self.root) && !db::verify(&self.root, field(f, "old"))? {
                    return Err("VAULT_LOCKED".into());
                }
                if pw.is_empty() && !f.contains_key("disable") {
                    return Err("PASSWORD_REQUIRED".into());
                }
                db::set_password(&self.root, pw)?;
                page = "security";
            }
            "lock" => {
                if !db::locked(&self.root) {
                    return Err("PASSWORD_REQUIRED".into());
                }
                self.locked = true;
                self.rows.clear();
                self.proxies.clear();
                self.pending.clear();
            }
            "backup" => {
                self.backup();
                page = "security";
            }
            "restore" | "import" => {
                if !self.running.is_empty() {
                    return Err("STOP_FIRST".into());
                }
                if field(f, "confirm") != "yes" {
                    return Err("CONFIRM".into());
                }
                if op == "restore" {
                    db::restore_latest(&self.root)?
                } else {
                    let path = Path::new(field(f, "bundle").trim().trim_matches('"'));
                    if !local_dir(path)
                        || path.extension().is_none_or(|x| x != "jozmoz")
                        || path.metadata().map_err(err)?.len() > 32 * 1024 * 1024
                    {
                        return Err("INVALID_FILE".into());
                    }
                    let bundle = fs::read_to_string(path).map_err(err)?;
                    db::import(&self.root, pw, &bundle)?;
                }
                self.open()?;
            }
            "auto" => {
                self.auto = f.contains_key("auto");
                self.prefs()?;
                page = "security";
            }
            "update" => {
                self.update();
                page = "security";
            }
            "api" => {
                let port = number(f, "port", 65535)?;
                if port < 1024 {
                    return Err("API_PORT".into());
                }
                self.configure(
                    f.contains_key("enabled"),
                    port as u16,
                    f.contains_key("rotate"),
                )?;
                page = "security";
            }
            _ => return Err("UNKNOWN".into()),
        }
        self.audit(id, op);
        Ok(page)
    }
    fn prefs(&self) -> R<()> {
        db::write_json(
            &self.root,
            "preferences-310.json",
            &json!({"fa":self.fa,"auto":self.auto}),
        )
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn form_policy() {
        let mut f = Form::from([
            ("name".into(), " دفتر ".into()),
            ("dailyMiB".into(), "۵۱۲".into()),
            ("route".into(), "system".into()),
            ("downloadDir".into(), r"C:\Users\Public\Files".into()),
        ]);
        let mut p = seed();
        p["future"] = json!(42);
        edit(&f, &mut p, &[]).unwrap();
        assert_eq!(p["dailyMiB"], 512);
        assert_eq!(p["future"], 42);
        for k in [
            "dailyMiB",
            "upload",
            "monthlyMiB",
            "download",
            "sleepMinutes",
        ] {
            f.insert(k.into(), "-1".into());
            assert!(edit(&f, &mut p, &[]).is_err());
            f.remove(k);
        }
        for bad in [r"\\server\share", r"C:\a\..\foo", "file://test", "relative"] {
            assert!(!local_dir(Path::new(bad)))
        }
    }
    #[test]
    fn proxy_credentials_not_reused() {
        let p = import_proxy("proxy.example:8080:test:sample").unwrap();
        let f = Form::from([
            ("host".into(), "other.example".into()),
            ("port".into(), "8080".into()),
            ("type".into(), "http".into()),
            ("username".into(), "test".into()),
        ]);
        assert_eq!(proxy(&f, &p).unwrap()["password"], "");
    }
}
