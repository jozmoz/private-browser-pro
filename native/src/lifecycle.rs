//! Deterministic session and browser discovery decisions. Electron owns processes.
use crate::ProfileId;
use std::collections::HashMap;

fn version(raw: &str) -> Option<[f64; 4]> {
    let mut components = raw.split('.');
    let mut key = [0.; 4];
    for item in &mut key {
        let part = components.next()?;
        if part.is_empty() || !part.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        *item = part.parse().ok()?;
    }
    components.next().is_none().then_some(key)
}

pub fn newest<'a>(names: impl IntoIterator<Item = &'a str>) -> Option<&'a str> {
    let mut best = None;
    for name in names {
        if let Some(key) = version(name)
            && best.is_none_or(|(previous, _)| key > previous)
        {
            best = Some((key, name));
        }
    }
    best.map(|(_, name)| name)
}

fn js_key(raw: &str) -> u32 {
    if raw.len() > 1 && raw.starts_with('0') {
        return u32::MAX;
    }
    raw.parse().unwrap_or(u32::MAX)
}

/// Mirror Object.keys order for JS array indices and ordinary profile IDs.
pub fn snapshot<'a>(active: impl IntoIterator<Item = ProfileId<'a>>) -> Vec<(&'a str, usize)> {
    let mut counts = HashMap::new();
    let mut names = Vec::new();
    for id in active {
        let name = id.as_str();
        let count = counts.entry(name).or_insert(0);
        if *count == 0 {
            names.push(name);
        }
        *count += 1;
    }
    names.sort_by_key(|name| js_key(name));
    names.into_iter().map(|name| (name, counts[name])).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn numeric_version_sort() {
        assert_eq!(
            newest(["9.9.8.100", "11.10.2.3", "11.2.4.5", "22.0", "90.0.0.1x"]),
            Some("11.10.2.3")
        );
        assert_eq!(newest(["bad", "9.9.9.9.", "1.2.3."]), None);
        assert_eq!(newest(["01.2.3.4", "1.2.3.4"]), Some("01.2.3.4"));
    }
    #[test]
    fn counts() {
        let ids = ["p2", "p1", "p2", "10", "01", "2"].map(|s| ProfileId::parse(s).unwrap());
        assert_eq!(
            snapshot(ids),
            vec![("2", 1), ("10", 1), ("p2", 2), ("p1", 1), ("01", 1)]
        );
    }
}
