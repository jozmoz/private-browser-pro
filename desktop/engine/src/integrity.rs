//! Integrity record for a staged, archive-verified engine. A record travels with
//! the directory but only the Windows account that installed it can open it.
//! Any changed, missing, extra or redirected file invalidates that candidate.
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Read},
    path::Path,
};
use windows_dpapi::{Scope, decrypt_data, encrypt_data};
const RECORD: &str = ".jozmoz-verified";
const CONTEXT: &[u8] = b"jozmoz:chromium-update:v1";
fn digest(root: &Path) -> io::Result<[u8; 32]> {
    use std::os::windows::fs::MetadataExt;
    let mut hash = Sha256::new();
    let mut queue = vec![root.to_path_buf()];
    let mut remaining = super::update::EXPANDED + 1024;
    let mut count = 0;
    let mut buf = vec![0; 128 * 1024];
    while let Some(dir) = queue.pop() {
        let mut entries = Vec::new();
        for entry in fs::read_dir(&dir)? {
            count += 1;
            if count > 8192 {
                return Err(io::ErrorKind::InvalidData.into());
            }
            entries.push(entry?.path());
        }
        entries.sort();
        for path in entries {
            let meta = fs::symlink_metadata(&path)?;
            if meta.file_attributes() & 0x400 != 0 {
                return Err(io::ErrorKind::InvalidData.into());
            }
            if path == root.join(RECORD) {
                continue;
            }
            let rel = path
                .strip_prefix(root)
                .ok()
                .and_then(Path::to_str)
                .ok_or(io::ErrorKind::InvalidData)?;
            hash.update(rel.as_bytes());
            hash.update([0, meta.is_dir() as u8]);
            if meta.is_dir() {
                queue.push(path);
            } else if meta.is_file() {
                remaining = remaining
                    .checked_sub(meta.len())
                    .ok_or(io::ErrorKind::InvalidData)?;
                hash.update(meta.len().to_le_bytes());
                let mut file = fs::File::open(path)?;
                let mut left = meta.len();
                while left > 0 {
                    let n = (left as usize).min(buf.len());
                    file.read_exact(&mut buf[..n])?;
                    hash.update(&buf[..n]);
                    left -= n as u64;
                }
            } else {
                return Err(io::ErrorKind::InvalidData.into());
            }
        }
    }
    Ok(hash.finalize().into())
}
pub(super) fn seal(root: &Path) -> Result<(), String> {
    use std::io::Write;
    let hash = digest(root).map_err(|_| "ENGINE_CHECKSUM_FAILED")?;
    let record = encrypt_data(&hash, Scope::User, Some(CONTEXT))
        .map_err(|_| "ENGINE_SECURE_STORAGE_FAILED")?;
    fs::File::create_new(root.join(RECORD))
        .and_then(|mut f| f.write_all(&record))
        .map_err(|_| "ENGINE_WRITE_ERROR".into())
}
pub(super) fn verified(root: &Path) -> bool {
    let record = root.join(RECORD);
    if !super::ordinary(&record, false)
        || !fs::metadata(&record).is_ok_and(|meta| meta.len() <= 4096)
    {
        return false;
    }
    let Ok(data) = fs::read(record) else {
        return false;
    };
    let Ok(expected) = decrypt_data(&data, Scope::User, Some(CONTEXT)) else {
        return false;
    };
    expected.len() == 32 && digest(root).is_ok_and(|hash| expected == hash)
}
