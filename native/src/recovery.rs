//! The host supplies serialized bytes after JSON validation and encryption.
//! The caller owns the writer lock. No deletion or profile discovery is exposed.
use std::{
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
};

#[derive(Clone, Copy)]
pub enum Collection {
    Profiles,
    Proxies,
}
impl Collection {
    fn stem(self) -> &'static str {
        match self {
            Self::Profiles => "profiles",
            Self::Proxies => "proxies",
        }
    }
}

pub struct Store(PathBuf);

impl Store {
    pub fn open(root: &Path) -> io::Result<Self> {
        let meta = fs::symlink_metadata(root)?;
        if !root.is_absolute() || !meta.is_dir() || super::storage::redirected(&meta) {
            return Err(io::ErrorKind::PermissionDenied.into());
        }
        Ok(Self(root.canonicalize()?))
    }

    fn check(&self) -> io::Result<()> {
        if super::storage::redirected(&fs::symlink_metadata(&self.0)?) {
            return Err(io::ErrorKind::PermissionDenied.into());
        }
        Ok(())
    }

    /// Write a prevalidated backup first. Never infer a safe backup from raw
    /// on-disk bytes, which can contain legacy plaintext credentials.
    pub fn save(
        &mut self,
        kind: Collection,
        current: &[u8],
        backup: Option<&[u8]>,
    ) -> io::Result<()> {
        self.check()?;
        let name = kind.stem();
        if let Some(prev) = backup {
            atomic(&self.0.join(format!("{name}.json.bak")), prev)?;
        }
        atomic(&self.0.join(format!("{name}.json")), current)
    }

    /// Read candidates in the same preference order as restoreLatestBackup.
    /// The host validator must return a normalized array or None.
    pub fn recover(
        &mut self,
        kind: Collection,
        mut validate: impl FnMut(&[u8]) -> Option<Vec<u8>>,
    ) -> io::Result<bool> {
        self.check()?;
        let stem = kind.stem();
        let primary = self.0.join(format!("{stem}.json"));
        let mut try_file = |path: &Path| -> io::Result<bool> {
            let meta = match fs::symlink_metadata(path) {
                Ok(m) => m,
                Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(false),
                Err(e) => return Err(e),
            };
            if !meta.is_file() || super::storage::redirected(&meta) {
                return Ok(false);
            }
            if let Some(data) = validate(&fs::read(path)?) {
                atomic(&primary, &data)?;
                return Ok(true);
            }
            Ok(false)
        };
        if try_file(&self.0.join(format!("{stem}.json.bak")))? {
            return Ok(true);
        }
        let prefix = format!("{stem}.corrupt-");
        let mut files = Vec::new();
        for entry in fs::read_dir(&self.0)? {
            let Ok(name) = entry?.file_name().into_string() else {
                continue;
            };
            if name.starts_with(&prefix) && name.ends_with(".json") {
                files.push(name);
            }
        }
        files.sort_by(|a, b| b.encode_utf16().cmp(a.encode_utf16()));
        for name in files {
            if try_file(&self.0.join(name))? {
                return Ok(true);
            }
        }
        Ok(false)
    }
}

fn atomic(target: &Path, data: &[u8]) -> io::Result<()> {
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let tmp = target.with_extension(format!(
        "{}.{}.tmp",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    let mut file = File::create_new(&tmp)?;
    let result = file.write_all(data).and_then(|_| file.sync_all());
    drop(file);
    if let Err(e) = result.and_then(|_| fs::rename(&tmp, target)) {
        let _ = fs::remove_file(tmp);
        return Err(e);
    }
    Ok(())
}

#[cfg(test)]
mod test {
    use super::*;
    #[test]
    fn backup_priority_and_failure() -> io::Result<()> {
        let dir = std::env::temp_dir().join(format!("jozmoz-recovery-{}", std::process::id()));
        fs::create_dir(&dir)?;
        let mut store = Store::open(&dir)?;
        let valid = |b: &[u8]| (b == b"[1]" || b == b"[2]").then(|| b.to_vec());
        let which = Collection::Profiles;
        store.save(which, b"[3]", Some(b"[1]"))?;
        fs::write(dir.join("profiles.corrupt-1.json"), b"[2]")?;
        fs::write(dir.join("profiles.corrupt-2.json"), b"bad")?;
        let file = dir.join("profiles.json");
        assert!(store.recover(which, valid)?);
        assert_eq!(fs::read(&file)?, b"[1]");
        fs::write(dir.join("profiles.json.bak"), b"bad")?;
        assert!(store.recover(which, valid)?);
        assert_eq!(fs::read(&file)?, b"[2]");
        assert!(!store.recover(which, |_| None)?);
        assert_eq!(fs::read(&file)?, b"[2]");
        fs::create_dir(dir.join("proxies.json"))?;
        assert!(store.save(Collection::Proxies, b"[]", None).is_err());
        assert!(fs::read_dir(&dir)?.all(|e| e.unwrap().path().extension().unwrap() != "tmp"));
        fs::remove_dir_all(dir)
    }
}
