# Migration evidence for Windows x64

## Phase 1

Branch codex/rust-migration starts with the 22-file hash-checked v3.0.2 snapshot f6d8a95. The original main checkout stays in place. Use the JS defaults to roll back new modules while keeping the cache fix.

Baseline 23/23 Node tests. The new storage tests first passed 1/4. After narrowing cache deletion to Cache, Code Cache and GPUCache, rejecting redirected paths and verifying removals, all 27 passed. MSVC link.exe was missing. The official stable GNU Windows x64 Rust 1.100.1 toolchain compiled and ran a linker probe. No default toolchain switch.

Run node migration/bench.js 1 or 50. Synthetic directory, 43 files per profile, 30 warm trials. JS median and p95 were 22.471 and 32.090 ms for one profile, 1130.004 and 1288.519 ms for 50. The baseline has no Rust speed difference yet. The telemetry scanner did not recognize JS. Its empty pre-port census is unavailable data.
