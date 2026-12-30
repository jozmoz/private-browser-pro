//! Interoperable v1 encrypted .jozmoz imports and exports.
use super::{INVALID, IO, MAX_SIZE, Result, STORE, now, replace, snapshot};
use crate::{
    keys::{b64, decoded, decrypt},
    random, valid_shape,
    vault::password_ok,
};
use aes_gcm::{Aes256Gcm, KeyInit, Nonce, aead::Aead};
use pbkdf2::pbkdf2_hmac;
use serde_json::{Value, json};
use sha2::Sha256;
use std::{collections::HashSet, path::Path};
use zeroize::Zeroizing;

const MAGIC: &str = "JOZMOZ_VAULT_BUNDLE";
const ROUNDS: u32 = 210_000;
const WRONG: &str = "INVALID_PASSWORD_OR_CORRUPT_BUNDLE";

fn key(password: &str, salt: &[u8], rounds: u32) -> Zeroizing<[u8; 32]> {
    let mut key = Zeroizing::new([0; 32]);
    pbkdf2_hmac::<Sha256>(password.as_bytes(), salt, rounds, &mut *key);
    key
}

pub fn export(root: &Path, password: &str) -> Result<String> {
    password_ok(password)?;
    let mut data = {
        let _lock = STORE.lock().map_err(|_| IO)?;
        snapshot(root)?
    };
    data["exportedAt"] = json!(now());
    let plaintext = Zeroizing::new(serde_json::to_vec(&data).map_err(|_| INVALID)?);
    let salt = random::<16>()?;
    let iv = random::<12>()?;
    let key = key(password, &salt, ROUNDS);
    let mut cipher = Aes256Gcm::new_from_slice(&*key)
        .map_err(|_| IO)?
        .encrypt(Nonce::from_slice(&iv), plaintext.as_slice())
        .map_err(|_| IO)?;
    let tag = cipher.split_off(cipher.len() - 16);
    let doc = json!({"magic":MAGIC,"version":1,"cipher":"aes-256-gcm","kdf":"pbkdf2-sha256",
        "iterations":ROUNDS,"salt":b64(salt),"iv":b64(iv),"tag":b64(tag),
        "ciphertext":b64(cipher),"createdAt":now()});
    let result = serde_json::to_string_pretty(&doc).map_err(|_| INVALID)?;
    if result.len() > MAX_SIZE {
        return Err("FILE_TOO_LARGE".into());
    }
    Ok(result)
}

fn parse(bundle: &str, password: &str) -> Result<Value> {
    password_ok(password)?;
    if bundle.len() > MAX_SIZE * 2 {
        return Err("FILE_TOO_LARGE".into());
    }
    let raw = bundle.trim();
    let envelope: Value = if raw.starts_with('{') {
        serde_json::from_str(raw).map_err(|_| INVALID)?
    } else {
        serde_json::from_slice(&decoded(raw)?).map_err(|_| INVALID)?
    };
    if envelope["magic"] != MAGIC || envelope["version"] != 1 || envelope["cipher"] != "aes-256-gcm"
    {
        return Err(INVALID.into());
    }
    let blob = |field: &str| decoded(envelope[field].as_str().ok_or(INVALID)?).map_err(|_| INVALID);
    let salt = blob("salt")?;
    let iv = blob("iv")?;
    let tag = blob("tag")?;
    let rounds =
        u32::try_from(envelope["iterations"].as_u64().ok_or(INVALID)?).map_err(|_| INVALID)?;
    if !jozmoz::policy::bundle_parameters(
        envelope["kdf"].as_str().unwrap_or(""),
        rounds,
        salt.len(),
        iv.len(),
        tag.len(),
    ) {
        return Err(INVALID.into());
    }
    let mut body = blob("ciphertext")?;
    body.extend_from_slice(&tag);
    let plaintext =
        Zeroizing::new(decrypt(&*key(password, &salt, rounds), &iv, &body).map_err(|_| WRONG)?);
    let data: Value = serde_json::from_slice(&plaintext).map_err(|_| INVALID)?;
    if !data.is_object()
        || !valid_shape(&data)
        || !(data["profiles"].is_array() || data["proxies"].is_array())
    {
        return Err(INVALID.into());
    }
    Ok(data)
}

fn proxy_key(row: &Value) -> String {
    json!([
        row["type"],
        row["host"],
        row["port"],
        row["username"].as_str().unwrap_or("")
    ])
    .to_string()
}

fn merge(current: &Value, data: Value) -> Result<Value> {
    let mut next = current.clone();
    for (field, max) in [("profiles", 200), ("proxies", 1000)] {
        let Some(rows) = data.get(field) else {
            continue;
        };
        let rows = rows.as_array().ok_or(INVALID)?;
        let target = next[field].as_array_mut().ok_or(INVALID)?;
        let mut ids: HashSet<_> = target
            .iter()
            .filter_map(|v| v["id"].as_str().map(str::to_ascii_lowercase))
            .collect();
        let mut proxies: HashSet<_> = target.iter().map(proxy_key).collect();
        for row in rows {
            if !row.is_object() {
                return Err(INVALID.into());
            }
            let mut item = row.clone();
            if field == "profiles" {
                // A transfer file cannot install code or redirect local downloads.
                item["customExtensions"] = json!([]);
                item["downloadDir"] = json!("");
                item["lastLaunched"] = Value::Null;
            } else if !proxies.insert(proxy_key(row)) {
                continue;
            }
            if target.len() >= max {
                return Err("IMPORT_LIMIT_EXCEEDED".into());
            }
            let id = item["id"].as_str().unwrap_or("");
            if !crate::valid_id(id) || !ids.insert(id.to_ascii_lowercase()) {
                let id = format!("p{:032x}", u128::from_le_bytes(random()?));
                ids.insert(id.clone());
                item["id"] = json!(id);
            }
            target.push(item);
        }
    }
    Ok(next)
}

pub fn import(root: &Path, password: &str, bundle: &str) -> Result<()> {
    let data = parse(bundle, password)?;
    let _lock = STORE.lock().map_err(|_| IO)?;
    let current = snapshot(root)?;
    let next = merge(&current, data)?;
    replace(root, &current, &next)
}
