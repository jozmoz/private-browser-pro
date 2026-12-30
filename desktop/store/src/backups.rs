//! Encrypted change snapshots contain settings only.
//! Browser cookies, temporary sessions and the vault password are never copied.
mod bundle;
use super::{
    IO, MAX_SIZE, PROFILES, PROXIES, Result, STORE, atomic, directory, encode, file_path,
    keys::{b64, decoded, protect, unprotect},
    load, now, read, write_json,
};
pub use bundle::{export, import};
use serde_json::{Value, json};
use std::{
    fs,
    path::{Path, PathBuf},
};
use zeroize::Zeroizing;

const INVALID: &str = "INVALID_BUNDLE_FORMAT";
const AUTO_CTX: &[u8] = b"jozmoz:settings-backup:v1";
const MAX_SNAPSHOTS: usize = 10;

fn snapshot(root: &Path) -> Result<Value> {
    Ok(json!({"app":"jozmoz","profiles":load(root,PROFILES)?,"proxies":load(root,PROXIES)?}))
}

// Both destinations and all encryption must succeed before either is touched.
// On a second rename failure, restore the exact previous bytes of the first.
fn replace(root: &Path, current: &Value, next: &Value) -> Result<()> {
    let mut changes = Vec::new();
    for (name, field) in [(PROFILES, "profiles"), (PROXIES, "proxies")] {
        if current[field] == next[field] {
            continue;
        }
        let old = read(root, name)?;
        let bytes = encode(root, name, next[field].as_array().ok_or(INVALID)?)?;
        if bytes.len() > MAX_SIZE {
            return Err("FILE_TOO_LARGE".into());
        }
        if old.is_some() {
            let prior = encode(root, name, current[field].as_array().ok_or(INVALID)?)?;
            atomic(root, &format!("{name}.bak"), &prior)?;
        }
        changes.push((name, old, bytes));
    }
    for (i, (name, _, bytes)) in changes.iter().enumerate() {
        if let Err(e) = atomic(root, name, bytes) {
            if i > 0 {
                let (first, old, _) = &changes[0];
                let rollback = match old {
                    Some(raw) => atomic(root, first, raw),
                    None => fs::remove_file(file_path(root, first)?).map_err(|_| IO.to_string()),
                };
                if rollback.is_err() {
                    return Err("IMPORT_PARTIAL".into());
                }
            }
            return Err(e);
        }
    }
    Ok(())
}

fn folder(root: &Path) -> Result<PathBuf> {
    directory(root)?;
    let path = root.join("backups");
    match fs::create_dir(&path) {
        Ok(()) => (),
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => (),
        Err(_) => return Err(IO.into()),
    }
    directory(&path)?;
    Ok(path)
}

fn list(path: &Path) -> Result<Vec<String>> {
    let mut files = Vec::new();
    for entry in fs::read_dir(path).map_err(|_| IO)? {
        let Ok(name) = entry.map_err(|_| IO)?.file_name().into_string() else {
            continue;
        };
        if let Some(s) = name
            .strip_prefix("auto-")
            .and_then(|s| s.strip_suffix(".jozmoz"))
            && s.len() == 20
            && s.bytes().all(|n| n.is_ascii_digit())
        {
            files.push(name);
        }
    }
    files.sort_unstable_by(|a, b| b.cmp(a));
    Ok(files)
}

fn open_backup(path: &Path, name: &str) -> Result<Value> {
    let raw = read(path, name)?.ok_or(INVALID)?;
    let doc: Value = serde_json::from_slice(&raw).map_err(|_| INVALID)?;
    if doc["magic"] != "JOZMOZ_LOCAL_BACKUP" || doc["version"] != 1 {
        return Err(INVALID.into());
    }
    let cipher = decoded(doc["payload"].as_str().ok_or(INVALID)?)?;
    let plain = Zeroizing::new(unprotect(&cipher, Some(AUTO_CTX))?);
    let settings: Value = serde_json::from_slice(&plain).map_err(|_| INVALID)?;
    if settings["app"] != "jozmoz"
        || !settings["profiles"].is_array()
        || !settings["proxies"].is_array()
    {
        return Err(INVALID.into());
    }
    Ok(settings)
}

fn backup(root: &Path, settings: &Value) -> Result<()> {
    let path = folder(root)?;
    let names = list(&path)?;
    let mut previous = 0;
    if let Some(name) = names.first() {
        previous = name[5..25].parse::<u64>().map_err(|_| INVALID)?;
        if let Ok(saved) = open_backup(&path, name)
            && &saved == settings
        {
            return Ok(());
        }
    }
    let when = now().max(previous.checked_add(1).ok_or(INVALID)?);
    let filename = format!("auto-{when:020}.jozmoz");
    let plain = Zeroizing::new(serde_json::to_vec(settings).map_err(|_| INVALID)?);
    let payload = protect(&plain, AUTO_CTX)?;
    write_json(
        &path,
        &filename,
        &json!({"magic":"JOZMOZ_LOCAL_BACKUP",
        "version":1,"createdAt":when,"payload":b64(payload)}),
    )?;
    if open_backup(&path, &filename)? != *settings {
        return Err("BACKUP_VERIFY_FAILED".into());
    }
    // Never remove unrelated, corrupt, or another Windows user's archives.
    for old in names.iter().skip(MAX_SNAPSHOTS - 1) {
        if open_backup(&path, old).is_ok() {
            fs::remove_file(file_path(&path, old)?).map_err(|_| IO)?;
        }
    }
    Ok(())
}

/// Called at startup, periodically and after edits. Identical data is a no-op.
pub fn auto_backup(root: &Path) -> Result<()> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    let settings = snapshot(root)?;
    if settings["profiles"] == json!([]) && settings["proxies"] == json!([]) {
        return Ok(());
    }
    backup(root, &settings)
}

/// Restore the latest *different* valid settings snapshot. Keep the current
/// version available for undo and never replace an unreadable live store.
pub fn restore_latest(root: &Path) -> Result<()> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    let path = folder(root)?;
    let current = snapshot(root)?;
    for name in list(&path)? {
        let Ok(saved) = open_backup(&path, &name) else {
            continue;
        };
        if saved != current {
            backup(root, &current)?;
            return replace(root, &current, &saved);
        }
    }
    Err("NO_EARLIER_BACKUP".into())
}
