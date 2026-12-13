use crate::ProfileId;
use std::{
    fs, io,
    path::{Path, PathBuf},
};

#[derive(Debug, Default, Eq, PartialEq)]
pub struct Report {
    pub exists: bool,
    pub total: u64,
    pub cache: u64,
    pub cookies: u64,
    pub extensions: u64,
}

const CACHE: &[&str] = &[
    "Default/Cache",
    "Default/Code Cache",
    "Default/GPUCache",
    "Default/Media Cache",
    "Default/DawnGraphiteCache",
    "Default/DawnWebGPUCache",
    "Default/Service Worker/CacheStorage",
    "GrShaderCache",
    "ShaderCache",
    "GraphiteDawnCache",
];
const COOKIES: &[&str] = &[
    "Default/Network/Cookies",
    "Default/Network/Cookies-journal",
    "Default/Cookies",
    "Default/Cookies-journal",
    "cookies.staged.json",
];
const EXTENSIONS: &[&str] = &["stealth-ext", "Default/Extensions"];

#[derive(Clone, Copy)]
enum Category {
    Other,
    Cache,
    Cookies,
    Extensions,
}

fn category(relative: &Path) -> Category {
    let matches = |paths: &[&str]| paths.iter().any(|p| relative == Path::new(p));
    if matches(CACHE) {
        Category::Cache
    } else if matches(COOKIES) {
        Category::Cookies
    } else if matches(EXTENSIONS) {
        Category::Extensions
    } else {
        Category::Other
    }
}

#[cfg(windows)]
pub(crate) fn redirected(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    const REPARSE_POINT: u32 = 0x400;
    meta.file_attributes() & REPARSE_POINT != 0
}
#[cfg(not(windows))]
pub(crate) fn redirected(meta: &fs::Metadata) -> bool {
    meta.is_symlink()
}

fn denied() -> io::Error {
    io::ErrorKind::PermissionDenied.into()
}

pub struct StorageRoot(PathBuf);
impl StorageRoot {
    pub fn open(root: PathBuf) -> io::Result<Self> {
        let meta = fs::symlink_metadata(&root)?;
        if !root.is_absolute() || !meta.is_dir() || redirected(&meta) {
            return Err(denied());
        }
        Ok(Self(root.canonicalize()?))
    }

    pub fn report(&self, id: ProfileId<'_>) -> io::Result<Report> {
        let mut report = Report::default();
        if redirected(&fs::symlink_metadata(&self.0)?) {
            return Err(denied());
        }
        let base = self.0.join(id.as_str());
        let mut todo = vec![(base.clone(), Category::Other)];
        while let Some((path, kind)) = todo.pop() {
            let meta = match fs::symlink_metadata(&path) {
                Ok(m) => m,
                Err(e) if e.kind() == io::ErrorKind::NotFound => continue,
                Err(e) => return Err(e),
            };
            if redirected(&meta) {
                if path == base || path == base.join("Default") {
                    return Err(denied());
                }
                continue;
            }
            report.exists = true;
            if meta.is_file() {
                let n = meta.len();
                report.total = report
                    .total
                    .checked_add(n)
                    .ok_or(io::ErrorKind::InvalidData)?;
                match kind {
                    Category::Cache => report.cache += n,
                    Category::Cookies => report.cookies += n,
                    Category::Extensions => report.extensions += n,
                    Category::Other => {}
                }
            } else if meta.is_dir() {
                if !path.canonicalize()?.starts_with(&base) {
                    return Err(denied());
                }
                for entry in fs::read_dir(&path)? {
                    let child = entry?.path();
                    let bucket = if matches!(kind, Category::Other) {
                        category(child.strip_prefix(&base).map_err(|_| denied())?)
                    } else {
                        kind
                    };
                    todo.push((child, bucket));
                    if todo.len() > 100_000 {
                        return Err(io::ErrorKind::OutOfMemory.into());
                    }
                }
            }
        }
        Ok(report)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn categories_are_exact() {
        for s in CACHE {
            assert!(matches!(category(Path::new(s)), Category::Cache));
        }
        for s in COOKIES {
            assert!(matches!(category(Path::new(s)), Category::Cookies));
        }
        for s in EXTENSIONS {
            assert!(matches!(category(Path::new(s)), Category::Extensions));
        }
        assert!(matches!(
            category(Path::new("Default/Cache2")),
            Category::Other
        ));
    }
}
