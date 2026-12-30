use jozmoz_store::{export_cookies, import_cookies};
use serde_json::{Value, json};
use std::{fs, path::Path, process::Command};
use tempfile::tempdir;

const FILE: &str = "cookies.staged.json";

#[test]
fn staged_codec_agrees_with_v303_on_synthetic_records() {
    let d = tempdir().unwrap();
    let root = d.path();
    let mut inputs=vec![
        json!({"cookies":[{"name":"  نام ","domain":" .example. test","expires":"42.9",
            "secure":true,"httpOnly":true,"value":"a\tb","path":"path","sameSite":"NONE"},
            {"host":"demo.test","name":"keep","value":"A\r\nB\u{0000}C","sameSite":"STRICT"},
            null, {}, {"name":"bad","domain":"a/b"}]}).to_string(),
        "# Netscape HTTP Cookie File\r\n#HttpOnly_.example.test\tTRUE\t/work\tTRUE\t789\tcookie\tone\ttwo\r\nanother.test\tFALSE\t/\tFALSE\t0\tk\tv".into(),
        "[]".into()
    ];
    for i in 0..32 {
        inputs.push(json!([{"name":format!("  demo-{i}"),"host":"demo.test","path":if i%2==0{"docs"}else{"/"},
            "sameSite":(["lax","None","strict","invalid"][i%4]),"secure":i%2==0,"httpOnly":i%3==0,
            "expires":if i%4==0{json!("1234.8")}else{json!(i)},"value":i}]).to_string());
    }
    fs::write(root.join("samples"), serde_json::to_vec(&inputs).unwrap()).unwrap();
    let js = r#"
        const api = require(process.argv[1]), fs = require('node:fs');
        const samples=JSON.parse(fs.readFileSync('samples','utf8'));
        const result=samples.map(text=>{
          const {ok,cookies}=api.parseCookiesInput(text);
          if(!ok) throw Error('test data');
          return [cookies, api.serializeCookiesOutput(cookies, 'netscape')];
        });
        fs.writeFileSync('expected',JSON.stringify(result));
    "#;
    let status = Command::new("node")
        .args(["-e", js])
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../main.js"))
        .env("PORTABLE_EXECUTABLE_DIR", root)
        .env("ProgramFiles", root)
        .env("ProgramFiles(x86)", root)
        .env("LOCALAPPDATA", root)
        .env("APPDATA", root)
        .env("JOZMOZ_RUST_CORE", "0")
        .env_remove("REQUIRE_RUST")
        .current_dir(root)
        .status()
        .unwrap();
    assert!(status.success());
    let expected: Vec<Value> =
        serde_json::from_slice(&fs::read(root.join("expected")).unwrap()).unwrap();
    assert_eq!(expected.len(), inputs.len());
    for (text, sample) in inputs.iter().zip(expected) {
        let n = import_cookies(root, text).unwrap();
        assert_eq!(n, sample[0].as_array().unwrap().len());
        let json: Value = serde_json::from_str(&export_cookies(root, false).unwrap()).unwrap();
        assert_eq!(json, sample[0]);
        assert_eq!(export_cookies(root, true).unwrap(), sample[1]);
    }
}

#[test]
fn export_and_import_are_explicit_and_scoped() {
    let dir = tempdir().unwrap();
    let root = dir.path();
    fs::write(root.join("unrelated.txt"), "unchanged").unwrap();
    assert_eq!(export_cookies(root, false).unwrap(), "[]");
    let text = "demo.test\tFALSE\t/\tFALSE\t0\titem\t";
    assert_eq!(import_cookies(root, text).unwrap(), 1);
    assert!(
        export_cookies(root, true)
            .unwrap()
            .ends_with(&format!("{text}\n"))
    );
    assert_eq!(fs::read_dir(root).unwrap().count(), 2);
    let staged = fs::read(root.join(FILE)).unwrap();
    for invalid in ["", "{}", "not a cookie", "[bad", "# comment only"] {
        assert!(import_cookies(root, invalid).is_err());
        assert_eq!(fs::read(root.join(FILE)).unwrap(), staged);
    }
    assert!(import_cookies(Path::new("relative"), "[]").is_err());
    assert!(import_cookies(&root.join("a/.."), "[]").is_err());
    assert_eq!(fs::read(root.join("unrelated.txt")).unwrap(), b"unchanged");
}

#[test]
fn input_and_output_limits() {
    let dir = tempdir().unwrap();
    let root = dir.path();
    let input = json!([{"name":"x".repeat(320),"value":"😀".repeat(5000),"domain":"demo.test","path":"a".repeat(999)}]);
    assert_eq!(import_cookies(root, &input.to_string()).unwrap(), 1);
    let rows: Value = serde_json::from_str(&export_cookies(root, false).unwrap()).unwrap();
    assert_eq!(
        rows[0]["value"].as_str().unwrap().encode_utf16().count(),
        8192
    );
    assert_eq!(rows[0]["name"].as_str().unwrap().len(), 256);
    // Legacy import prefixes a slash after clipping. Export normalizes again.
    let stored: Value = serde_json::from_slice(&fs::read(root.join(FILE)).unwrap()).unwrap();
    assert_eq!(stored[0]["path"].as_str().unwrap().len(), 513);
    assert_eq!(rows[0]["path"].as_str().unwrap().len(), 512);
    let input = "demo.test\tFALSE\t/\tFALSE\t0\titem\ttest\n".repeat(5010);
    assert_eq!(import_cookies(root, &input).unwrap(), 5000);
    assert!(import_cookies(root, &"x".repeat(32 * 1024 * 1024 + 1)).is_err());
    fs::write(root.join(FILE), "malformed").unwrap();
    assert!(export_cookies(root, false).is_err());
}

#[test]
fn refuses_redirected_storage() {
    let dir = tempdir().unwrap();
    let root = dir.path();
    let other = tempdir().unwrap();
    fs::write(other.path().join(FILE), "unchanged").unwrap();
    let link = root.join("redirected");
    #[cfg(windows)]
    {
        let status = Command::new("node")
            .args([
                "-e",
                "require('node:fs').symlinkSync(process.argv[1],process.argv[2],'junction')",
            ])
            .arg(other.path())
            .arg(&link)
            .status()
            .unwrap();
        assert!(status.success());
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(other.path(), &link).unwrap();
    assert!(import_cookies(&link, "[]").is_err());
    assert!(export_cookies(&link, false).is_err());
    fs::create_dir(root.join(FILE)).unwrap();
    assert!(import_cookies(root, "[]").is_err());
    assert!(export_cookies(root, false).is_err());
    assert_eq!(fs::read(other.path().join(FILE)).unwrap(), b"unchanged");
}
