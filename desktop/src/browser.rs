use super::*;
use std::os::windows::fs::MetadataExt;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate};

pub fn directory(path: &Path) -> R<()> {
    if !path.try_exists().map_err(err)? {
        fs::create_dir_all(path).map_err(err)?;
    }
    let m = fs::symlink_metadata(path).map_err(err)?;
    if !m.is_dir() || m.file_attributes() & 0x400 != 0 {
        return Err("UNSAFE_PATH".into());
    }
    Ok(())
}
pub fn storage(root: &Path, id: &str) -> R<PathBuf> {
    if !safe_id(id) {
        return Err("INVALID_ID".into());
    }
    let parent = root.join("profiles_storage");
    directory(&parent)?;
    let dir = parent.join(id);
    directory(&dir)?;
    directory(&dir.join("Default"))?;
    Ok(dir)
}
pub fn clear(root: &Path, id: &str) -> R<()> {
    let base = storage(root, id)?.join("Default");
    for name in ["Cache", "Code Cache", "GPUCache"] {
        let dir = base.join(name);
        if dir.try_exists().map_err(err)? {
            directory(&dir)?;
            fs::remove_dir_all(dir).map_err(err)?;
        }
    }
    Ok(())
}
fn merge(dst: &mut V, src: &V) {
    if let Some(obj) = src.as_object() {
        if !dst.is_object() {
            *dst = json!({})
        }
        for (k, v) in obj {
            merge(&mut dst[k], v)
        }
    } else {
        *dst = src.clone()
    }
}
fn start_page(dir: &Path, p: &V, fa: bool) -> R<PathBuf> {
    let ext = dir.join("jozmoz-home");
    directory(&ext)?;
    db::write_json(
        &ext,
        "manifest.json",
        &json!({"manifest_version":3,"version":"3.1.0","name":"jozmoz","chrome_url_overrides":{"newtab":"home.html"},"icons":{"128":"jozmoz.ico"}}),
    )?;
    for (file, bytes) in [
        ("jozmoz.ico", &include_bytes!("../../jozmoz.ico")[..]),
        ("night.svg", include_bytes!("../../assets/night.svg")),
        ("home.html", view::new_tab(p, fa).as_bytes()),
    ] {
        let dest = ext.join(file);
        if dest.exists() {
            let m = fs::symlink_metadata(&dest).map_err(err)?;
            if !m.is_file() || m.file_attributes() & 0x400 != 0 {
                return Err("UNSAFE_PATH".into());
            }
        }
        let mut f = tempfile::NamedTempFile::new_in(&ext).map_err(err)?;
        io::Write::write_all(&mut f, bytes).map_err(err)?;
        f.persist(dest).map_err(err)?;
    }
    Ok(ext)
}
pub fn command(exe: &Path, dir: &Path) -> Command {
    let mut cmd = Command::new(exe);
    cmd.creation_flags(0x08000000).arg(format!("--user-data-dir={}",dir.display()))
 .args(["--no-first-run","--no-default-browser-check","--disable-background-mode","--disable-background-networking","--disable-component-update","--disable-features=BraveRewards,BraveNews,BraveAds,BraveWallet,DisableLoadExtensionCommandLineSwitch,ChromeWhatsNewUI","--disable-brave-rewards-extension","--disable-brave-wallet","--disable-brave-update","--disable-brave-extension","--disable-sync"]);
    for name in ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY"] {
        cmd.env_remove(name);
    }
    cmd
}
fn prefs(dir: &Path, p: &V) -> R<()> {
    let default = dir.join("Default");
    directory(&default)?;
    let mut pref = read_json(&default.join("Preferences"))?;
    if !pref.is_object() {
        return Err("INVALID_PREFERENCES".into());
    }
    merge(
        &mut pref,
        &json!({"browser":{"check_default_browser":false},"brave":{"welcome_page":{"has_seen":true},"new_tab_page":{"shows_background_image":false,"shows_sponsored_images":false},"rewards":{"enabled":false,"show_brave_rewards_button_in_location_bar":false},"wallet":{"show_wallet_icon_on_toolbar":false},"ai_chat":{"show_toolbar_button":false},"brave_ads":{"enabled":false},"p3a":{"enabled":false,"notice_acknowledged":true}},"webrtc":{"ip_handling_policy":"disable_non_proxied_udp"},"profile":{"name":s(p,"name")}}),
    );
    let path = s(p, "downloadDir");
    if !path.is_empty() {
        let dest = Path::new(&path);
        if !actions::local_dir(dest) {
            return Err("DOWNLOAD_PATH".into());
        }
        directory(dest)?;
        merge(
            &mut pref,
            &json!({"download":{"default_directory":path,"prompt_for_download":false,"directory_upgrade":true},"savefile":{"default_directory":path}}),
        );
    } else if pref["jozmoz_download"] == true {
        if let Some(d) = pref["download"].as_object_mut() {
            d.remove("default_directory");
        }
        if let Some(d) = pref["savefile"].as_object_mut() {
            d.remove("default_directory");
        }
    }
    pref["jozmoz_download"] = json!(!path.is_empty());
    db::write_json(&default, "Preferences", &pref)
}
pub struct Session {
    pub child: Child,
    pub relay: net::Relay,
    _temp: Option<tempfile::TempDir>,
    pub cpu: f32,
    pub mem: u64,
    pub down: u64,
    pub up: u64,
    prev: (u64, u64),
    pub stats: V,
    idle: Instant,
    pub sleeping: bool,
    pub timeout: u64,
}
impl Session {
    pub fn stop(&mut self) {
        if matches!(self.child.try_wait(), Ok(None)) {
            let Some(root) = env::var_os("SystemRoot") else {
                return;
            };
            let _ = Command::new(Path::new(&root).join("System32/taskkill.exe"))
                .args(["/PID", &self.child.id().to_string()])
                .creation_flags(0x08000000)
                .output();
        }
    }
}
impl Drop for Session {
    fn drop(&mut self) {
        if matches!(self.child.try_wait(), Ok(None)) {
            let _ = self.child.kill();
            let _ = self.child.wait();
        }
    }
}
pub fn allowed_url(u: &str) -> bool {
    url::Url::parse(u).is_ok_and(|x| {
        matches!(x.scheme(), "https" | "http")
            && x.has_host()
            && x.username().is_empty()
            && x.password().is_none()
    }) && !u.chars().any(char::is_control)
}
fn launch_args(p: &V, port: u16, ext: &Path, restore: bool, version: &str) -> R<Vec<String>> {
    let mut args = vec![
        format!("--proxy-server=http://127.0.0.1:{port}"),
        "--proxy-bypass-list=<-loopback>".into(),
        "--disable-quic".into(),
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp".into(),
        "--app-user-model-id=com.jozmoz.privatebrowser.engine".into(),
    ];
    let mut exts = vec![ext.display().to_string()];
    if let Some(list) = p["customExtensions"].as_array() {
        for item in list {
            let f = item.as_str().unwrap_or_default();
            if actions::local_dir(Path::new(f))
                && !f.contains(',')
                && Path::new(f).join("manifest.json").is_file()
            {
                exts.push(f.to_string())
            }
        }
    }
    args.push(format!("--load-extension={}", exts.join(",")));
    let fp = &p["fingerprint"];
    let lang = s(fp, "language");
    if !lang.is_empty() && lang.chars().all(|c| c.is_ascii_alphabetic() || c == '-') {
        args.push(format!("--lang={lang}"))
    }
    let (width, height) = (n(fp, "screenWidth"), n(fp, "screenHeight"));
    if width >= 480 && height >= 320 {
        args.push(format!(
            "--window-size={},{}",
            width.min(7680),
            height.min(4320)
        ))
    }
    if !version.is_empty() && version.bytes().all(|c| c.is_ascii_digit() || c == b'.') {
        let major = version.split('.').next().unwrap_or_default();
        let os = match s(fp, "os").as_str() {
            "mac" => "Macintosh; Intel Mac OS X 10_15_7",
            "linux" => "X11; Linux x86_64",
            _ => "Windows NT 10.0; Win64; x64",
        };
        args.push(format!("--user-agent=Mozilla/5.0 ({os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{major}.0.0.0 Safari/537.36"))
    }
    if restore {
        args.push("--restore-last-session".into());
    } else {
        let mut urls = p["startupUrls"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(V::as_str)
            .filter(|u| allowed_url(u))
            .take(15)
            .map(str::to_owned)
            .collect::<Vec<_>>();
        if urls.is_empty() && allowed_url(&s(p, "startupUrl")) {
            urls.push(s(p, "startupUrl"))
        }
        args.push("--".into());
        if urls.is_empty() {
            args.push(
                url::Url::from_file_path(ext.join("home.html"))
                    .map_err(|_| "HOME_PATH")?
                    .to_string(),
            )
        } else {
            args.extend(urls)
        }
    }
    Ok(args)
}
fn should_sleep(limit: u64, minimized: bool, seconds: u64, traffic: bool) -> bool {
    limit > 0 && minimized && !traffic && seconds >= limit.saturating_mul(60)
}
impl App {
    pub fn launch(&mut self, id: &str) -> R<()> {
        if self.locked {
            return Err("VAULT_LOCKED".into());
        }
        if self.running.contains_key(id) {
            return Err("ALREADY_RUNNING".into());
        }
        let i = self.position(id)?;
        let p = &self.rows[i];
        let persist = p["saveData"] != false;
        let temp = if persist {
            None
        } else {
            let sessions = self.root.join(".sessions");
            directory(&sessions)?;
            Some(
                tempfile::Builder::new()
                    .prefix("session-")
                    .tempdir_in(sessions)
                    .map_err(err)?,
            )
        };
        let dir = match &temp {
            Some(t) => t.path().to_owned(),
            None => storage(&self.root, id)?,
        };
        let relay = net::start(&self.root, p)?;
        if relay.stats()["blocked"] == true {
            return Err("QUOTA".into());
        }
        prefs(&dir, p)?;
        let ext = start_page(&dir, p, self.fa)?;
        let args = launch_args(
            p,
            relay.port(),
            &ext,
            persist && self.sleeping.contains(id),
            &self.version,
        )?;
        let child = command(&self.exe, &dir).args(args).spawn().map_err(err)?;
        self.sleeping.remove(id);
        self.running.insert(
            id.to_string(),
            Session {
                child,
                relay,
                _temp: temp,
                cpu: 0.,
                mem: 0,
                down: 0,
                up: 0,
                stats: V::Null,
                prev: (0, 0),
                idle: Instant::now(),
                timeout: if persist { n(p, "sleepMinutes") } else { 0 },
                sleeping: false,
            },
        );
        self.audit(id, "profile.launch");
        self.rows[i]["lastLaunched"] = json!(now());
        db::save_profiles(&self.root, &self.rows)
    }
    pub fn sample(&mut self) {
        let dt = self.last_poll.elapsed().as_secs_f64().max(0.1);
        self.last_poll = Instant::now();
        self.running.retain(|id, r| {
            if matches!(r.child.try_wait(), Ok(Some(_))) {
                if r.sleeping {
                    self.sleeping.insert(id.clone());
                }
                false
            } else {
                true
            }
        });
        let mut minimized = HashSet::new();
        let mut shown = HashSet::new();
        if !self.running.is_empty() {
            self.sys.refresh_processes_specifics(
                ProcessesToUpdate::All,
                true,
                ProcessRefreshKind::nothing().with_cpu().with_memory(),
            );
            let _ = w::EnumWindows(|h| {
                if h.IsWindowVisible() {
                    let pid = h.GetWindowThreadProcessId().1;
                    if h.IsIconic() {
                        minimized.insert(pid);
                    } else {
                        shown.insert(pid);
                    }
                }
                true
            });
        }
        let mut total = (0, 0);
        for r in self.running.values_mut() {
            let pid = r.child.id();
            let root = Pid::from_u32(pid);
            r.mem = 0;
            r.cpu = 0.;
            for (id, item) in self.sys.processes() {
                let mut cur = *id;
                for _ in 0..12 {
                    if cur == root {
                        r.mem += item.memory();
                        r.cpu += item.cpu_usage();
                        break;
                    }
                    let Some(parent) = self.sys.process(cur).and_then(|p| p.parent()) else {
                        break;
                    };
                    cur = parent;
                }
            }
            r.cpu /= std::thread::available_parallelism()
                .map(usize::from)
                .unwrap_or(1) as f32;
            r.stats = r.relay.stats();
            let vals = (n(&r.stats, "down"), n(&r.stats, "up"));
            let busy = vals != r.prev;
            r.down = (vals.0.saturating_sub(r.prev.0) as f64 / dt) as u64;
            r.up = (vals.1.saturating_sub(r.prev.1) as f64 / dt) as u64;
            r.prev = vals;
            total.0 += r.down;
            total.1 += r.up;
            let hidden = minimized.contains(&pid) && !shown.contains(&pid);
            if !hidden || busy {
                r.idle = Instant::now();
            }
            if should_sleep(r.timeout, hidden, r.idle.elapsed().as_secs(), busy) && !r.sleeping {
                r.sleeping = true;
                r.stop();
            }
        }
        if self.history.len() >= 40 {
            self.history.pop_front();
        }
        self.history.push_back(total);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sleep_policy() {
        assert!(should_sleep(5, true, 300, false));
        for (m, t, v, b) in [
            (0, true, 500, false),
            (5, false, 999, false),
            (5, true, 299, false),
            (1, true, 90, true),
        ] {
            assert!(!should_sleep(m, t, v, b))
        }
    }
    #[test]
    fn no_secrets() {
        let p = json!({"proxy":{"username":"foo","password":"pass"},"startupUrls":["file:///hidden","https://example.test","--no-sandbox"],"fingerprint":{"os":"windows"}});
        let a = launch_args(&p, 9999, Path::new("ext"), false, "159.2")
            .unwrap()
            .join(" ");
        assert!(
            a.contains("Chrome/159.")
                && a.contains("127.0.0.1:9999")
                && a.contains("https://example.test")
        );
        for bad in ["file:", "--no-sandbox", "foo", "pass@"] {
            assert!(!a.contains(bad))
        }
    }
    #[test]
    fn bounded_cleanup() {
        let t = tempfile::tempdir().unwrap();
        let d = storage(t.path(), "ok").unwrap().join("Default");
        fs::create_dir(d.join("Cache")).unwrap();
        fs::write(d.join("Cookies"), "safe").unwrap();
        clear(t.path(), "ok").unwrap();
        assert!(d.join("Cookies").exists() && !d.join("Cache").exists());
        assert!(clear(t.path(), "..").is_err());
    }
}
