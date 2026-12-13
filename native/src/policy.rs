//! Pure checks only. No tokens, passwords, keys or encrypted payloads are needed.
pub fn local_address(addr: &str) -> bool {
    matches!(addr, "127.0.0.1" | "::1" | "::ffff:127.0.0.1")
}

pub fn allowed_host(raw: &str, port: u16) -> bool {
    let Some((host, number)) = raw.trim_matches(super::js_space).rsplit_once(':') else {
        return false;
    };
    (host.eq_ignore_ascii_case("localhost") || host == "127.0.0.1")
        && !number.starts_with('0')
        && number.bytes().all(|b| b.is_ascii_digit())
        && number.parse::<u16>() == Ok(port)
}

/// Check the already decoded lengths before any costly key derivation.
/// The host verifies magic, cipher, version and integer shape at the JSON boundary.
pub fn bundle_parameters(
    kdf: &str,
    iterations: u32,
    salt_len: usize,
    iv_len: usize,
    tag_len: usize,
) -> bool {
    (salt_len, iv_len, tag_len) == (16, 12, 16)
        && kdf == "pbkdf2-sha256"
        && (10_000..=1_000_000).contains(&iterations)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn addresses() {
        assert!(local_address("::ffff:127.0.0.1"));
        assert!(!local_address("127.0.0.2"));
        assert!(allowed_host(" LOCALHOST:39145 ", 39145));
        for host in [
            "localhost:039145",
            "127.0.0.1:39146",
            "localhost:+39145",
            "[::1]:39145",
            "localhost",
            "example.test:39145",
        ] {
            assert!(!allowed_host(host, 39145));
        }
    }
    #[test]
    fn header() {
        for n in [0, 9999, 10000, 210000, 1000000, 1000001, u32::MAX] {
            for tag in 0..=32 {
                assert_eq!(
                    bundle_parameters("pbkdf2-sha256", n, 16, 12, tag),
                    tag == 16 && (10000..=1000000).contains(&n)
                );
            }
        }
        assert!(!bundle_parameters("other", 210000, 16, 12, 16));
        assert!(!bundle_parameters("pbkdf2-sha256", 210000, 15, 12, 16));
        assert!(!bundle_parameters("pbkdf2-sha256", 210000, 16, 13, 16));
    }
}
