use super::{
    IO, Result, STORE, file_path,
    keys::{b64, decoded},
    now, random, read, write_json,
};
use scrypt::{Params, scrypt};
use serde_json::{Value, json};
use std::path::Path;
use subtle::ConstantTimeEq;
use zeroize::Zeroizing;

const NAME: &str = "vault.json";
const BAD: &str = "VAULT_UNREADABLE";

pub(super) fn password_ok(password: &str) -> Result<()> {
    if !(4..=256).contains(&password.encode_utf16().count()) {
        return Err("PASSWORD_TOO_SHORT".into());
    }
    Ok(())
}

fn bytes(v: &Value, min: usize) -> Result<Vec<u8>> {
    let bytes = decoded(v.as_str().ok_or(BAD)?).map_err(|_| BAD)?;
    if !(min..=128).contains(&bytes.len()) {
        return Err(BAD.into());
    }
    Ok(bytes)
}

fn record(root: &Path) -> Result<Option<Value>> {
    let Some(raw) = read(root, NAME)? else {
        return Ok(None);
    };
    let rec: Value = serde_json::from_slice(&raw).map_err(|_| BAD)?;
    bytes(&rec["salt"], 16)?;
    bytes(&rec["hash"], 32)?;
    let params = &rec["scryptParams"];
    // No attacker-controlled memory sizes or work factors.
    if !params.is_null() && (params["N"] != 16384 || params["r"] != 8 || params["p"] != 1) {
        return Err(BAD.into());
    }
    Ok(Some(rec))
}

fn derived(password: &str, salt: &[u8], length: usize) -> Result<Zeroizing<Vec<u8>>> {
    let params = Params::new(14, 8, 1, 32).map_err(|_| BAD)?;
    let mut hash = Zeroizing::new(vec![0; length]);
    scrypt(password.as_bytes(), salt, &params, &mut hash).map_err(|_| BAD)?;
    Ok(hash)
}

/// A damaged or unreadable vault is always considered locked.
pub fn locked(root: &Path) -> bool {
    !matches!(record(root), Ok(None))
}

pub fn verify(root: &Path, password: &str) -> Result<bool> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    let Some(mut rec) = record(root)? else {
        return Ok(true);
    };
    if rec["lockoutUntil"].as_u64().unwrap_or(0) > now() {
        return Err("LOCKED_OUT".into());
    }
    let salt = bytes(&rec["salt"], 16)?;
    let expected = bytes(&rec["hash"], 32)?;
    let ok = !password.is_empty()
        && password.len() <= 1024
        && bool::from(
            derived(password, &salt, expected.len())?
                .as_slice()
                .ct_eq(&expected),
        );
    let failures = rec["failedAttempts"].as_u64().unwrap_or(0);
    let when = now();
    if ok {
        if failures == 0 && rec["lockoutUntil"].as_u64().unwrap_or(0) == 0 {
            return Ok(true);
        }
        rec["failedAttempts"] = json!(0);
        rec["lockoutUntil"] = json!(0);
        rec["lastFailedAt"] = json!(0);
    } else {
        let count = failures.saturating_add(1);
        rec["failedAttempts"] = json!(count);
        rec["lastFailedAt"] = json!(when);
        rec["lockoutUntil"] = json!(if count < 5 {
            0
        } else {
            when + (3000u64 << (count - 5).min(7)).min(300_000)
        });
    }
    rec["updatedAt"] = json!(when);
    write_json(root, NAME, &rec)?;
    Ok(ok)
}

/// Caller must verify the current password before changing an existing vault.
pub fn set_password(root: &Path, password: &str) -> Result<()> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    let current = record(root)?;
    if password.is_empty() {
        if current.is_some() {
            std::fs::remove_file(file_path(root, NAME)?).map_err(|_| IO)?;
        }
        return Ok(());
    }
    password_ok(password)?;
    let salt = random::<32>()?;
    let hash = derived(password, &salt, 64)?;
    let when = now();
    let created = current
        .and_then(|v| v["createdAt"].as_u64())
        .unwrap_or(when);
    write_json(
        root,
        NAME,
        &json!({
            "version":1, "createdAt":created,"updatedAt":when,
            "salt":b64(salt),"hash":b64(hash.as_slice()),
            "scryptParams":{"N":16384,"r":8,"p":1},
            "failedAttempts":0,"lockoutUntil":0,"lastFailedAt":0
        }),
    )
}
