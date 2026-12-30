#![forbid(unsafe_code)]
//! Storage for jozmoz. Callers manage vault sessions and must authorize access
//! before calling any data endpoint. Proxy credentials exist in memory only.
mod backups;
mod cookies;
mod keys;
mod vault;

pub use backups::{auto_backup, export, import, restore_latest};
pub use cookies::{export_cookies, import_cookies};
pub use keys::{protect_token, unprotect_token, unprotect_token_at};
pub use vault::{locked, set_password, verify};

use serde_json::Value;
use std::{
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

type Result<T> = std::result::Result<T, String>;
const IO: &str = "STORAGE_UNAVAILABLE";
const BAD: &str = "DATA_FILE_CORRUPT";
const MAX_SIZE: usize = 32 * 1024 * 1024;
const PROFILES: &str = "profiles.json";
const PROXIES: &str = "proxies.json";
static STORE: Mutex<()> = Mutex::new(());

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn random<const N: usize>() -> Result<[u8; N]> {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).map_err(|_| IO)?;
    Ok(bytes)
}

#[cfg(windows)]
fn redirected(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    meta.file_attributes() & 0x400 != 0
}
#[cfg(not(windows))]
fn redirected(meta: &fs::Metadata) -> bool {
    meta.is_symlink()
}

fn directory(root: &Path) -> Result<()> {
    let info = fs::symlink_metadata(root).map_err(|_| IO)?;
    if !info.is_dir() || redirected(&info) {
        return Err(IO.into());
    }
    Ok(())
}

fn file_path(root: &Path, name: &str) -> Result<PathBuf> {
    directory(root)?;
    if name.is_empty() || name.ends_with(['.', ' ']) || name.contains(['\\', '/', ':', '\0']) {
        return Err(IO.into());
    }
    let file = root.join(name);
    match fs::symlink_metadata(&file) {
        Ok(info) if info.is_file() && !redirected(&info) => Ok(file),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(file),
        _ => Err(IO.into()),
    }
}

fn read(root: &Path, name: &str) -> Result<Option<Vec<u8>>> {
    let file = match File::open(file_path(root, name)?) {
        Ok(file) => file,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err(IO.into()),
    };
    let mut data = Vec::new();
    file.take(MAX_SIZE as u64 + 1)
        .read_to_end(&mut data)
        .map_err(|_| IO)?;
    if data.len() > MAX_SIZE {
        return Err("FILE_TOO_LARGE".into());
    }
    Ok(Some(data))
}

fn atomic(root: &Path, name: &str, bytes: &[u8]) -> Result<()> {
    if bytes.len() > MAX_SIZE {
        return Err("FILE_TOO_LARGE".into());
    }
    let target = file_path(root, name)?;
    let tmp = root.join(format!(
        ".jozmoz-{:032x}.tmp",
        u128::from_ne_bytes(random()?)
    ));
    let mut file = File::create_new(&tmp).map_err(|_| IO)?;
    let result = file.write_all(bytes).and_then(|_| file.sync_all());
    drop(file);
    if result.and_then(|_| fs::rename(&tmp, target)).is_err() {
        let _ = fs::remove_file(tmp);
        return Err(IO.into());
    }
    Ok(())
}

pub fn write_json(root: &Path, name: &str, value: &Value) -> Result<()> {
    let bytes = serde_json::to_vec_pretty(value).map_err(|_| BAD)?;
    atomic(root, name, &bytes)
}

fn valid_shape(value: &Value) -> bool {
    match value {
        Value::Object(fields) => fields.iter().all(|(k, v)| {
            !matches!(k.as_str(), "__proto__" | "constructor" | "prototype") && valid_shape(v)
        }),
        Value::Array(rows) => rows.iter().all(valid_shape),
        _ => true,
    }
}

fn valid_id(id: &str) -> bool {
    let upper = id.to_ascii_uppercase();
    jozmoz::ProfileId::parse(id).is_some()
        && !matches!(upper.as_str(), "CON" | "NUL" | "AUX" | "PRN")
        && !(upper.len() == 4
            && upper.as_bytes()[3].is_ascii_digit()
            && (upper.starts_with("COM") || upper.starts_with("LPT")))
}

fn validate(rows: &[Value], name: &str) -> Result<()> {
    let mut ids = std::collections::HashSet::new();
    for row in rows {
        if !row.is_object() || !valid_shape(row) {
            return Err(BAD.into());
        }
        if name == PROFILES {
            let id = row["id"].as_str().ok_or(BAD)?;
            if !valid_id(id) || !ids.insert(id.to_ascii_lowercase()) {
                return Err(BAD.into());
            }
            if !row["proxy"].is_null() && !row["proxy"].is_object() {
                return Err(BAD.into());
            }
        }
    }
    Ok(())
}

fn transform(root: &Path, name: &str, rows: &mut [Value], encrypt: bool) -> Result<()> {
    validate(rows, name)?;
    for row in rows {
        let proxy = if name == PROFILES {
            row.get_mut("proxy")
        } else {
            Some(row)
        };
        if let Some(value) = proxy.and_then(|p| p.get_mut("password")) {
            if value.is_null() {
                continue;
            }
            let password = value.as_str().ok_or(BAD)?;
            if !password.is_empty() {
                *value = Value::String(if encrypt {
                    keys::seal(password)?
                } else {
                    keys::open(root, password)?
                });
            }
        }
    }
    Ok(())
}

fn decode(root: &Path, name: &str, bytes: &[u8]) -> Result<Vec<Value>> {
    let mut rows: Vec<Value> = serde_json::from_slice(bytes).map_err(|_| BAD)?;
    transform(root, name, &mut rows, false)?;
    Ok(rows)
}

fn encode(root: &Path, name: &str, rows: &[Value]) -> Result<Vec<u8>> {
    let mut copy = rows.to_vec();
    transform(root, name, &mut copy, true)?;
    serde_json::to_vec_pretty(&copy).map_err(|_| BAD.into())
}

/// Restore a syntactically corrupt or missing primary only if its backup can
/// be fully decoded. Authentication failures never trigger a rollback.
fn recover(root: &Path, name: &str, corrupt: bool) -> Result<Vec<Value>> {
    let Some(backup) = read(root, &format!("{name}.bak"))? else {
        return if corrupt {
            Err(BAD.into())
        } else {
            Ok(Vec::new())
        };
    };
    let rows = decode(root, name, &backup)?;
    let clean = encode(root, name, &rows)?;
    let primary = file_path(root, name)?;
    if corrupt {
        let id = u128::from_ne_bytes(random()?);
        let quarantine = file_path(
            root,
            &format!("{}.corrupt-{id:032x}.json", name.trim_end_matches(".json")),
        )?;
        fs::rename(&primary, &quarantine).map_err(|_| IO)?;
        if let Err(e) = atomic(root, name, &clean) {
            fs::rename(quarantine, primary).map_err(|_| IO)?;
            return Err(e);
        }
    } else {
        atomic(root, name, &clean)?;
    }
    Ok(rows)
}

fn load(root: &Path, name: &str) -> Result<Vec<Value>> {
    match read(root, name)? {
        Some(raw) => match decode(root, name, &raw) {
            Err(e) if e == BAD && serde_json::from_slice::<Vec<Value>>(&raw).is_err() => {
                recover(root, name, true)
            }
            result => result,
        },
        None => recover(root, name, false),
    }
}

fn save(root: &Path, name: &str, rows: &[Value]) -> Result<()> {
    let bytes = encode(root, name, rows)?;
    if let Some(old) = read(root, name)? {
        let previous = decode(root, name, &old)?;
        // Re-encode even legacy plaintext before creating a .bak.
        atomic(
            root,
            &format!("{name}.bak"),
            &encode(root, name, &previous)?,
        )?;
    }
    atomic(root, name, &bytes)
}

pub fn profiles(root: &Path) -> Result<Vec<Value>> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    load(root, PROFILES)
}
pub fn proxies(root: &Path) -> Result<Vec<Value>> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    load(root, PROXIES)
}
pub fn save_profiles(root: &Path, rows: &[Value]) -> Result<()> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    save(root, PROFILES, rows)
}
pub fn save_proxies(root: &Path, rows: &[Value]) -> Result<()> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    save(root, PROXIES, rows)
}
