//! Checks are invoked by the manager. The checked archive is extracted into
//! a fresh private staging folder; only a complete, validated tree is renamed
//! into the candidate set. Never overwrite the engine running a profile.
use super::{Version, bundled, chromium, current, dotted, file_version, ordinary, parse, system};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{self, Read, Seek},
    os::windows::fs::OpenOptionsExt,
    path::{Path, PathBuf},
    process::Command,
};

const REPO: &str = "ungoogled-software/ungoogled-chromium-windows";
const ERR: &str = "INVALID_ENGINE_RELEASE";
const FS_ERROR: &str = "ENGINE_WRITE_ERROR";
const NETWORK: &str = "UPDATE_UNAVAILABLE";
const LIMIT: u64 = 512 * 1024 * 1024;
pub(super) const EXPANDED: u64 = 1536 * 1024 * 1024;

struct Release {
    version: Version,
    url: String,
    sha: String,
    size: u64,
    folder: String,
}

impl Release {
    fn from_json(json: &Value) -> Option<Self> {
        let tag = json.get("tag_name")?.as_str()?;
        let (base, revision) = tag.split_once('-')?;
        let version = parse(base)?;
        if dotted(version) != base
            || revision.is_empty()
            || revision.len() > 24
            || !revision
                .split('.')
                .all(|t| !t.is_empty() && t.bytes().all(|b| b.is_ascii_digit()))
        {
            return None;
        }
        let folder = format!("ungoogled-chromium_{tag}_windows_x64");
        let name = format!("{folder}.zip");
        let asset = json["assets"]
            .as_array()?
            .iter()
            .find(|v| v["name"] == name)?;
        let url = format!("https://github.com/{REPO}/releases/download/{tag}/{name}");
        if asset["browser_download_url"] != url {
            return None;
        }
        let sha = asset
            .get("digest")?
            .as_str()?
            .strip_prefix("sha256:")?
            .to_ascii_lowercase();
        let size = asset["size"].as_u64()?;
        if sha.len() != 64
            || !sha.bytes().all(|c| c.is_ascii_hexdigit())
            || !(1..=LIMIT).contains(&size)
        {
            return None;
        }
        Some(Self {
            version,
            url,
            sha,
            size,
            folder,
        })
    }
}

fn request(max: u64, timeout: u32) -> Result<Command, String> {
    let mut cmd = system("curl.exe")?;
    // No curlrc, credentials, ambient redirects to non-TLS transports or shell.
    cmd.args([
        "--disable",
        "--fail",
        "--silent",
        "--show-error",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--connect-timeout",
        "12",
        "--max-time",
        &timeout.to_string(),
        "--max-filesize",
        &max.to_string(),
        "--user-agent",
        "jozmoz-desktop/3.1",
    ]);
    Ok(cmd)
}

fn latest() -> Result<Release, String> {
    let output = request(1024 * 1024, 30)?
        .arg(format!(
            "https://api.github.com/repos/{REPO}/releases/latest"
        ))
        .output()
        .map_err(|_| NETWORK)?;
    if !output.status.success() {
        return Err(NETWORK.into());
    }
    Release::from_json(&serde_json::from_slice(&output.stdout).map_err(|_| ERR)?)
        .ok_or_else(|| ERR.into())
}

fn verify(path: &Path, release: &Release) -> Result<File, String> {
    // Use the same handle for hashing and extraction. Deny concurrent write and replacement.
    let mut input = File::options()
        .read(true)
        .share_mode(1)
        .open(path)
        .map_err(|_| NETWORK)?;
    if input.metadata().map_err(|_| NETWORK)?.len() != release.size {
        return Err(ERR.into());
    }
    let mut hash = Sha256::new();
    let mut buf = vec![0; 128 * 1024];
    loop {
        let n = input.read(&mut buf).map_err(|_| NETWORK)?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
    }
    if format!("{:x}", hash.finalize()) != release.sha {
        return Err("ENGINE_CHECKSUM_FAILED".into());
    }
    input.rewind().map_err(|_| NETWORK)?;
    Ok(input)
}

/// ZIP paths are relative to one expected upstream folder. Exclude drive
/// letters, streams, absolute paths, reserved device names and Windows aliases.
fn relative(raw: &str, folder: &str) -> Option<PathBuf> {
    let tail = raw.strip_prefix(folder)?.strip_prefix('/')?;
    if tail.len() > 240 {
        return None;
    }
    let mut out = PathBuf::new();
    for part in tail.strip_suffix('/').unwrap_or(tail).split('/') {
        if part.is_empty()
            || part.ends_with(['.', ' '])
            || part
                .chars()
                .any(|ch| ch.is_control() || r#"\/:*?"<>|"#.contains(ch))
        {
            return None;
        }
        let stem = part.split('.').next()?.trim().to_ascii_uppercase();
        if matches!(
            stem.as_str(),
            "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
        ) || (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.chars().count() == 4
            && stem.ends_with(|c: char| c.is_ascii_digit() || "¹²³".contains(c))
        {
            return None;
        }
        out.push(part);
    }
    Some(out)
}

fn extract(path: &Path, out: &Path, release: &Release) -> Result<(), String> {
    let zip = verify(path, release)?;
    let mut archive = zip::ZipArchive::new(zip).map_err(|_| ERR)?;
    if archive.len() > 4096 {
        return Err(ERR.into());
    }
    fs::create_dir(out).map_err(|_| FS_ERROR)?;
    let mut left = EXPANDED;
    for i in 0..archive.len() {
        let mut item = archive.by_index(i).map_err(|_| ERR)?;
        if item.is_symlink() || item.size() > left {
            return Err(ERR.into());
        }
        let name = item.name().map_err(|_| ERR)?;
        if item.is_dir() && name.trim_end_matches('/') == release.folder {
            continue;
        }
        let rel = relative(&name, &release.folder).ok_or(ERR)?;
        let target = out.join(rel);
        if item.is_dir() {
            fs::create_dir_all(&target).map_err(|_| FS_ERROR)?;
            continue;
        }
        let size = item.size();
        fs::create_dir_all(target.parent().ok_or(ERR)?).map_err(|_| FS_ERROR)?;
        let mut output = File::create_new(target).map_err(|_| FS_ERROR)?;
        let copied = io::copy(&mut (&mut item).take(size + 1), &mut output).map_err(|_| ERR)?;
        if copied != size {
            return Err(ERR.into());
        }
        left -= size;
    }
    if file_version(&out.join("chrome.exe")) != Some(release.version)
        || chromium(out).map(|(ver, _)| ver) != Some(release.version)
    {
        return Err(ERR.into());
    }
    fs::write(out.join("version.txt"), dotted(release.version)).map_err(|_| FS_ERROR)?;
    super::integrity::seal(out)
}

/// Return available Chromium version after a check. Activation occurs on the
/// next launch; old versions stay available if the new folder is incomplete.
pub fn update(root: &Path) -> Result<String, String> {
    let bundle = bundled()?;
    apply_update(root, &bundle, &latest()?)
}

fn apply_update(root: &Path, bundle: &Path, release: &Release) -> Result<String, String> {
    if let Some((current, _)) = current(root, bundle)
        && current >= release.version
    {
        return Ok(dotted(current));
    }
    let versions = root.join("chromium-updates");
    fs::create_dir_all(&versions).map_err(|_| FS_ERROR)?;
    if !ordinary(&versions, true) {
        return Err(FS_ERROR.into());
    }
    let value = dotted(release.version);
    let destination = versions.join(&value);
    if destination.try_exists().map_err(|_| FS_ERROR)? {
        return Err("ENGINE_VERSION_CONFLICT".into());
    }
    let tmp = tempfile::tempdir_in(&versions).map_err(|_| FS_ERROR)?;
    let path = tmp.path().join("engine.zip");
    let result = request(release.size, 900)?
        .args(["--location", "--max-redirs", "4", "--output"])
        .arg(&path)
        .arg(&release.url)
        .output()
        .map_err(|_| NETWORK)?;
    if !result.status.success() {
        return Err(NETWORK.into());
    }
    let out = tmp.path().join("candidate");
    extract(&path, &out, release)?;
    // Same volume and a unique destination: failures leave both previous
    // versions and the bundled copy intact.
    fs::rename(out, destination).map_err(|_| FS_ERROR)?;
    Ok(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn sample() -> Value {
        let tag = "159.0.8154.112-1.1";
        let name = format!("ungoogled-chromium_{tag}_windows_x64.zip");
        json!({"tag_name":tag,"assets":[{"name":name,
            "browser_download_url":format!("https://github.com/{REPO}/releases/download/{tag}/{name}"),
            "digest":format!("sha256:{:x}",Sha256::digest(b"abc")),"size":3}]})
    }
    #[test]
    fn trust_chain() {
        let release = Release::from_json(&sample()).unwrap();
        let tmp = tempfile::tempdir().unwrap();
        let f = tmp.path().join("archive.zip");
        fs::write(&f, b"abc").unwrap();
        verify(&f, &release).unwrap();
        fs::write(&f, b"abd").unwrap();
        assert_eq!(verify(&f, &release).unwrap_err(), "ENGINE_CHECKSUM_FAILED");
        fs::write(&f, b"ab").unwrap();
        assert!(verify(&f, &release).is_err());
        for (key, value) in [
            (
                "browser_download_url",
                json!("https://example.com/file.zip"),
            ),
            ("digest", json!("sha256:abcd")),
            ("size", json!(LIMIT + 1)),
        ] {
            let mut tampered = sample();
            tampered["assets"][0][key] = value;
            assert!(Release::from_json(&tampered).is_none());
        }
    }
    #[test]
    fn rejects_windows_paths() {
        for value in [
            "other/a",
            "dir/../a",
            "dir/./evil",
            "dir/C:/x",
            "dir/x:stream",
            "dir/a/../x",
            "dir//unc",
            "dir/con",
            "dir/aux.txt",
            "dir/COM1.exe",
            r"dir/..\a",
            "dir/file.",
        ] {
            assert!(relative(value, "dir").is_none(), "{value}");
        }
        assert_eq!(
            relative("dir/locales/fa.pak", "dir").unwrap(),
            Path::new("locales").join("fa.pak")
        );
    }

    #[test]
    #[ignore = "run explicitly with an upstream archive in target/"]
    fn extract_upstream() {
        let mut release = Release::from_json(&sample()).unwrap();
        release.sha = "0605aabc71e05a580023bc660d07ba2bbc704c2605f641d955e35d01d27d311f".into();
        release.size = 207526857;
        let tmp = tempfile::tempdir().unwrap();
        let archive = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../target")
            .join(format!("{}.zip", release.folder));
        let out = tmp.path().join("engine");
        extract(&archive, &out, &release).unwrap();
        assert!(super::super::integrity::verified(&out));
        let empty = tmp.path().join("none");
        fs::create_dir(tmp.path().join("chromium-updates")).unwrap();
        let installed = tmp
            .path()
            .join("chromium-updates")
            .join(dotted(release.version));
        fs::rename(&out, &installed).unwrap();
        assert_eq!(
            current(tmp.path(), &empty).unwrap().1,
            installed.join("chrome.exe")
        );
        fs::write(installed.join("chrome_elf.dll"), b"broken").unwrap();
        assert!(current(tmp.path(), &empty).is_none());
    }

    #[test]
    #[ignore = "opt-in external GitHub release metadata and HEAD requests, no download"]
    fn check_current_release() {
        let release = latest().expect("GitHub HTTPS release metadata");
        let ver = dotted(release.version);
        let tmp = tempfile::tempdir().unwrap();
        let current = tmp.path().join("chromium");
        fs::create_dir_all(current.join("locales")).unwrap();
        for file in [
            "chrome.exe",
            "chrome.dll",
            "resources.pak",
            "locales/en-US.pak",
            "icudtl.dat",
        ] {
            fs::write(current.join(file), b"fixture").unwrap();
        }
        fs::write(current.join("version.txt"), &ver).unwrap();
        assert_eq!(apply_update(tmp.path(), &current, &release).unwrap(), ver);
        assert!(!tmp.path().join("chromium-updates").exists());
        let result = request(LIMIT, 60)
            .unwrap()
            .args([
                "--location",
                "--max-redirs",
                "4",
                "--head",
                "--output",
                "NUL",
                "--write-out",
                "%{response_code}",
            ])
            .arg(&release.url)
            .output()
            .unwrap();
        eprintln!(
            "Stable Windows x64 {ver}. Archive HEAD {}",
            String::from_utf8_lossy(&result.stdout)
        );
        assert!(
            result.status.success(),
            "HEAD failed with code {:?}",
            result.status.code()
        );
        assert_eq!(result.stdout, b"200");
    }
}
