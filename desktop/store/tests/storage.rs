use jozmoz_store::*;
use serde_json::{Value, json};
use std::{fs, path::Path, process::Command};
use tempfile::tempdir;

fn sample() -> Value {
    json!({"id":"sample", "name":"نمونه", "startupUrls":["https://example.org/"],
        "bandwidth":{"download":192,"upload":96},"dailyMiB":200,"monthlyMiB":1000,
        "downloadDir":"D:\\sample","sleepMinutes":15,"tags":["General"]})
}

#[test]
fn storage_confines_writes_and_refuses_corrupt_inputs() {
    let d = tempdir().unwrap();
    let root = d.path();
    for invalid in [
        "",
        "..",
        "../elsewhere",
        "\\outside",
        "file.exe:record",
        "x.",
    ] {
        assert!(write_json(root, invalid, &json!([])).is_err());
    }
    write_json(root, "Preferences", &json!({"version":1})).unwrap();
    assert!(save_profiles(root, &[json!({"id":"../tmp"})]).is_err());
    assert!(save_profiles(root, &[sample(), sample()]).is_err());
    save_profiles(root, &[sample()]).unwrap();
    assert_eq!(profiles(root).unwrap(), vec![sample()]);
    fs::write(root.join("profiles.json"), b"invalid").unwrap();
    assert!(save_profiles(root, &[]).is_err());
    assert_eq!(fs::read(root.join("profiles.json")).unwrap(), b"invalid");
    let corrupt = json!([{"id":"proxy","password":"enc:v3:!!"}]);
    write_json(root, "proxies.json", &corrupt).unwrap();
    assert!(proxies(root).is_err());
    assert!(save_proxies(root, &[]).is_err());
    assert!(
        fs::read_to_string(root.join("proxies.json"))
            .unwrap()
            .contains("enc:v3:!!")
    );
}

#[test]
fn unreadable_vault_remains_locked() {
    let d = tempdir().unwrap();
    let root = d.path();
    assert!(!locked(root));
    assert!(set_password(root, "abc").is_err());
    fs::write(root.join("vault.json"), b"bad").unwrap();
    assert!(locked(root));
    assert!(verify(root, "").is_err());
    assert!(set_password(root, "change").is_err());
    assert!(set_password(root, "").is_err());
    assert_eq!(fs::read(root.join("vault.json")).unwrap(), b"bad");
}

#[test]
fn vault_persists_lockout() {
    let d = tempdir().unwrap();
    let root = d.path();
    set_password(root, "temporary").unwrap();
    let mut value: Value =
        serde_json::from_slice(&fs::read(root.join("vault.json")).unwrap()).unwrap();
    value["failedAttempts"] = json!(4);
    write_json(root, "vault.json", &value).unwrap();
    assert!(!verify(root, "wrong").unwrap());
    assert_eq!(verify(root, "temporary").unwrap_err(), "LOCKED_OUT");
    value["failedAttempts"] = json!(1);
    write_json(root, "vault.json", &value).unwrap();
    assert!(verify(root, "temporary").unwrap());
    let cleared: Value =
        serde_json::from_slice(&fs::read(root.join("vault.json")).unwrap()).unwrap();
    assert_eq!(cleared["failedAttempts"], 0);
    set_password(root, "").unwrap();
    assert!(!locked(root));
}

#[cfg(windows)]
#[test]
fn profile_passwords_tokens_and_backups_are_private() {
    let d = tempdir().unwrap();
    let root = d.path();
    let mut row = sample();
    row["proxy"] =
        json!({"type":"http","host":"example.invalid","port":3128,"password":"synthetic-value"});
    let rows = [row.clone()];
    let proxies_input = [row["proxy"].clone()];
    write_json(root, "profiles.json", &json!(rows)).unwrap();
    write_json(root, "proxies.json", &json!(proxies_input)).unwrap();
    save_profiles(root, &rows).unwrap();
    save_proxies(root, &proxies_input).unwrap();
    for name in [
        "profiles.json",
        "profiles.json.bak",
        "proxies.json",
        "proxies.json.bak",
    ] {
        let file = fs::read_to_string(root.join(name)).unwrap();
        assert!(!file.contains("synthetic-value"));
        assert!(file.contains("enc:v3:"));
    }
    assert_eq!(profiles(root).unwrap(), rows);
    assert_eq!(proxies(root).unwrap(), proxies_input);
    let token = "sample".repeat(8);
    let protected = protect_token(&token).unwrap();
    assert!(!protected.contains(&token));
    assert_eq!(unprotect_token(&protected).unwrap(), token);
    assert!(unprotect_token("short").is_err());
    let record: Value =
        serde_json::from_slice(&fs::read(root.join("profiles.json")).unwrap()).unwrap();
    assert!(unprotect_token(record[0]["proxy"]["password"].as_str().unwrap()).is_err());
}

#[cfg(windows)]
#[test]
fn backup_rotation_and_undo_preserve_unrelated_files() {
    let d = tempdir().unwrap();
    let root = d.path();
    let backups = root.join("backups");
    let mut row = sample();
    row["proxy"] =
        json!({"type":"http","host":"example.invalid","port":3128,"password":"synthetic-value"});
    save_profiles(root, &[row.clone()]).unwrap();
    auto_backup(root).unwrap();
    auto_backup(root).unwrap();
    assert_eq!(fs::read_dir(&backups).unwrap().count(), 1);
    let other = backups.join("project.jozmoz");
    fs::write(&other, b"untouched").unwrap();
    for v in 0..12 {
        row["name"] = json!(format!("fixture-{v}"));
        save_profiles(root, &[row.clone()]).unwrap();
        auto_backup(root).unwrap();
    }
    assert_eq!(fs::read_dir(&backups).unwrap().count(), 11);
    for file in fs::read_dir(&backups).unwrap() {
        let s = fs::read_to_string(file.unwrap().path()).unwrap();
        assert!(!s.contains("synthetic-value") && !s.contains("fixture-"));
    }
    assert_eq!(fs::read(other).unwrap(), b"untouched");
    restore_latest(root).unwrap();
    let restored = profiles(root).unwrap();
    assert_eq!(restored[0]["name"], "fixture-10");
    assert_eq!(restored[0]["proxy"]["password"], "synthetic-value");
    assert_eq!(restored[0]["downloadDir"], "D:\\sample");
    restore_latest(root).unwrap();
    assert_eq!(profiles(root).unwrap()[0], row);
}

#[test]
fn backup_bundle_checks_authentication_and_input_limits() {
    let d = tempdir().unwrap();
    let root = d.path();
    save_profiles(root, &[sample()]).unwrap();
    let bundle = export(root, "example").unwrap();
    assert!(!bundle.contains("sample"));
    assert!(import(root, "wrong", &bundle).is_err());
    let mut data: Value = serde_json::from_str(&bundle).unwrap();
    data["iterations"] = json!(1_000_001);
    assert!(import(root, "example", &data.to_string()).is_err());
    data["iterations"] = json!(210000);
    data["tag"] = json!("AA==");
    assert!(import(root, "example", &data.to_string()).is_err());
    assert_eq!(profiles(root).unwrap(), vec![sample()]);
    import(root, "example", &bundle).unwrap();
    let merged = profiles(root).unwrap();
    assert_eq!(merged.len(), 2);
    assert_ne!(merged[1]["id"], merged[0]["id"]);
    assert_eq!(merged[1]["dailyMiB"], 200);
    assert_eq!(merged[1]["downloadDir"], "");
    assert_eq!(merged[0]["downloadDir"], "D:\\sample");
}

// Deliberately execute only the trusted repository's frozen JavaScript layer,
// on disposable data. Neither real profile roots nor credentials are needed.
#[test]
fn v303_node_vault_and_bundle_parity_both_directions() {
    let d = tempdir().unwrap();
    let root = d.path().join("data");
    fs::create_dir(&root).unwrap();
    set_password(&root, "sample-فارسی").unwrap();
    save_profiles(&root, &[sample()]).unwrap();
    fs::write(d.path().join("exported"), export(&root, "test").unwrap()).unwrap();
    let js = r#"
      const fs=require('node:fs'), assert=require('node:assert/strict');
      const old=require(process.argv[1]);
      assert.ok(old.unlockVaultCore('sample-فارسی').ok);
      assert.ok(old.setVaultPasswordCore('replaced','sample-فارسی').ok);
      const test=old.importVaultBundleCore('test',{merge:false,envelopeJson:fs.readFileSync('exported','utf8')});
      assert.equal(test.importedProfiles,1);
      const saved=old.loadProfiles()[0];
      assert.equal(saved.name,'نمونه');
      assert.equal(saved.bandwidth.upload,96);
      const bundle=old.exportVaultBundleCore('آزمایشی');
      assert.ok(bundle.ok);
      fs.writeFileSync('legacy',bundle.bundleBase64);
    "#;
    let status = Command::new("node")
        .args(["-e", js])
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../main.js"))
        .env("PORTABLE_EXECUTABLE_DIR", d.path())
        .env("ProgramFiles", d.path())
        .env("ProgramFiles(x86)", d.path())
        .env("LOCALAPPDATA", d.path())
        .env("APPDATA", d.path())
        .env("JOZMOZ_RUST_CORE", "0")
        .env_remove("REQUIRE_RUST")
        .current_dir(d.path())
        .status()
        .unwrap();
    assert!(status.success());
    assert!(verify(&root, "replaced").unwrap());
    let fresh = tempdir().unwrap();
    import(
        fresh.path(),
        "آزمایشی",
        &fs::read_to_string(d.path().join("legacy")).unwrap(),
    )
    .unwrap();
    let rows = profiles(fresh.path()).unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0]["name"], "نمونه");
    assert_eq!(rows[0]["bandwidth"]["upload"], 96);
}
