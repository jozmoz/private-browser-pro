fn main() {
    // Rust's minimal GNU toolchain may ship an old user32 import library
    // without the DPI-hosting symbols required by the shell-link API.
    println!("cargo:rerun-if-env-changed=LIBRARY_PATH");
    if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("gnu")
        && let Some(paths) = std::env::var_os("LIBRARY_PATH")
    {
        for path in std::env::split_paths(&paths) {
            if path.is_absolute() && path.join("libuser32.a").is_file() {
                // Do not shadow the self-contained Rust CRT with UCRT objects.
                let out = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
                std::fs::copy(path.join("libuser32.a"), out.join("libuser32.a")).unwrap();
                println!("cargo:rustc-link-search=native={}", out.display());
                break;
            }
        }
    }
}
