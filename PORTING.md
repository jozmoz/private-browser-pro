# Migration evidence for Windows x64

## Phase 1

Branch codex/rust-migration starts with the 22-file hash-checked v3.0.2 snapshot f6d8a95. The original main checkout stays in place. Use the JS defaults to roll back new modules while keeping the cache fix.

Baseline 23/23 Node tests. The new storage tests first passed 1/4. After narrowing cache deletion to Cache, Code Cache and GPUCache, rejecting redirected paths and verifying removals, all 27 passed. MSVC link.exe was missing. The official stable GNU Windows x64 Rust 1.100.1 toolchain compiled and ran a linker probe. No default toolchain switch.

Run node migration/bench.js 1 or 50. Synthetic directory, 43 files per profile, 30 warm trials. JS median and p95 were 22.471 and 32.090 ms for one profile, 1130.004 and 1288.519 ms for 50. The baseline has no Rust speed difference yet. The telemetry scanner did not recognize JS. Its empty pre-port census is unavailable data.

## Phase 2

Use the stable-x86_64-pc-windows-gnu rustup toolchain for this checkout. Run cargo fmt --all -- --check, cargo check --workspace --all-targets --locked, cargo test --workspace --locked, cargo clippy --workspace --all-targets --locked -- -D warnings, cargo build --release --locked, then node migration/fields.js. Node tests require the package devDependencies.

ProfileId, clean_name and clean_group mirror isValidProfileId, cleanName and cleanGroup for UTF-8 strings, including JS UTF-16 output truncation. Inputs with unmatched surrogates stay on JS. No third-party Rust dependencies. Checked 139 values with zero differences. One 139,000-conversion loop took JS 63.231 ms and release Rust 45.904 ms (27.4% shorter, compute only). JS remains the caller for individual field edits. 28 Node and 2 Rust tests passed, fmt/check and strict Clippy clean after correcting the PowerShell argument separator.

## Phase 3

The storage-v1 worker performs one directory traversal. Only the Electron main process can opt in with JOZMOZ_RUST_STORAGE=1. Leave unset for the original implementation. The adapter uses bounded frames and outstanding reads, validates replies, cancels on lock and shutdown and rechecks authorization. A missing executable can fall back to JS. Containment errors stop. Redirected or unreadable roots can yield an explicit error instead of a partial estimate.

All 31 Node tests plus an additional IPC test and 4 Rust tests passed. Native Windows junctions, Unicode files, missing workers, cancellation, wrong senders and vault locking included. Run node migration/bench.js 50 --compare for the 30 paired warm trials below. The dispatch column measures one scheduled immediate, not frame rate.

| Backend | Median ms | p95 ms | Dispatch p95 ms |
|---|---:|---:|---:|
| JS | 1255.300 | 1391.437 | 1391.510 |
| JS thread | 1258.514 | 1406.992 | 0.122 |
| Rust | 606.206 | 665.223 | 0.894 |

One-profile medians were 25.935, 26.137 and 13.702 ms respectively. The separate Node-only resources probe showed 55,296 vs 60,536 KiB summed peaks (+9.5%). In the actual Electron manager with disposable roots, node migration/electron.js exercised 100 renderer calls, 2335.1 vs 1286.1 ms. Main plus helper CPU 2375 vs 1406.9 ms. Sum of process peak working sets 388,780 vs 379,532 KiB. These sums are upper bounds, not simultaneous peaks. The host varies between launches. Keep the pilot opt-in until more packaged and long-running measurements.

## Phase 4

The Rust library serializes normalized Netscape exports and parses string tags. JSON, data normalization, cookie import and live secret handling stay on JS. No cookie values enter the storage helper. 33 Node and 6 Rust tests passed. cargo build --release --example compare --locked and node migration/compare.js compared exact outputs. For 100 exports of 1,000 synthetic records, JS took 61.144 ms vs Rust 31.740 ms. For 10,000 tag parses including output joining, 28.284 vs 22.751 ms. These are isolated compute loops, not IPC timings.

## Phase 5

Recovery runs offline only. The Rust Store accepts host-validated bytes for profiles and proxies. It uses exclusive temp files, sync before rename, backup priority, descending UTF-16 order and a host validation callback. Synthetic failed writes, no valid candidates, corruption, new and old backup priority and reopening in JS are covered. 34 Node and 7 Rust tests passed. Initial 30 save/recover cycles measured JS 459.064 ms, Rust 594.129 ms (+29.4%). This is a workflow comparison with different validation and flush costs, not equivalent durability. Do not switch the production writer. Existing encrypted backups, bundle rollback and single writer remain under Electron.

## Phase 6

Rust policy functions validate loopback address and host, plus decoded bundle dimensions and KDF bounds. Host agreement checked against fixed cases including invalid requests. 36 Node and 9 Rust tests passed. In 50,000 batches including string result construction, local checks took JS 78.907 ms vs Rust 18.991 ms. Bundle parameter checks took 15.774 vs 6.440 ms. The worker has no credential or network operations. The original listener, authorization, KDF, authenticated encryption, OS storage and bundle transaction remain authoritative. No cryptographic speedup is claimed.
