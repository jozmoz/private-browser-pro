# 🛡️ jozmoz — Private Browser Pro

> **Advanced Anti-Detect Browser Manager & Zero-Data Isolation Engine**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Source version 3.0.3](https://img.shields.io/badge/Source-v3.0.3-green.svg)](package.json)
[![Electron](https://img.shields.io/badge/Electron-v45-blueviolet.svg)](https://www.electronjs.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64%20%2B%20Android-informational.svg)]()
[![Status](https://img.shields.io/badge/Status-Production%20Ready-success.svg)]()
[![Telegram: @jozm0z](https://img.shields.io/badge/Telegram-@jozm0z-2CA5E0?logo=telegram&logoColor=white)](https://t.me/jozm0z)

> 🌐 **Language:** **English** | [🇮🇷 **مشاهده مستندات به زبان فارسی (Persian README)**](README_FA.md)

**Private Browser Pro** is a lightweight, ultra-secure desktop application designed to manage isolated browser profiles with dedicated digital identities (anti-detect fingerprinting), zero-data ephemeral browsing sessions, and built-in proxy tunneling with DNS leak prevention.

---

## 📥 Download v3.0.3 (Windows 64-bit) — 🛡️ Profile speed limits and system proxy fix

| Package | Type | Direct Download Link |
| :--- | :--- | :--- |
| 💿 **Windows Installer (Setup)** | NSIS Setup | [**Download Setup (v3.0.3)**](https://github.com/jozmoz/private-browser-pro/releases/download/v3.0.3/Private.Browser.Pro.Setup.3.0.3.exe) |
| 🚀 **Standalone Portable** | Portable .exe | [**Download Portable (v3.0.3)**](https://github.com/jozmoz/private-browser-pro/releases/download/v3.0.3/Private.Browser.Pro.3.0.3.portable.exe) |
| 📦 **GitHub Releases** | All Assets & Notes | [**View Release v3.0.3**](https://github.com/jozmoz/private-browser-pro/releases/tag/v3.0.3) |

> Looking for previous builds? [v3.0.2](https://github.com/jozmoz/private-browser-pro/releases/tag/v3.0.2), [v2.3.3](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.3), [v2.3.2](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.2), [v2.3.1](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.1), [v2.3.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.0), [v2.2.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.2.0), [v2.1.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.1.0), [v2.0.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.0.0) and [v1.0.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v1.0.0) are also available.

### What's new in v3.0.3

Both updated Windows downloads include [ungoogled-chromium 159.0.8154.58](https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/tag/159.0.8154.58-1.1). You can open profiles without installing a browser or downloading an engine on first launch. An installed Brave remains preferred. Otherwise jozmoz uses the newer of the bundled engine and an existing Chromium download.

- Set separate download and upload limits under **Edit profile → Network**. Use 0 or leave the field blank for unlimited speed. Restart the profile to apply changes.
- Limited profiles now respect system proxy settings, fixing HTTP 502 errors. Dedicated profile proxies keep priority.
- Rust now powers bandwidth shaping, storage reports and selected validation checks by default. Electron still provides the interface.

Both Windows packages are unsigned. See [build requirements and scope](BANDWIDTH.md).

### ✨ What's New in v3.0.1
- **Vault Master Password (`scrypt`) & Encrypted Bundles:** Protect all profiles and secrets with a Vault Master Password (`crypto.scrypt` + `crypto.timingSafeEqual`) and export/import portable `.jozmoz` bundles encrypted with `PBKDF2` + `AES-256-GCM`.
- **Cloudflare Turnstile & Captcha Compatibility:** Native challenge frame pass-through and synchronized client hints for reliable Turnstile, hCaptcha, and reCAPTCHA verification.
- **Proxy Manager Pro:** Custom proxy naming, multi-format bulk import & validation, latency/ISP checks, and credential-free local loopback tunnel bridge with SSRF protection.
- **Groups, Tags, Pinned Profiles & Bulk Actions:** Organize profiles into groups, pin favorites, import/export cookies (JSON & Netscape), and run safe cache clean or full per-profile data clear.
- **Optional Localhost Automation API:** Disabled by default; binds strictly to `127.0.0.1:39145` under `/api/v1/profiles` with Bearer token authentication.
- **Android Companion Hardening:** Keystore `AES-256-GCM` proxy credential protection, strict URL sanitization, and matching `jozmoz` stealth presets.

### 🔐 Privacy by design
- **No live data is ever packaged:** the installer/portable build ships only a neutral seed template (`data/profiles.seed.json`); your real profiles and proxy credentials are never embedded in the executable.
- **Runtime data isolation:** profiles, vault state, audit logs, and sessions are stored locally and excluded from packaging.
- **Repository protection:** `data/profiles.json`, `data/proxies.json`, `data/vault.json`, `data/audit.json`, `data/api-config.json`, backups, and `*.jozmoz` bundles are gitignored so they can never be committed by accident.

---

## 🌟 Key Features

### 1. 🛡️ Advanced Fingerprint & Hardware Spoofing
- **WebGL & GPU Emulation:** Real-world hardware profiles for NVIDIA (RTX 4090, 4080, 4070, 3080), AMD Radeon (RX 7900 XTX, 6700 XT), Intel Arc, and Apple Silicon.
- **Canvas & AudioContext Noise:** Injects imperceptible, deterministic noise to prevent cross-site canvas and audio fingerprint hash tracking.
- **Dynamic Client Hints:** Automatically synchronizes `navigator.userAgentData.brands` and `uaFullVersion` with the User-Agent to avoid bot-flagging mismatches.
- **Webdriver Masking:** Emulates standard browser behavior with `navigator.webdriver = undefined` and native code introspection.
- **Cloudflare & Captcha Safe:** Specifically tuned to pass Cloudflare Turnstile, hCaptcha, and reCAPTCHA tests without triggering automated browser blocks.

### 2. 🔒 Storage Isolation & Ephemeral Modes
- **💾 Persistent Mode:** Stores history, logins, and cookies in an isolated directory (`data/profiles_storage/<id>`).
- **⚡ Ephemeral Mode (Zero-Data):** Launches temporary sessions that are securely destroyed upon closing the browser window, leaving zero traces on disk.
- **🧹 Single-Click Wipe:** Easily wipe cache, sessions, or all profiles on demand.

### 3. 🌐 Proxy Tunnel Bridge & Anti-DNS Leak
- **Transparent Local Proxy Bridge:** Native RFC 1928/1929 SOCKS5 and HTTP proxy bridge with authentication support.
- **Remote DNS Resolution:** Forces DNS queries to resolve through the proxy server, preventing DNS leaks.
- **WebRTC Protection:** Disables non-proxied UDP to ensure real IP addresses are never leaked via WebRTC.

### 4. ⚡ Clean End-User jozmoz Engine
- **Normal User Build:** Powered by a clean, end-user desktop browser engine under `jozmoz` branding.
- **No Test Banners:** Free from automation watermarks, `kBadFlags` command-line warnings, or telemetry prompts.
- **Modern Start Page:** Custom dark-mode dashboard with quick shortcuts (Google, YouTube, GitHub, Telegram, ChatGPT) and real-time hardware specs.

### 5. 🌍 Bilingual Interface (English & Persian)
- Default English interface with seamless one-click toggle to Persian (RTL).
- Full internationalization across all views, modal forms, status badges, and notifications.

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 22.12.0 or newer
- Windows 10 / 11 (64-bit)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/jozmoz/private-browser-pro.git
   cd private-browser-pro
   ```

2. **Install dependencies:**
   ```bash
   npm ci
   rustup target add wasm32-unknown-unknown
   cargo install wasm-bindgen-cli --version 0.2.130 --locked
   npm run native
   ```

3. **Start the application:**
   ```bash
   npm start
   ```

For local development, use the in-app engine download if needed. For Windows x64 packages, run `npm run dist:rust`. The build uses Windows curl.exe and tar.exe to fetch and extract a SHA-256 verified engine. To build without fetching the engine, cache the pinned ZIP in `target/` first. The signed-in user’s browser folders are never used as build inputs.

---

## 📂 Project Structure

```
private-browser-pro/
├── data/
│   ├── profiles.json          # Profile configurations & metadata
│   └── chromium/              # Optional engine downloaded within the app
├── index.html                 # Main Electron renderer UI
├── main.js                    # Electron main process, proxy bridge & browser launcher
├── preload.js                 # Secure context bridge IPC
├── renderer.js                # Frontend controller, i18n engine & profile management
├── styles.css                 # Dark-mode styling, responsive grid & animations
├── package.json               # Project manifest & scripts
├── README.md                  # English documentation
└── README_FA.md               # Persian documentation
```

---

## 💬 Contact Admin & Support

For questions, support, or direct inquiries with the administrator:
- 📱 **Telegram:** [@jozm0z](https://t.me/jozm0z)
- 🌐 **Telegram Link:** [https://t.me/jozm0z](https://t.me/jozm0z)

---

## ☕ Donation / Support

If you find this project helpful and would like to support its development, you can make a donation via cryptocurrency:

- **Currency:** USDT
- **Network:** BNB Smart Chain (BEP-20)
- **Deposit Address:**
  ```text
  0x37489CD5817dBC8d4D15B4C6609A577b3481995f
  ```

Thank you for your support! ❤️

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
