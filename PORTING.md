# Migration evidence for Windows x64

## Phase 1

Branch codex/rust-migration starts with the 22-file hash-checked v3.0.2 snapshot f6d8a95. The original main checkout stays in place. Use the JS defaults to roll back new modules while keeping the cache fix.

Baseline 23/23 Node tests. The new storage tests first passed 1/4. After narrowing cache deletion to Cache, Code Cache and GPUCache, rejecting redirected paths and verifying removals, all 27 passed. MSVC link.exe was missing. The official stable GNU Windows x64 Rust 1.100.1 toolchain compiled and ran a linker probe. No default toolchain switch.

Run node migration/bench.js 1 or 50. Synthetic directory, 43 files per profile, 30 warm trials. JS median and p95 were 22.471 and 32.090 ms for one profile, 1130.004 and 1288.519 ms for 50. The baseline has no Rust speed difference yet. The telemetry scanner did not recognize JS. Its empty pre-port census is unavailable data.

## Phase 2

Use the stable-x86_64-pc-windows-gnu rustup toolchain for this checkout. Run cargo fmt --all -- --check, cargo check --workspace --all-targets --locked, cargo test --workspace --locked, cargo clippy --workspace --all-targets --locked -- -D warnings, cargo build --release --locked, then node migration/fields.js. Node tests require the package devDependencies.

ProfileId, clean_name and clean_group mirror isValidProfileId, cleanName and cleanGroup for UTF-8 strings, including JS UTF-16 output truncation. Inputs with unmatched surrogates stay on JS. No third-party Rust dependencies. Checked 139 values with zero differences. One 139,000-conversion loop took JS 63.231 ms and release Rust 45.904 ms (27.4% shorter, compute only). JS remains the caller for individual field edits. 28 Node and 2 Rust tests passed, fmt/check and strict Clippy clean after correcting the PowerShell argument separator.
