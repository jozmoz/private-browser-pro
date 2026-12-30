use super::*;
fn make_engine(dir: &Path, v: &str) {
    fs::create_dir_all(dir.join("locales")).unwrap();
    for item in [
        "chrome.exe",
        "chrome.dll",
        "resources.pak",
        "icudtl.dat",
        "locales/en-US.pak",
    ] {
        fs::write(dir.join(item), b"test").unwrap();
    }
    fs::write(dir.join("version.txt"), v).unwrap();
}
#[test]
fn chooses_newest_complete_install() {
    let f = tempfile::tempdir().unwrap();
    let root = f.path();
    let bundle = root.join("bundled");
    assert!(newest(root, &bundle).is_none());
    make_engine(&bundle, "159.0.1.2");
    make_engine(&root.join("chromium"), "156.0.3.2");
    assert_eq!(newest(root, &bundle).unwrap().1, bundle.join("chrome.exe"));
    let updates = root.join("chromium-updates");
    make_engine(&updates.join("159.0.1.10"), "159.0.1.10");
    assert_eq!(current(root, &bundle).unwrap().0, [159, 0, 1, 2]);
    integrity::seal(&updates.join("159.0.1.10")).unwrap();
    make_engine(&updates.join("bad"), "161.0.0.1");
    make_engine(&updates.join("161.0.0.1"), "161.0.0.2");
    assert_eq!(newest(root, &bundle).unwrap().0, [159, 0, 1, 10]);
    let extra = updates.join("159.0.1.10/unused.dll");
    fs::write(&extra, b"unsigned").unwrap();
    assert_eq!(current(root, &bundle).unwrap().0, [159, 0, 1, 2]);
    fs::remove_file(extra).unwrap();
    fs::write(updates.join("159.0.1.10/chrome.dll"), b"xxxx").unwrap();
    assert_eq!(current(root, &bundle).unwrap().0, [159, 0, 1, 2]);
    make_engine(&root.join("chromium"), "199.0.0.0");
    assert_eq!(current(root, &bundle).unwrap().0, [159, 0, 1, 2]);
    assert_eq!(newest(root, &bundle).unwrap().0, [199, 0, 0, 0]);
    make_engine(&root.join("chromium"), "158.0.0.0");
    fs::remove_file(updates.join("159.0.1.10/chrome.dll")).unwrap();
    assert_eq!(newest(root, &bundle).unwrap().1, bundle.join("chrome.exe"));
    assert!(!signed_brave(&bundle.join("chrome.exe")));
}
#[test]
fn validates_names_and_arguments() {
    assert!(safe_name("bad --args", "a").is_err());
    assert!(safe_name("../", "a").is_err());
    assert_eq!(
        safe_name("p1", r"../a\b:text *").unwrap(),
        "jozmoz - abtext.lnk"
    );
    assert_eq!(safe_name("p1", "کار").unwrap(), "jozmoz - کار.lnk");
    assert_eq!(safe_name("p1", "//").unwrap(), "jozmoz - p1.lnk");
}
#[test]
fn native_shortcut_roundtrip_in_fixture() {
    let f = tempfile::tempdir().unwrap();
    let exe = env::current_exe().unwrap();
    let link = f.path().join("temporary.lnk");
    let _guard = w::CoInitializeEx(co::COINIT::APARTMENTTHREADED).unwrap();
    make_link(&exe, &link, "example-1").unwrap();
    let shell = w::CoCreateInstance::<w::IShellLink>(
        &co::CLSID::ShellLink,
        None::<&w::IUnknown>,
        co::CLSCTX::INPROC_SERVER,
    )
    .unwrap();
    shell
        .QueryInterface::<w::IPersistFile>()
        .unwrap()
        .Load(&link.to_string_lossy(), co::STGM::READ)
        .unwrap();
    assert_eq!(shell.GetArguments().unwrap(), "--profile example-1");
    assert_eq!(PathBuf::from(shell.GetIconLocation().unwrap().0), exe);
}
