#![forbid(unsafe_code)]
//! Windows selection, native desktop shortcuts and transactional engine updates.
mod integrity;
mod update;
pub use update::update;

use std::{
    env, fs,
    os::windows::{fs::MetadataExt, process::CommandExt},
    path::{Path, PathBuf},
    process::Command,
};
use winsafe::{self as w, co, prelude::*};

type Version = [u16; 4];
const NO_BROWSER: &str = "NO_BROWSER";

fn parse(raw: &str) -> Option<Version> {
    let mut parts = raw.split('.');
    let mut value = [0; 4];
    for part in &mut value {
        let s = parts.next()?;
        if s.is_empty() || !s.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        *part = s.parse().ok()?;
    }
    (parts.next().is_none() && value[0] != 0).then_some(value)
}

fn dotted(v: Version) -> String {
    let [a, b, c, d] = v;
    format!("{a}.{b}.{c}.{d}")
}

fn file_version(path: &Path) -> Option<Version> {
    let resource = w::HVERSIONINFO::GetFileVersionInfo(path.to_str()?).ok()?;
    let v = resource.version_info().ok()?.dwFileVersion();
    (v[0] > 0).then_some(v)
}

fn detected(path: &Path) -> Option<Version> {
    file_version(path).or_else(|| {
        let raw = fs::read_to_string(path.parent()?.join("version.txt")).ok()?;
        parse(raw.trim().trim_start_matches('\u{feff}'))
    })
}

/// Chromium-compatible version, keeping the major in sync for vendor builds.
pub fn version(exe: &Path) -> String {
    let mut value = detected(exe).unwrap_or_default();
    if exe
        .file_name()
        .is_some_and(|n| n.eq_ignore_ascii_case("brave.exe"))
    {
        value[1..].fill(0);
    }
    dotted(value)
}

fn system(command: &str) -> Result<Command, String> {
    let windows = env::var_os("SystemRoot").ok_or("WINDOWS_MISSING")?;
    let mut cmd = Command::new(Path::new(&windows).join("System32").join(command));
    cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    Ok(cmd)
}

fn ordinary(path: &Path, directory: bool) -> bool {
    fs::symlink_metadata(path).is_ok_and(|m| {
        m.file_attributes() & 0x400 == 0
            && if directory {
                m.is_dir()
            } else {
                m.is_file() && m.len() > 0
            }
    })
}

fn signed_brave(exe: &Path) -> bool {
    if !ordinary(exe, false) {
        return false;
    }
    let Ok(mut cmd) = system(r"WindowsPowerShell\v1.0\powershell.exe") else {
        return false;
    };
    // Windows' Authenticode cmdlet verifies trust and certificate identity.
    // The path is data only, never interpolated into PowerShell source.
    cmd.args(["-NoProfile", "-NonInteractive", "-Command",
        r#"$s=Get-AuthenticodeSignature -LiteralPath $env:JOZMOZ_SIGNED_IMAGE; if ($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notmatch '(^|,\s*)O="Brave Software, Inc\."(,|$)') {exit 1}"#])
       .env("JOZMOZ_SIGNED_IMAGE",exe)
       .output().is_ok_and(|o| o.status.success())
}

fn bundled() -> Result<PathBuf, String> {
    let exe = env::current_exe().map_err(|_| NO_BROWSER)?;
    Ok(exe.parent().ok_or(NO_BROWSER)?.join("chromium"))
}

fn chromium(dir: &Path) -> Option<(Version, PathBuf)> {
    if !ordinary(dir, true)
        || ![
            "chrome.exe",
            "chrome.dll",
            "resources.pak",
            "locales/en-US.pak",
            "icudtl.dat",
        ]
        .iter()
        .all(|item| ordinary(&dir.join(item), false))
    {
        return None;
    }
    let exe = dir.join("chrome.exe");
    Some((detected(&exe)?, exe))
}

fn current(root: &Path, bundle: &Path) -> Option<(Version, PathBuf)> {
    let bundled = chromium(bundle);
    let versions = root.join("chromium-updates");
    if ordinary(&versions, true)
        && let Ok(entries) = fs::read_dir(&versions)
    {
        let mut candidates = entries
            .flatten()
            .filter_map(|entry| {
                let v = entry.file_name().to_str().and_then(parse)?;
                if bundled.as_ref().is_some_and(|(current, _)| *current >= v) {
                    return None;
                }
                Some((v, entry.path()))
            })
            .collect::<Vec<_>>();
        candidates.sort_unstable();
        for (version, path) in candidates.into_iter().rev() {
            if let Some((actual, exe)) = chromium(&path)
                && version == actual
                && integrity::verified(&path)
            {
                return Some((version, exe));
            }
        }
    }
    bundled
}
fn newest(root: &Path, bundle: &Path) -> Option<(Version, PathBuf)> {
    let trusted = current(root, bundle);
    match chromium(&root.join("chromium")) {
        Some(legacy) if trusted.as_ref().is_none_or(|(v, _)| legacy.0 > *v) => Some(legacy),
        _ => trusted,
    }
}
/// Only the bundled engine and verified releases may host privileged UI.
pub fn chromium_for_manager(root: &Path) -> Result<PathBuf, String> {
    current(root, &bundled()?)
        .map(|(_, path)| path)
        .ok_or_else(|| NO_BROWSER.to_string())
}

/// Prefer an installed signed engine, falling back to complete Chromium payloads.
pub fn discover(root: &Path) -> Result<PathBuf, String> {
    for key in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
        if let Some(base) = env::var_os(key) {
            let path =
                PathBuf::from(base).join(r"BraveSoftware\Brave-Browser\Application\brave.exe");
            if path.is_absolute() && signed_brave(&path) {
                return Ok(path);
            }
        }
    }
    newest(root, &bundled()?)
        .map(|(_, path)| path)
        .ok_or_else(|| NO_BROWSER.to_owned())
}

fn safe_name(id: &str, name: &str) -> Result<String, String> {
    if id.is_empty()
        || id.len() > 128
        || !id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
    {
        return Err("INVALID_ID".into());
    }
    let name: String = name
        .chars()
        .filter(|c| {
            !c.is_control()
                && !r#"<>:"/\|?*"#.contains(*c)
                && !matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
        })
        .take(48)
        .collect();
    let name = name.trim_matches([' ', '.']);
    Ok(format!(
        "jozmoz - {}.lnk",
        if name.is_empty() { id } else { name }
    ))
}

fn make_link(exe: &Path, link: &Path, id: &str) -> w::HrResult<()> {
    let shell = w::CoCreateInstance::<w::IShellLink>(
        &co::CLSID::ShellLink,
        None::<&w::IUnknown>,
        co::CLSCTX::INPROC_SERVER,
    )?;
    let target = exe.to_string_lossy();
    shell.SetPath(&target)?;
    shell.SetArguments(&format!("--profile {id}"))?;
    shell.SetIconLocation(&target, 0)?;
    shell
        .QueryInterface::<w::IPersistFile>()?
        .Save(Some(&link.to_string_lossy()), true)
}

/// The portable launcher outlives its extraction folder. Point links at that
/// launcher, never at a transient extracted executable or the engine itself.
pub fn shortcut(_root: &Path, id: &str, name: &str) -> Result<(), String> {
    let file = safe_name(id, name)?;
    let exe = match env::var_os("JOZMOZ_PORTABLE_EXE") {
        Some(path) => PathBuf::from(path),
        None => env::current_exe().map_err(|_| "EXE_MISSING")?,
    };
    if !exe.is_absolute()
        || !ordinary(&exe, false)
        || !exe
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("exe"))
    {
        return Err("EXE_MISSING".into());
    }
    let _com = w::CoInitializeEx(co::COINIT::APARTMENTTHREADED).map_err(|_| "COM_UNAVAILABLE")?;
    let desktop = w::SHGetKnownFolderPath(&co::KNOWNFOLDERID::Desktop, co::KF::DEFAULT, None)
        .map_err(|_| "DESKTOP_UNAVAILABLE")?;
    let link = Path::new(&desktop).join(file);
    if link.try_exists().unwrap_or(true) {
        return Err("SHORTCUT_EXISTS".into());
    }
    make_link(&exe, &link, id).map_err(|_| "SHORTCUT_FAILED".into())
}

#[cfg(test)]
mod tests;
