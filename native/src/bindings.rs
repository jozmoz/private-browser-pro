//! In-process Rust core for Electron. Only typed values pass this boundary.
//! Do not pass vault secrets, proxy credentials or session cookies here.
use crate::{ProfileId, js_space, lifecycle, policy};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn valid_id(value: &str) -> bool {
    ProfileId::parse(value).is_some()
}

#[wasm_bindgen]
pub fn name(value: &str) -> Vec<u16> {
    crate::clean_name(value)
}
#[wasm_bindgen]
pub fn group(value: &str) -> Vec<u16> {
    crate::clean_group(value)
}
#[wasm_bindgen]
pub fn field(value: &str, limit: usize) -> Vec<u16> {
    crate::field(value, limit.min(2048))
}

#[wasm_bindgen]
pub fn notes(value: &str) -> Vec<u16> {
    let clean: String = value
        .chars()
        .filter(|c| !c.is_ascii_control() || matches!(c, '\n' | '\r' | '\t'))
        .collect();
    clean
        .trim_matches(js_space)
        .encode_utf16()
        .take(2000)
        .collect()
}

#[wasm_bindgen]
pub fn color(value: &str) -> String {
    let color = value.trim_matches(js_space);
    if color.len() == 7
        && color.starts_with('#')
        && color.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
    {
        color.to_owned()
    } else {
        "#4f8cff".into()
    }
}

#[wasm_bindgen]
pub fn status(value: &str) -> String {
    let status = value.trim_matches(js_space).to_ascii_lowercase();
    match status.as_str() {
        "active" | "review" | "archived" => status,
        _ => "ready".into(),
    }
}

#[wasm_bindgen]
pub fn rate(n: f64) -> u32 {
    if (0.0..=1_048_576.0).contains(&n) && n.fract() == 0.0 {
        n as u32
    } else {
        0
    }
}

#[wasm_bindgen]
pub fn loopback(addr: &str) -> bool {
    policy::local_address(addr)
}
#[wasm_bindgen]
pub fn api_host(host: &str, port: u16) -> bool {
    policy::allowed_host(host, port)
}
#[wasm_bindgen]
pub fn bundle(kdf: &str, iterations: u32, salt: usize, iv: usize, tag: usize) -> bool {
    policy::bundle_parameters(kdf, iterations, salt, iv, tag)
}

#[wasm_bindgen]
pub fn newest(entries: &str) -> Option<String> {
    // A Windows file name cannot contain a NUL.
    lifecycle::newest(entries.split('\0')).map(str::to_owned)
}

#[wasm_bindgen]
pub fn valid_proxy_host(host: &str) -> bool {
    (1..=255).contains(&host.len())
        && host
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b".-_:[]".contains(&b))
}

#[wasm_bindgen]
pub fn bridge_port(port: u16) -> bool {
    matches!(
        port,
        80 | 443
            | 2052
            | 2053
            | 2082
            | 2083
            | 2086
            | 2087
            | 2095
            | 2096
            | 8000
            | 8008
            | 8080
            | 8081
            | 8443
            | 8880
            | 8888
            | 9443
    )
}

#[wasm_bindgen]
pub fn session_counts(ids: &str) -> Option<String> {
    let parsed = ids
        .split('\0')
        .map(ProfileId::parse)
        .collect::<Option<Vec<_>>>()?;
    Some(
        lifecycle::snapshot(parsed)
            .iter()
            .map(|(id, n)| format!("{id}:{n}"))
            .collect::<Vec<_>>()
            .join(","),
    )
}
