//! Explicit import/export of the user's staging file only. These functions
//! never inspect a browser's cookies database or inject cookies into a session.
use crate::{IO, MAX_SIZE, Result, STORE, directory, read, write_json};
use jozmoz::codec::{Cookie, netscape};
use serde_json::{Value, json};
use std::path::{Component, Path};

const STAGED: &str = "cookies.staged.json";
const MAX_RECORDS: usize = 5_000;

fn checked_dir(dir: &Path) -> Result<()> {
    if !dir.is_absolute() || dir.components().any(|c| c == Component::ParentDir) {
        return Err(IO.into());
    }
    // The manager passes <profiles_storage>/<validated id>. Check both
    // directories before using the storage module's fixed-file guard.
    directory(dir.parent().ok_or(IO)?)?;
    directory(dir)
}

fn space(c: char) -> bool {
    // ECMAScript trim treats BOM as whitespace but not NEXT LINE.
    c == '\u{feff}' || (c.is_whitespace() && c != '\u{85}')
}

fn truthy(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::Bool(x) => *x,
        Value::Number(x) => x.as_f64() != Some(0.),
        Value::String(x) => !x.is_empty(),
        _ => true,
    }
}

fn string(v: &Value) -> String {
    match v {
        Value::String(x) => x.clone(),
        Value::Null => String::new(),
        Value::Array(items) => items.iter().map(string).collect::<Vec<_>>().join(","),
        Value::Object(_) => "[object Object]".into(),
        _ => v.to_string(),
    }
}

// Bound fields in UTF-16 code units as the old renderer did. Avoid cutting
// a supplementary character into two unpaired surrogates at the boundary.
fn clipped(text: &str, mut units: usize) -> String {
    text.chars()
        .take_while(|ch| {
            if ch.len_utf16() > units {
                return false;
            }
            units -= ch.len_utf16();
            true
        })
        .collect()
}

fn field(v: &Value, limit: usize) -> String {
    if !truthy(v) {
        return String::new();
    }
    clipped(
        string(v)
            .replace(|c: char| c.is_ascii_control(), "")
            .trim_matches(space),
        limit,
    )
}

fn expiry(v: &Value) -> Option<u64> {
    let n = if let Some(input) = v.as_str() {
        let input = input.trim_matches(space);
        let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
        if !input
            .split_once('.')
            .map_or_else(|| digits(input), |(a, b)| digits(a) && digits(b))
        {
            return None;
        }
        input.parse::<f64>().ok()?
    } else {
        v.as_f64()?
    };
    (n.is_finite() && n > 0. && n < u64::MAX as f64).then_some(n as u64)
}

fn normalize(v: &Value) -> Option<Value> {
    if !v.is_object() {
        return None;
    }
    let name = field(&v["name"], 256);
    let host = if truthy(&v["domain"]) {
        &v["domain"]
    } else {
        &v["host"]
    };
    let domain = clipped(
        &string(host).replace(|c: char| c.is_ascii_control() || space(c), ""),
        255,
    );
    if name.is_empty()
        || domain.is_empty()
        || !domain
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b".-_".contains(&c))
    {
        return None;
    }
    let value = clipped(&string(&v["value"]).replace(['\r', '\n', '\0'], ""), 8192);
    let mut path = field(&v["path"], 512);
    if !path.starts_with('/') {
        path.insert(0, '/');
    }
    let same_site = match string(&v["sameSite"]).to_ascii_lowercase().as_str() {
        "none" | "no_restriction" => "no_restriction",
        "strict" => "strict",
        _ => "lax",
    };
    let exp = if v["expirationDate"].is_null() {
        &v["expires"]
    } else {
        &v["expirationDate"]
    };
    Some(
        json!({"domain":domain, "name":name, "value":value, "path":path,
        "secure":truthy(&v["secure"]), "httpOnly":truthy(&v["httpOnly"]),
        "sameSite":same_site, "expirationDate":expiry(exp)}),
    )
}

fn parse_line(line: &str) -> Option<Value> {
    // Retain a trailing tab for an empty final value. Discard comments.
    let line = line.trim_matches(|c| c != '\t' && space(c));
    let (line, http_only) = match line.strip_prefix("#HttpOnly_") {
        Some(x) => (x, true),
        None if line.starts_with('#') => return None,
        None => (line, false),
    };
    let mut cols = line.splitn(7, '\t');
    let domain = cols.next()?;
    cols.next()?;
    let path = cols.next()?;
    let secure = cols
        .next()?
        .trim_matches(space)
        .eq_ignore_ascii_case("true");
    let expires = cols.next()?.trim_matches(space).trim_start_matches('+');
    let count = expires.bytes().take_while(u8::is_ascii_digit).count();
    let name = cols.next()?;
    let value = cols.next()?;
    normalize(
        &json!({"domain":domain, "path":path, "secure":secure, "httpOnly":http_only,
        "expirationDate":&expires[..count], "name":name, "value":value}),
    )
}

fn parse(text: &str) -> Result<Vec<Value>> {
    if text.len() > MAX_SIZE {
        return Err("FILE_TOO_LARGE".into());
    }
    let trimmed = text.trim_matches(space);
    if trimmed.is_empty() {
        return Err("EMPTY_CONTENT".into());
    }
    if trimmed.starts_with(['{', '[']) {
        let v: Value = serde_json::from_str(trimmed).map_err(|_| "INVALID_JSON_SYNTAX")?;
        let items = v
            .as_array()
            .or_else(|| v["cookies"].as_array())
            .ok_or("INVALID_JSON_COOKIES")?;
        return Ok(items
            .iter()
            .take(MAX_RECORDS)
            .filter_map(normalize)
            .collect());
    }
    let rows: Vec<_> = text
        .lines()
        .filter_map(parse_line)
        .take(MAX_RECORDS)
        .collect();
    if rows.is_empty() {
        return Err("NO_VALID_COOKIES_FOUND".into());
    }
    Ok(rows)
}

/// Stage the provided JSON (array or cookies envelope) or Netscape text.
/// The caller validates the profile ID and enforces the vault lock.
pub fn import_cookies(profile_dir: &Path, text: &str) -> Result<usize> {
    let rows = parse(text)?;
    let count = rows.len();
    let _lock = STORE.lock().map_err(|_| IO)?;
    checked_dir(profile_dir)?;
    write_json(profile_dir, STAGED, &Value::Array(rows))?;
    Ok(count)
}

/// Export only previously staged records. An absent staging file is empty.
pub fn export_cookies(profile_dir: &Path, netscape_format: bool) -> Result<String> {
    let _lock = STORE.lock().map_err(|_| IO)?;
    checked_dir(profile_dir)?;
    let rows = match read(profile_dir, STAGED)? {
        Some(bytes) => {
            let values: Vec<Value> =
                serde_json::from_slice(&bytes).map_err(|_| "INVALID_JSON_COOKIES")?;
            values
                .iter()
                .take(MAX_RECORDS)
                .filter_map(normalize)
                .collect::<Vec<_>>()
        }
        None => Vec::new(),
    };
    let output = if netscape_format {
        let records = rows
            .iter()
            .map(|v| Cookie {
                domain: v["domain"].as_str().unwrap_or_default(),
                name: v["name"].as_str().unwrap_or_default(),
                path: v["path"].as_str().unwrap_or("/"),
                value: v["value"].as_str().unwrap_or_default(),
                expires: v["expirationDate"].as_u64(),
                http_only: v["httpOnly"] == true,
                secure: v["secure"] == true,
            })
            .collect::<Vec<_>>();
        netscape(&records)
    } else {
        serde_json::to_string_pretty(&rows).map_err(|_| IO)?
    };
    if output.len() > MAX_SIZE {
        return Err("FILE_TOO_LARGE".into());
    }
    Ok(output)
}
