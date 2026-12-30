# jozmoz Desktop 3.1.0 for Windows x64

The shipped application entry point is `src/main.rs`. The Rust manager generates escaped markup with Maud, opens it in a dedicated Chromium app window and serves it over a private per-run loopback URL. Inline scripts and remote UI resources are blocked. The dashboard uses same-origin timed frames. The manager never loads the previous Node/Electron app. The previous code, test suite and separate Android project remain in the repository.

## Build from the repository root

Use PowerShell 7, stable Rust for x86_64-pc-windows-gnu, MinGW-w64 GNU binutils (including windres, strip, as and dlltool), Windows import libraries and NSIS 3. Set PATH to include the binutils bin directory and LIBRARY_PATH to the MinGW-w64 Windows import libraries. A local MSYS2 UCRT64 toolchain under target/ucrt64 is also detected. Use a current Windows system curl and tar. Node.js is only needed for legacy differential tests.

```powershell
$env:RUSTUP_TOOLCHAIN = 'stable-x86_64-pc-windows-gnu'
.\desktop\package\compile.ps1
.\desktop\package\build.ps1
```

The compilation script remaps local paths and strips linker symbols into `target/ship/jozmoz.exe`. The packaging script obtains the pinned Chromium Windows x64 archive, validates its digest, and packs the engine, license notices, icon and Rust application. No data directory from a user's browser is packaged. It checks the SHA-256 digest of every expected file in the NSIS streams. Artifacts are written to `dist/3.1.0`. Rebuilding does not publish a release.

## Checks

Run from the same shell after the build. The additional ignored tests require the cached upstream archive and access to the public upstream GitHub repository. The manager test creates isolated data and captures local screenshots under `target/ui-test`. The portable test uses a temporary copy of the package. Neither test installs software into the real user's account.

```powershell
cargo fmt --all -- --check
cargo check --locked --workspace --release --all-targets
cargo clippy --locked --workspace --release --all-targets -- -D warnings
cargo test --locked --workspace --release -- --include-ignored
.\desktop\package\test-manager.ps1 -InstalledLayout -SleepCheck
.\desktop\package\smoke-portable.ps1
```

## Modules and behavior

- `engine` selects the installed signed browser for profiles or a Chromium fallback. The manager uses only the bundled engine or an integrity-checked update. Downloaded engine releases are staged side by side. Automatic updates cover Chromium only. The main application and installed third-party browser are updated separately.
- `network` gives each profile a separate loopback relay for traffic limits, HTTP/HTTPS/SOCKS5 credentials and daily/monthly accounting. Explicit Windows PAC configurations are unsupported. This is an application proxy, not a machine-wide VPN. Profile sites must have public destinations and permitted ports.
- `store` handles DPAPI protection, vault and bundle compatibility, encrypted local backups and staged cookie files. Automatic snapshots do not include the browser storage tree. Do not run the old and new managers concurrently on a shared folder.
- The optional Bearer API defaults to disabled. It binds only to 127.0.0.1, port 39145 by default. GET /api/v1/profiles and /api/v1/status are read-only. POST /api/v1/profiles/{id}/launch and /stop manage running profiles. Missing credentials return 401 and locked access with a valid token returns 423.
- The 3.0.3 JavaScript fingerprint overrides, including Date and Intl timezone emulation, are not part of this Windows build. Imported settings are kept in storage. The profile manager uses real browser processes rather than emulating additional hardware. The browser controls session recovery and can decline to restore unsaved page state.
