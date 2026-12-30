//! Only open existing jozmoz values. Windows binds new records to the
//! current user. Migration never emits machine-derived or plaintext secrets.
use super::{Result, read};
use aes_gcm::{Aes256Gcm, KeyInit, Nonce, aead::Aead};
use base64::{Engine, engine::general_purpose::STANDARD};
use pbkdf2::pbkdf2_hmac;
use serde_json::Value;
use sha2::Sha256;
use std::path::Path;
use zeroize::Zeroizing;

pub(super) const FAILED: &str = "SECURE_STORAGE_UNAVAILABLE";

pub(super) fn b64(bytes: impl AsRef<[u8]>) -> String {
    STANDARD.encode(bytes)
}
pub(super) fn decoded(s: &str) -> Result<Vec<u8>> {
    STANDARD.decode(s).map_err(|_| FAILED.into())
}

#[cfg(windows)]
pub(super) fn protect(data: &[u8], context: &[u8]) -> Result<Vec<u8>> {
    windows_dpapi::encrypt_data(data, windows_dpapi::Scope::User, Some(context))
        .map_err(|_| FAILED.into())
}
#[cfg(windows)]
pub(super) fn unprotect(data: &[u8], context: Option<&[u8]>) -> Result<Vec<u8>> {
    windows_dpapi::decrypt_data(data, windows_dpapi::Scope::User, context)
        .map_err(|_| FAILED.into())
}
#[cfg(not(windows))]
pub(super) fn protect(_: &[u8], _: &[u8]) -> Result<Vec<u8>> {
    Err(FAILED.into())
}
#[cfg(not(windows))]
pub(super) fn unprotect(_: &[u8], _: Option<&[u8]>) -> Result<Vec<u8>> {
    Err(FAILED.into())
}

const PROXY: &[u8] = b"jozmoz:proxy:v3";
const TOKEN: &[u8] = b"jozmoz:automation:v3";

pub(super) fn seal(password: &str) -> Result<String> {
    Ok(format!(
        "enc:v3:{}",
        b64(protect(password.as_bytes(), PROXY)?)
    ))
}

pub fn protect_token(token: &str) -> Result<String> {
    if !(32..=4096).contains(&token.len()) {
        return Err(FAILED.into());
    }
    Ok(format!("enc:v3:{}", b64(protect(token.as_bytes(), TOKEN)?)))
}

pub fn unprotect_token(encoded: &str) -> Result<String> {
    unprotect_token_at(Path::new(""), encoded)
}

pub fn unprotect_token_at(root: &Path, encoded: &str) -> Result<String> {
    let token = secret(root, encoded, TOKEN)?;
    if !(32..=4096).contains(&token.len()) {
        return Err(FAILED.into());
    }
    Ok(token)
}

pub(super) fn open(root: &Path, value: &str) -> Result<String> {
    secret(root, value, PROXY)
}

fn secret(root: &Path, value: &str, context: &[u8]) -> Result<String> {
    let bytes = if let Some(body) = value.strip_prefix("enc:v3:") {
        unprotect(&decoded(body)?, Some(context))?
    } else if let Some(body) = value.strip_prefix("enc:v1:") {
        let blob = decoded(body)?;
        if let Some(payload) = blob.strip_prefix(b"v10") {
            legacy_electron(root, payload)?
        } else {
            unprotect(&blob, None)?
        }
    } else if let Some(body) = value.strip_prefix("enc:v2:") {
        legacy_v2(body)?
    } else if value.starts_with("enc:") {
        return Err(FAILED.into());
    } else {
        return Ok(value.to_owned());
    };
    String::from_utf8(bytes).map_err(|_| FAILED.into())
}

pub(super) fn decrypt(key: &[u8], iv: &[u8], ciphertext_and_tag: &[u8]) -> Result<Vec<u8>> {
    if iv.len() != 12 || ciphertext_and_tag.len() < 16 {
        return Err(FAILED.into());
    }
    Aes256Gcm::new_from_slice(key)
        .map_err(|_| FAILED)?
        .decrypt(Nonce::from_slice(iv), ciphertext_and_tag)
        .map_err(|_| FAILED.into())
}

// v3.0.3 portable mode kept Electron's Local State under the app's
// own roaming folder, separate from the portable profile settings.
fn legacy_electron(root: &Path, data: &[u8]) -> Result<Vec<u8>> {
    if data.len() < 28 {
        return Err(FAILED.into());
    }
    let mut folders = Vec::new();
    if !root.as_os_str().is_empty() {
        folders.push(root.to_owned());
    }
    if let Some(roaming) = std::env::var_os("APPDATA") {
        folders.push(Path::new(&roaming).join("Private Browser Pro"));
        folders.push(Path::new(&roaming).join("private-browser-pro"));
    }
    for path in folders {
        let Ok(Some(bytes)) = read(&path, "Local State") else {
            continue;
        };
        let Ok(doc) = serde_json::from_slice::<Value>(&bytes) else {
            continue;
        };
        let Some(s) = doc["os_crypt"]["encrypted_key"].as_str() else {
            continue;
        };
        let Ok(blob) = decoded(s) else {
            continue;
        };
        let Some(wrapped) = blob.strip_prefix(b"DPAPI") else {
            continue;
        };
        let Ok(key) = unprotect(wrapped, None) else {
            continue;
        };
        if let Ok(clear) = decrypt(&Zeroizing::new(key), &data[..12], &data[12..]) {
            return Ok(clear);
        }
    }
    Err(FAILED.into())
}

fn legacy_v2(s: &str) -> Result<Vec<u8>> {
    let parts: Vec<_> = s.split(':').collect();
    if parts.len() != 3 {
        return Err(FAILED.into());
    }
    let iv = decoded(parts[0])?;
    let tag = decoded(parts[1])?;
    if tag.len() != 16 || iv.len() != 12 {
        return Err(FAILED.into());
    }
    let mut data = decoded(parts[2])?;
    data.extend_from_slice(&tag);
    let host = std::env::var("COMPUTERNAME").map_err(|_| FAILED)?;
    let user = std::env::var("USERNAME").map_err(|_| FAILED)?;
    let seed = Zeroizing::new(format!("{host}|{user}|PBProFallbackMachineSalt2026"));
    let mut key = Zeroizing::new([0u8; 32]);
    pbkdf2_hmac::<Sha256>(
        seed.as_bytes(),
        b"PBProFixedSaltKey2026",
        100_000,
        &mut *key,
    );
    decrypt(&*key, &iv, &data)
}
