# Windows v3.0.3 · profile bandwidth

The Windows installer and portable builds include a Rust core and a native Rust worker. Both are unsigned. Keep the separate download in a different folder if you want an independent portable data directory.

## Control

Edit a profile, choose **Network**, set download and upload in KiB/s, save and restart the profile. Zero or an empty field means unlimited for that direction. Both zero leave the original network configuration untouched. The value is a speed cap, not a cumulative data quota. 1024 KiB/s is 1 MiB/s. A running profile keeps the previous rates until restarted.

The persisted bandwidth object has two integers, download and upload, between 0 and 1048576. Existing profiles without this object keep unlimited access. Copy, edit and bundle restore preserve the settings. The profile card shows both limits in its details.

The Rust relay accepts only local connections and sends them to a fixed loopback bridge. Each browser process gets its own relay when a cap is set. Connections share one clock per direction, including headers and tunnel overhead. QUIC is disabled on this route. Proxy credentials never enter relay arguments. A failed relay startup prevents the limited launch. Lost connections, scheduling granularity and network latency can reduce measured throughput. The relay bounds simultaneous connections at 128 and times out idle sockets after five minutes.

This covers browser HTTP and HTTPS connections using the configured proxy. It does not shape unrelated programs, WebRTC UDP, DNS, LAN services, or extension traffic outside the proxy stack. A limited profile without a dedicated proxy follows the system proxy decision per destination. The first HTTP or SOCKS5 proxy is used. DIRECT uses a validated DNS result. Unsupported routes fail closed. Run node migration/system-proxy-check.js for an optional external HTTPS check against example.com and whoer.net in temporary sessions. The bridge rejects internal destinations and ports outside its existing allowlist. A dedicated upstream proxy retains its existing remote lookup path.

## Build and verification

Use the Windows x64 Rust toolchain. This machine has the GNU linker toolchain, so the PowerShell commands below select it for this session only. Use an official wasm-bindgen CLI matching Cargo.lock. The CLI must be on PATH or referenced by WASM_BINDGEN.

```powershell
$env:RUSTUP_TOOLCHAIN='stable-x86_64-pc-windows-gnu'
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked
npm.cmd ci
npm.cmd run native
$env:REQUIRE_RUST='1'
cargo fmt --all -- --check
cargo check --workspace --all-targets --locked
cargo test --workspace --locked
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo clippy --target wasm32-unknown-unknown --lib --locked -- -D warnings
node --test
node migration/bandwidth-ui.js
node migration/bandwidth-chromium.js
npm.cmd run dist:rust
```

The release command writes to dist/3.0.3. Run node migration/verify-package.js and migration/smoke.ps1 against those builds. For the separate portable build use electron-builder with the Windows config, --win portable --x64 --config.directories.output=dist/bandwidth --config.compression=store --publish never after building native. Set JOZMOZ_BANDWIDTH_BUILD=1 for migration/verify-package.js and migration/smoke.ps1. The latter starts an isolated manager. The portable bootstrapper itself was not installed or run against live data.

## Current migration boundary

The compiled Rust bindings now handle profile fields, ID and proxy host validation, port and loopback checks, bundle header limits, numeric version selection and session summaries. Storage reporting defaults to the Rust worker on Windows. JOZMOZ_RUST_CORE=0 and JOZMOZ_RUST_STORAGE=0 restore the corresponding JS paths. The new speed control needs the native worker. Existing renderer, Electron IPC, browser launch, vault cryptography, backup writes, upstream adapters and MV3 code remain in JS. Android is unchanged. The earlier PORTING.md describes the previous release.

## Earlier development measurements on synthetic fixtures

- 46 Node tests and 12 Rust tests passed. JS rollback run passed 45 and skipped the Rust comparison.
- Two concurrent connections transferring 64 KiB total took 1036 ms down and 1038 ms up with 64 KiB/s, versus 161 ms and 163 ms on the simultaneous 512 KiB/s profile.
- Electron Chromium transferred 128 KiB at a 128 KiB/s ceiling in 1465 ms down and 1051 ms up in a repeat trial. These include connection latency.
- The real profile editor rejected invalid limits and round-tripped Persian and Latin input. Tests included synthetic HTTP CONNECT credentials, DNS rejection, missing worker, clone and encrypted bundle round-trip. No external browser or live profile was used.
- The archive and embedded native and WebAssembly resources matched the tested files. The first hidden manager smoke check did not match the worker path. After testing again and allowing time for process metadata, the packaged manager launched the worker against the intended temporary directory and shut down cleanly.
