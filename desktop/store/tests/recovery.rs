use jozmoz_store::*;
use serde_json::{Value, json};
use std::fs;
use tempfile::tempdir;

#[test]
fn valid_sibling_backup_recovers_missing_or_corrupt_primary() {
    let d = tempdir().unwrap();
    let root = d.path();
    let old = json!({"id":"old","name":"older","futureField":{"preserve":42}});
    let new = json!({"id":"new","name":"newer"});
    save_profiles(root, std::slice::from_ref(&old)).unwrap();
    save_profiles(root, &[new]).unwrap();
    let file = root.join("profiles.json");
    fs::write(&file, b"truncated...").unwrap();
    assert_eq!(profiles(root).unwrap(), std::slice::from_ref(&old));
    let previous = fs::read_dir(root)
        .unwrap()
        .find_map(|entry| {
            let e = entry.unwrap();
            e.file_name()
                .to_string_lossy()
                .starts_with("profiles.corrupt-")
                .then_some(e.path())
        })
        .unwrap();
    assert_eq!(fs::read(previous).unwrap(), b"truncated...");
    fs::remove_file(file).unwrap();
    assert_eq!(profiles(root).unwrap(), std::slice::from_ref(&old));
}

#[test]
fn failing_credentials_do_not_trigger_backup_replacement() {
    let d = tempdir().unwrap();
    let root = d.path();
    let old = json!([{"id":"old"}]);
    let unreadable = json!([{"id":"new","proxy":{"password":"enc:v3:!!"}}]);
    write_json(root, "profiles.json.bak", &old).unwrap();
    write_json(root, "profiles.json", &unreadable).unwrap();
    assert!(profiles(root).is_err());
    let saved: Value =
        serde_json::from_slice(&fs::read(root.join("profiles.json")).unwrap()).unwrap();
    assert_eq!(saved, unreadable);
}

#[test]
fn reserved_profile_ids_and_unsafe_keys_are_never_stored() {
    let d = tempdir().unwrap();
    let root = d.path();
    for id in ["CON", "LPT9", "COM0", "NUL", "a:stream", "..", "a/b", ""] {
        assert!(save_profiles(root, &[json!({"id":id})]).is_err());
    }
    assert!(save_profiles(root, &[json!({"id":"a","fingerprint":{"prototype":false}})]).is_err());
    assert!(save_profiles(root, &[json!({"id":"a"}), json!({"id":"A"})]).is_err());
    assert!(!root.join("profiles.json").exists());
}

#[cfg(windows)]
#[test]
fn synthetic_electron_settings_roundtrip() {
    use aes_gcm::{Aes256Gcm, KeyInit, Nonce, aead::Aead};
    use base64::{Engine, engine::general_purpose::STANDARD};
    use windows_dpapi::{Scope, encrypt_data};
    let d = tempdir().unwrap();
    let root = d.path();
    let key = [42; 32];
    let iv = [12; 12];
    let mut wrapped = b"DPAPI".to_vec();
    wrapped.extend_from_slice(&encrypt_data(&key, Scope::User, None).unwrap());
    write_json(
        root,
        "Local State",
        &json!({"os_crypt":{"encrypted_key":STANDARD.encode(wrapped)}}),
    )
    .unwrap();
    let mut value = b"v10".to_vec();
    value.extend_from_slice(&iv);
    let encrypted = Aes256Gcm::new_from_slice(&key)
        .unwrap()
        .encrypt(Nonce::from_slice(&iv), b"synthetic-password".as_slice())
        .unwrap();
    value.extend_from_slice(&encrypted);
    let encoded = format!("enc:v1:{}", STANDARD.encode(value));
    write_json(
        root,
        "profiles.json",
        &json!([{"id":"sample","proxy":{"password":encoded}}]),
    )
    .unwrap();
    let rows = profiles(root).unwrap();
    assert_eq!(rows[0]["proxy"]["password"], "synthetic-password");
    save_profiles(root, &rows).unwrap();
    assert_eq!(profiles(root).unwrap(), rows);
    let protected = encrypt_data(
        b"synthetic-automation-token-000000000000",
        Scope::User,
        None,
    )
    .unwrap();
    let raw = format!("enc:v1:{}", STANDARD.encode(protected));
    assert_eq!(
        unprotect_token_at(root, &raw).unwrap(),
        "synthetic-automation-token-000000000000"
    );
}

#[cfg(windows)]
#[test]
fn second_write_error_rolls_back_exact_profile_bytes() {
    use std::os::windows::fs::OpenOptionsExt;
    let current = tempdir().unwrap();
    let source = tempdir().unwrap();
    let root = current.path();
    save_profiles(root, &[json!({"id":"original"})]).unwrap();
    save_proxies(
        root,
        &[json!({"host":"one.invalid","password":"synthetic-old"})],
    )
    .unwrap();
    save_profiles(source.path(), &[json!({"id":"next"})]).unwrap();
    save_proxies(
        source.path(),
        &[json!({"host":"two.invalid","password":"synthetic-new"})],
    )
    .unwrap();
    let before = fs::read(root.join("profiles.json")).unwrap();
    let bundle = export(source.path(), "sample").unwrap();
    // Deliberately hold FILE_SHARE_READ only. Reading the proxy store succeeds
    // but the second atomic rename cannot replace the open test fixture.
    let _held = fs::OpenOptions::new()
        .read(true)
        .share_mode(1)
        .open(root.join("proxies.json"))
        .unwrap();
    assert!(import(root, "sample", &bundle).is_err());
    assert_eq!(fs::read(root.join("profiles.json")).unwrap(), before);
    assert_eq!(proxies(root).unwrap()[0]["host"], "one.invalid");
}
