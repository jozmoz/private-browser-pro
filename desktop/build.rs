use std::{env, path::PathBuf, process::Command};
fn main() {
    let icon = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .join("jozmoz.ico");
    // The resource contains no C preprocessor directives. Supply it to windres
    // directly, so installing GNU binutils doesn't require a complete C compiler.
    if env::var_os("JOZMOZ_RC_INPUT").is_some() {
        println!("1 ICON \"{}\"", icon.to_string_lossy().replace('\\', "/"));
        println!(
            r#"1 VERSIONINFO
 FILEVERSION 3,1,0,0
 PRODUCTVERSION 3,1,0,0
 FILEOS 0x40004
 FILETYPE 1
 BEGIN
 BLOCK "StringFileInfo" BEGIN
 BLOCK "040904b0" BEGIN
 VALUE "ProductName", "jozmoz\0"
 VALUE "FileDescription", "jozmoz\0"
 VALUE "ProductVersion", "3.1.0\0"
 VALUE "FileVersion", "3.1.0\0"
 VALUE "OriginalFilename", "jozmoz.exe\0"
 END
 END
 BLOCK "VarFileInfo" BEGIN
 VALUE "Translation", 0x409,1200
 END
 END"#
        );
        return;
    }
    println!("cargo:rerun-if-changed=../jozmoz.ico");
    println!("cargo:rerun-if-changed=build.rs");
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("jozmoz.o");
    let ok = Command::new("windres.exe")
        .env("JOZMOZ_RC_INPUT", "1")
        .arg(format!(
            "--preprocessor={}",
            env::current_exe().unwrap().display()
        ))
        .args(["-J", "rc", "-i", "build.rs", "-O", "coff", "-o"])
        .arg(&out)
        .status()
        .expect("Use MinGW binutils with windres.exe on PATH");
    assert!(ok.success(), "Failed to embed Windows resources");
    println!("cargo:rustc-link-arg={}", out.display());
    if env::var("PROFILE").as_deref() == Ok("release") {
        println!("cargo:rustc-link-arg=-s");
    }
}
