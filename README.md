# jozmoz | Private Browser Pro 3.1.0

[فارسی](README_FA.md) · [Windows x64 release](https://github.com/jozmoz/private-browser-pro/releases/tag/v3.1.0)

Keep work, home and client browsing separate. Each profile has its own browser data, launch pages, download destination and connection settings. Search for a name or group, then choose **Open**. The interface is available in English and Persian.

[Download Setup](https://github.com/jozmoz/private-browser-pro/releases/download/v3.1.0/Private.Browser.Pro.Setup.3.1.0.exe) · [Download Portable](https://github.com/jozmoz/private-browser-pro/releases/download/v3.1.0/Private.Browser.Pro.3.1.0.portable.exe)

Both downloads include ungoogled-chromium for 64-bit Windows. The executables are unsigned. Compare their SHA-256 digests with the release notes.

## What's new

- **Live dashboard** shows each running profile’s CPU and memory use, transfer rates, daily and monthly traffic. The graph samples every two seconds. Process memory can include shared pages.
- **Connection control** routes each profile through a local relay. A dedicated proxy failure stops forwarding through that connection. No direct fallback is attempted. This works at the browser proxy level and is not a system firewall or a guarantee of anonymity.
- **Data caps** limit combined download and upload traffic per profile. Enter MiB for a calendar day or month, and KiB/s for separate speed limits. Zero means unlimited. The relay counts transferred bytes, which may differ from your ISP’s figures. A forced shutdown may conservatively overcount by up to 256 KiB.
- **Sleep** closes a minimized persistent profile after the selected number of minutes without traffic. Reopen it to request tab restoration. Zero disables sleep. Save unsent work before minimizing.
- **Desktop shortcuts and downloads** are available from profile settings. Enter a full local path for downloaded files. A portable shortcut points to the original portable executable, so moving the file requires a new shortcut.
- **Automatic settings backups** retain up to ten encrypted snapshots of profile and proxy settings, protected by the Windows account. They exclude site sessions and downloaded files. Use **Security & backups** to restore a previous snapshot or transfer a password-protected `.jozmoz` bundle.
- **Engine updates** check the [upstream Windows release](https://github.com/ungoogled-software/ungoogled-chromium-windows/releases) when the unlocked app starts and daily while open. Downloads must match the upstream SHA-256. A verified update becomes available to new sessions. Restart the manager to refresh its own engine. You can disable checks in settings.

## Moving from 3.0.3

1. Close running profiles. Export a password-protected settings bundle in the old manager and keep a private backup of your data folder.
2. Close the old manager. Use the same installation type. The installed app uses `%APPDATA%\Private Browser Pro`. Put the portable executable alongside the existing `data` folder.
3. Check your profiles and proxy settings before launching. Avoid running both versions against one folder. To roll back, use your original backup or a password-protected export. The older app cannot decode the new local secret format.

This Windows release uses a Rust application and Rust-rendered UI in an isolated Chromium app window. Chromium renders HTML and CSS. Neither Electron nor custom JavaScript is required at runtime. A detected signed Brave installation remains preferred for profile windows. The bundled engine works on its own. Browser updates do not modify the installed Brave binary.

The legacy injected fingerprint and timezone scripts are excluded. Existing metadata is retained, but profile-specific JavaScript overrides no longer run. Use your actual operating system and timezone for consistent site behavior. Proxy latency depends on the network path. Windows manual proxy settings are supported. Explicit PAC configuration is rejected without a direct fallback. The relay blocks local and private network destinations. Cookie tools only handle user-imported staging files.

## Development

See [Windows build instructions and verification](desktop/README.md). The desktop entry point is [desktop/src/main.rs](desktop/src/main.rs). The original [3.0.3 desktop code](https://github.com/jozmoz/private-browser-pro/tree/d501a0e2fd8c0cfb4cfeed60e80878a7f6f445ed) remains available for rollback and differential testing. The Android companion is separate and unchanged.
