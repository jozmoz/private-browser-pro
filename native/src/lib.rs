#![forbid(unsafe_code)]

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ProfileId<'a>(&'a str);

impl<'a> ProfileId<'a> {
    pub fn parse(raw: &'a str) -> Option<Self> {
        ((1..=128).contains(&raw.len())
            && raw
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-')))
        .then_some(Self(raw))
    }
    pub fn as_str(self) -> &'a str {
        self.0
    }
}

fn js_space(c: char) -> bool {
    (c.is_whitespace() && c != '\u{85}') || c == '\u{feff}'
}

// JS strips ASCII controls before trimming. Preserve even a final unpaired
// surrogate created by the JS slice limit. Unpaired input stays on the host.
fn field(input: &str, limit: usize) -> Vec<u16> {
    let keep = |c: char| !c.is_ascii_control();
    let boundary = |c: char| !keep(c) || js_space(c);
    let mut units = Vec::with_capacity(input.len().min(limit));
    for ch in input.trim_matches(boundary).chars().filter(|&c| keep(c)) {
        let mut buf = [0; 2];
        let encoded = ch.encode_utf16(&mut buf);
        units.extend_from_slice(&encoded[..encoded.len().min(limit - units.len())]);
        if units.len() == limit {
            break;
        }
    }
    units
}

pub fn clean_name(raw: &str) -> Vec<u16> {
    let name = field(raw, 60);
    if name.is_empty() {
        "Untitled Profile".encode_utf16().collect()
    } else {
        name
    }
}

pub fn clean_group(raw: &str) -> Vec<u16> {
    field(raw, 40)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ids() {
        for byte in 0u8..=127 {
            let s = char::from(byte).to_string();
            assert_eq!(
                ProfileId::parse(&s).is_some(),
                byte.is_ascii_alphanumeric() || b"-_".contains(&byte)
            );
        }
        assert!(ProfileId::parse("").is_none());
        assert!(ProfileId::parse(&"x".repeat(129)).is_none());
        assert_eq!(ProfileId::parse("P-a_9").unwrap().as_str(), "P-a_9");
    }
    #[test]
    fn js_units() {
        assert_eq!(clean_group(&format!("{}😀", "a".repeat(39)))[39], 0xd83d);
        assert_eq!(clean_name("\0 \u{feff}"), clean_name("Untitled Profile"));
        assert_eq!(clean_group("\u{85}"), vec![0x85]);
        assert_eq!(clean_group("\u{feff}a\0b "), vec![97, 98]);
    }
}

#[cfg(not(target_arch = "wasm32"))]
pub mod bandwidth;
#[cfg(target_arch = "wasm32")]
mod bindings;
pub mod codec;
pub mod lifecycle;
pub mod policy;
#[cfg(not(target_arch = "wasm32"))]
pub mod recovery;
#[cfg(not(target_arch = "wasm32"))]
pub mod storage;
