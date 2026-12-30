#![forbid(unsafe_code)]
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod actions;
mod browser;
mod http;
mod view;
use browser::Session;
use chrono::Local;
use jozmoz_engine as engine;
use jozmoz_network as net;
use jozmoz_store as db;
use serde_json::{Value as V, json};
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    env, fs, io,
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::{Child, Command},
    sync::mpsc,
    thread,
    time::{Duration, Instant},
};
use tiny_http::{Request, Server};
use uuid::Uuid;
use winsafe::{self as w, prelude::*};

type R<T> = Result<T, String>;
type Form = BTreeMap<String, String>;
fn err(_: impl std::fmt::Display) -> String {
    "IO_ERROR".into()
}
fn now() -> i64 {
    Local::now().timestamp_millis()
}
fn uid() -> String {
    Uuid::new_v4().simple().to_string()
}
fn s(v: &V, key: &str) -> String {
    v[key].as_str().unwrap_or("").into()
}
fn n(v: &V, key: &str) -> u64 {
    v[key].as_u64().unwrap_or(0)
}
fn field<'a>(f: &'a Form, k: &str) -> &'a str {
    f.get(k).map_or("", |v| v.as_str())
}
fn safe_id(id: &str) -> bool {
    jozmoz::ProfileId::parse(id).is_some()
        && !matches!(
            id.to_ascii_uppercase().as_str(),
            "CON" | "NUL" | "AUX" | "PRN"
        )
        && !((id.to_ascii_uppercase().starts_with("COM")
            || id.to_ascii_uppercase().starts_with("LPT"))
            && id.len() == 4
            && id.as_bytes()[3].is_ascii_digit())
}
fn read_json(file: &Path) -> R<V> {
    match fs::read(file) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|_| "INVALID_FILE".into()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(json!({})),
        Err(e) => Err(err(e)),
    }
}
fn seed() -> V {
    serde_json::from_str::<V>(include_str!("../../data/profiles.seed.json")).unwrap()[0].clone()
}
fn load(root: &Path) -> R<Vec<V>> {
    let rows = db::profiles(root)?;
    let mut ids = HashSet::new();
    for p in &rows {
        let id = s(p, "id");
        if !safe_id(&id) || !ids.insert(id.to_ascii_lowercase()) {
            return Err("INVALID_PROFILE_IDS".into());
        }
    }
    Ok(rows)
}
struct App {
    root: PathBuf,
    exe: PathBuf,
    version: String,
    fa: bool,
    locked: bool,
    pending: String,
    rows: Vec<V>,
    proxies: Vec<V>,
    running: HashMap<String, Session>,
    sleeping: HashSet<String>,
    sys: sysinfo::System,
    last_poll: Instant,
    history: std::collections::VecDeque<(u64, u64)>,
    notice: String,
    update: String,
    backup: String,
    api: Option<Server>,
    port: u16,
    token: String,
    tx: mpsc::Sender<(&'static str, R<String>)>,
    rx: mpsc::Receiver<(&'static str, R<String>)>,
    backup_dirty: bool,
    next_check: Instant,
    auto: bool,
    engine_busy: bool,
}
impl App {
    fn init(root: PathBuf, exe: PathBuf) -> R<Self> {
        let (tx, rx) = mpsc::channel();
        let settings = read_json(&root.join("preferences-310.json"))?;
        let mut app = Self {
            version: engine::version(&exe),
            exe,
            fa: settings["fa"] == true,
            locked: db::locked(&root),
            pending: String::new(),
            rows: vec![],
            proxies: vec![],
            running: HashMap::new(),
            sleeping: HashSet::new(),
            sys: sysinfo::System::new(),
            last_poll: Instant::now(),
            history: Default::default(),
            notice: String::new(),
            update: String::new(),
            backup: String::new(),
            api: None,
            port: 39145,
            token: String::new(),
            tx,
            rx,
            backup_dirty: false,
            next_check: Instant::now(),
            auto: settings["auto"] != false,
            engine_busy: false,
            root,
        };
        if !app.locked {
            app.open()?;
        }
        if let Err(e) = app.load_api() {
            app.notice = e;
        }
        Ok(app)
    }
    fn open(&mut self) -> R<()> {
        if !self.root.join("profiles.json").try_exists().map_err(err)?
            && !self.root.join("profiles.json.bak").exists()
        {
            db::save_profiles(&self.root, &[seed()])?;
        }
        self.rows = load(&self.root)?;
        self.proxies = db::proxies(&self.root)?;
        self.locked = false;
        self.backup();
        Ok(())
    }
    fn save(&mut self, rows: Vec<V>) -> R<()> {
        db::save_profiles(&self.root, &rows)?;
        self.rows = rows;
        self.backup();
        Ok(())
    }
    fn backup(&mut self) {
        if self.backup == "running" {
            self.backup_dirty = true;
            return;
        }
        self.backup = "running".into();
        let (tx, root) = (self.tx.clone(), self.root.clone());
        thread::spawn(move || {
            let _ = tx.send((
                "backup",
                db::auto_backup(&root).map(|_| Local::now().format("%Y-%m-%d %H:%M").to_string()),
            ));
        });
    }
    fn update(&mut self) {
        if self.engine_busy {
            return;
        }
        self.engine_busy = true;
        self.update = "running".into();
        self.next_check = Instant::now() + Duration::from_secs(86400);
        let (tx, root) = (self.tx.clone(), self.root.clone());
        thread::spawn(move || {
            let _ = tx.send(("engine", engine::update(&root)));
        });
    }
    fn tick(&mut self) {
        while let Ok((kind, result)) = self.rx.try_recv() {
            let text = result.unwrap_or_else(|_| "error".into());
            match kind {
                "backup" => {
                    self.backup = text;
                    if std::mem::take(&mut self.backup_dirty) {
                        self.backup()
                    }
                }
                "engine" => {
                    self.engine_busy = false;
                    self.update = text;
                    if let Ok(exe) = engine::discover(&self.root) {
                        self.version = engine::version(&exe);
                        self.exe = exe;
                    }
                }
                _ => self.notice = text,
            }
        }
        if self.last_poll.elapsed() >= Duration::from_secs(2) {
            if self.auto && !self.locked && Instant::now() >= self.next_check {
                self.update();
            }
            self.sample();
            let pending = self.root.join("launch.request");
            if let Ok(id) = fs::read_to_string(&pending) {
                let _ = fs::remove_file(pending);
                if safe_id(&id) {
                    if self.locked {
                        self.pending = id;
                    } else if let Err(e) = self.launch(&id) {
                        self.notice = e;
                    }
                }
            }
        }
    }
    fn position(&self, id: &str) -> R<usize> {
        self.rows
            .iter()
            .position(|p| p["id"] == id)
            .ok_or("NOT_FOUND".into())
    }
    fn audit(&self, id: &str, event: &str) {
        let mut a = match read_json(&self.root.join("audit.json")) {
            Ok(V::Array(rows)) => rows,
            Ok(_) if !self.root.join("audit.json").exists() => vec![],
            _ => return,
        };
        a.insert(
            0,
            json!({"id":uid(),"time":now(),"timestamp":now(),"action":event,"targetId":id}),
        );
        a.truncate(500);
        let _ = db::write_json(&self.root, "audit.json", &json!(a));
    }
}
fn data_dir() -> R<PathBuf> {
    if let Some(dir) = env::var_os("PORTABLE_EXECUTABLE_DIR") {
        return Ok(PathBuf::from(dir).join("data"));
    }
    let base = PathBuf::from(env::var_os("APPDATA").ok_or("APPDATA")?);
    Ok(base.join("Private Browser Pro"))
}
fn main() {
    if let Err(e) = run() {
        let msg = format!("jozmoz • {e}");
        #[cfg(debug_assertions)]
        eprintln!("{msg}");
        #[cfg(not(debug_assertions))]
        {
            let _ = w::HWND::NULL.MessageBox(&msg, "jozmoz", w::co::MB::ICONERROR);
        }
    }
}
fn run() -> R<()> {
    let root = data_dir()?;
    if !root.is_absolute() {
        return Err("DATA_PATH".into());
    }
    browser::directory(&root)?;
    let mut args = env::args().skip(1);
    let id = if args.next().as_deref() == Some("--profile") {
        args.next().filter(|id| safe_id(id))
    } else {
        None
    };
    let lock = fs::File::options()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(root.join("manager.lock"))
        .map_err(err)?;
    if lock.try_lock().is_err() {
        if let Some(id) = id {
            let mut f = tempfile::NamedTempFile::new_in(&root).map_err(err)?;
            io::Write::write_all(&mut f, id.as_bytes()).map_err(err)?;
            f.persist(root.join("launch.request")).map_err(err)?;
            return Ok(());
        }
        return Err("Manager already running".into());
    }
    let exe = engine::discover(&root)?;
    let manager = engine::chromium_for_manager(&root)?;
    let mut app = App::init(root.clone(), exe)?;
    if let Some(id) = id {
        if app.locked {
            app.pending = id;
        } else if let Err(e) = app.launch(&id) {
            app.notice = e;
        }
    }
    let server = Server::http("127.0.0.1:0").map_err(err)?;
    let host = server.server_addr().to_string();
    let key = format!("/{}{}{}", uid(), uid(), "/");
    let session = tempfile::Builder::new()
        .prefix("manager-")
        .tempdir_in(&root)
        .map_err(err)?;
    let mut window = browser::command(&manager, session.path())
        .args([
            "--no-proxy-server",
            "--disable-extensions",
            "--disable-sync",
            "--disable-background-networking",
            "--disable-translate",
            "--window-size=1220,820",
            "--app-user-model-id=com.jozmoz.privatebrowser",
        ])
        .arg(format!("--app=http://{host}{key}"))
        .spawn()
        .map_err(err)?;
    while window.try_wait().map_err(err)?.is_none() {
        app.tick();
        if let Some(req) = server
            .recv_timeout(Duration::from_millis(130))
            .map_err(err)?
        {
            app.manager_request(req, &host, &key);
        }
        if let Some(api) = &app.api
            && let Ok(Some(req)) = api.try_recv()
        {
            app.api_request(req);
        }
    }
    app.auto = false;
    for session in app.running.values_mut() {
        session.stop();
    }
    let until = Instant::now() + Duration::from_secs(8);
    while Instant::now() < until
        && (app.backup == "running"
            || app.engine_busy
            || app
                .running
                .values_mut()
                .any(|r| r.child.try_wait().ok().flatten().is_none()))
    {
        app.tick();
        thread::sleep(Duration::from_millis(150));
    }
    Ok(())
}
#[cfg(test)]
mod tests;
