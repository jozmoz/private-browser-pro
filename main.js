let electronApi = {};
try {
  const loaded = require('electron');
  if (loaded && typeof loaded === 'object') electronApi = loaded;
} catch { }
const { app, BrowserWindow, ipcMain, shell, safeStorage, session, dialog } = electronApi;
const { spawn, execFile, spawnSync } = require('child_process');
const crypto = require('crypto');
const dns = require('dns');
const fs = require('fs');
const http = require('http');
const https = require('https');
const net = require('net');
const os = require('os');
const path = require('path');
const tls = require('tls');

const {core: rust, text: rustText} = require('./rust-core');
const {cleanBandwidth,startRelay} = require('./bandwidth');
const APP_NAME = 'jozmoz';

if (app && typeof app.setAppUserModelId === 'function' && process.platform === 'win32') {
  try { app.setAppUserModelId('com.jozmoz.privatebrowser'); } catch { }
}

function resolveDataDir() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'data');
  }
  const isPackaged = (app && app.isPackaged) || __dirname.includes('.asar');
  if (isPackaged) {
    try {
      if (app && typeof app.getPath === 'function') {
        return app.getPath('userData');
      }
    } catch (_) { }
    return path.join(os.homedir(), 'AppData', 'Roaming', 'Private Browser Pro');
  }
  return path.join(__dirname, 'data');
}

let DATA_DIR = resolveDataDir();
let PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
let PROXIES_FILE = path.join(DATA_DIR, 'proxies.json');
let VAULT_FILE = path.join(DATA_DIR, 'vault.json');
let AUDIT_FILE = path.join(DATA_DIR, 'audit.json');
let API_CONFIG_FILE = path.join(DATA_DIR, 'api-config.json');
let SESSIONS_DIR = path.join(DATA_DIR, '.sessions');
let LEGACY_PROFILES_DIR = path.join(DATA_DIR, 'profiles');
let PROFILES_STORAGE_DIR = path.join(DATA_DIR, 'profiles_storage');
let CHROMIUM_DIR = path.join(DATA_DIR, 'chromium');
let CHROMIUM_EXE = path.join(CHROMIUM_DIR, 'chrome.exe');
let CHROMIUM_VERSION_FILE = path.join(CHROMIUM_DIR, 'version.txt');
let STEALTH_CACHE_DIR = path.join(DATA_DIR, '.stealth-cache');

function refreshPaths() {
  DATA_DIR = resolveDataDir();
  PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
  PROXIES_FILE = path.join(DATA_DIR, 'proxies.json');
  VAULT_FILE = path.join(DATA_DIR, 'vault.json');
  AUDIT_FILE = path.join(DATA_DIR, 'audit.json');
  API_CONFIG_FILE = path.join(DATA_DIR, 'api-config.json');
  SESSIONS_DIR = path.join(DATA_DIR, '.sessions');
  LEGACY_PROFILES_DIR = path.join(DATA_DIR, 'profiles');
  PROFILES_STORAGE_DIR = path.join(DATA_DIR, 'profiles_storage');
  CHROMIUM_DIR = path.join(DATA_DIR, 'chromium');
  CHROMIUM_EXE = path.join(CHROMIUM_DIR, 'chrome.exe');
  CHROMIUM_VERSION_FILE = path.join(CHROMIUM_DIR, 'version.txt');
  STEALTH_CACHE_DIR = path.join(DATA_DIR, '.stealth-cache');
}

function ensureDataDir() {
  refreshPaths();
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(SESSIONS_DIR)) fs.mkdirSync(SESSIONS_DIR, { recursive: true });
  if (!fs.existsSync(PROFILES_STORAGE_DIR)) fs.mkdirSync(PROFILES_STORAGE_DIR, { recursive: true });
  if (!fs.existsSync(STEALTH_CACHE_DIR)) fs.mkdirSync(STEALTH_CACHE_DIR, { recursive: true });
}

/* Privacy hardening: the shipped binary only ever carries the demo template
 * (data/profiles.seed.json). Real user profiles live exclusively in DATA_DIR
 * (userData / portable dir) and are never read from or written into the package. */
function findSeedProfilesFile() {
  const candidates = [
    path.join(__dirname, 'data', 'profiles.seed.json'),
    process.resourcesPath ? path.join(process.resourcesPath, 'data', 'profiles.seed.json') : null,
    process.resourcesPath ? path.join(process.resourcesPath, 'app.asar', 'data', 'profiles.seed.json') : null
  ];
  for (const c of candidates) {
    try { if (c && fs.existsSync(c)) return c; } catch { }
  }
  return null;
}

function ensureSeedProfiles() {
  try {
    if (fs.existsSync(PROFILES_FILE)) return;
    const seedFile = findSeedProfilesFile();
    if (!seedFile) return;
    const parsed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    if (!Array.isArray(parsed) || parsed.length === 0) return;
    ensureDataDir();
    writeJsonAtomic(PROFILES_FILE, parsed);
  } catch (err) {
    try { console.error('[data] failed to seed default profile:', err && err.message); } catch { }
  }
}

const UGC_RELEASE_API = 'https://api.github.com/repos/ungoogled-software/ungoogled-chromium-windows/releases/latest';
const DEFAULT_CHROME_FULL_VERSION = '136.0.7103.93';
const DEFAULT_CHROME_MAJOR = '136';
const JOZMOZ_APP_USER_MODEL_ID = 'com.jozmoz.privatebrowser.engine';
const CLOUD_VPN_ISP_RE = /\b(amazon|aws|ec2|digitalocean|linode|akamai|vultr|hetzner|ovh|google cloud|gcp|microsoft|azure|oracle|contabo|scaleway|upcloud|m247|datacamp|cdn77|cogent|leaseweb|choopa|constant|cloudflare|quadranet|ionos|kamatera|frantech|buyvm|tzulo|g-core|selectel|aeza|hostinger)\b/i;

const _binaryVersionCache = new Map();

function resolveJozmozIconPath() {
  const isAsar = __dirname.includes('.asar');
  const resCandidates = process.resourcesPath ? [
    path.join(process.resourcesPath, 'jozmoz.ico'),
    path.join(process.resourcesPath, 'assets', 'icon.ico'),
    path.join(process.resourcesPath, 'build', 'icon.ico')
  ] : [];
  const localCandidates = [
    path.join(__dirname, 'jozmoz.ico'),
    path.join(__dirname, 'assets', 'icon.ico'),
    path.join(__dirname, 'build', 'icon.ico')
  ];
  const candidates = isAsar ? [...resCandidates, ...localCandidates] : [...localCandidates, ...resCandidates];
  for (const c of candidates) {
    try {
      if (c && fs.existsSync(c)) return c;
    } catch { }
  }
  return null;
}

function isBraveBinaryPath(exePath) {
  if (!exePath || typeof exePath !== 'string') return false;
  const base = path.basename(exePath).toLowerCase();
  return base === 'brave.exe' || exePath.toLowerCase().includes('bravesoftware');
}

function getBraveBinaryCandidates() {
  if (process.platform !== 'win32') return [];
  const candidates = [];
  const pf = process.env.ProgramFiles || process.env.PROGRAMFILES || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
  const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const roots = [pf, pf86, localApp].filter(Boolean);
  for (const root of roots) {
    candidates.push(path.join(root, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'));
  }
  return candidates;
}

function applyIconToChromiumExe(exePath) {
  if (process.platform !== 'win32' || !exePath || !fs.existsSync(exePath)) return false;
  // NEVER patch or modify brave.exe in place (invalidates Brave's code signature).
  if (isBraveBinaryPath(exePath)) return false;
  try {
    if (path.resolve(exePath).toLowerCase() !== path.resolve(CHROMIUM_EXE).toLowerCase()) return false;
  } catch {
    return false;
  }
  const iconPath = resolveJozmozIconPath();
  if (!iconPath) return false;
  const stampFile = path.join(path.dirname(exePath), '.jozmoz-icon-stamped');
  try {
    const exeStat = fs.statSync(exePath);
    const icoStat = fs.statSync(iconPath);
    const stampKey = `${exeStat.size}:${icoStat.mtimeMs}:${icoStat.size}`;
    if (fs.existsSync(stampFile)) {
      const existing = fs.readFileSync(stampFile, 'utf8').trim();
      if (existing === stampKey) return true;
    }
    const rceditCandidates = [
      path.join(__dirname, 'node_modules', 'electron-winstaller', 'vendor', 'rcedit.exe'),
      path.join(__dirname, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe'),
      process.resourcesPath ? path.join(process.resourcesPath, 'rcedit.exe') : null
    ];
    const rceditExe = rceditCandidates.find((p) => {
      try { return !!(p && fs.existsSync(p)); } catch { return false; }
    });
    if (!rceditExe) return false;
    const res = spawnSync(rceditExe, [exePath, '--set-icon', iconPath], {
      windowsHide: true,
      timeout: 15000
    });
    if (res && res.status === 0) {
      const updatedStat = fs.statSync(exePath);
      fs.writeFileSync(stampFile, `${updatedStat.size}:${icoStat.mtimeMs}:${icoStat.size}`, 'utf8');
      return true;
    }
  } catch { }
  return false;
}

function ensureJozmozTaskbarShortcut(exePath, iconPath) {
  if (process.platform !== 'win32' || !shell || typeof shell.writeShortcutLink !== 'function') return;
  if (!exePath || !fs.existsSync(exePath)) return;
  try {
    const appData = (app && typeof app.getPath === 'function')
      ? app.getPath('appData')
      : (process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'));
    const programsDir = path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    fs.mkdirSync(programsDir, { recursive: true });
    const lnkPath = path.join(programsDir, 'jozmoz.lnk');
    const op = fs.existsSync(lnkPath) ? 'update' : 'create';
    shell.writeShortcutLink(lnkPath, op, {
      target: exePath,
      icon: iconPath || exePath,
      iconIndex: 0,
      appUserModelId: JOZMOZ_APP_USER_MODEL_ID,
      description: 'jozmoz Private Browser Engine'
    });
  } catch { }
}

function applyWindowIconForPid(pid, iconPath) {
  if (process.platform !== 'win32' || !pid || !iconPath || !fs.existsSync(iconPath)) return;
  try {
    const psScript = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class JozmozWinIcon {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr LoadImage(IntPtr hInst, string lpszName, uint uType, int cx, int cy, uint fuLoad);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
}
"@
$targetPid = [uint32]$env:JOZMOZ_PID
$ico = $env:JOZMOZ_ICO
$hSmall = [JozmozWinIcon]::LoadImage([IntPtr]::Zero, $ico, 1, 16, 16, 0x0010)
$hBig = [JozmozWinIcon]::LoadImage([IntPtr]::Zero, $ico, 1, 32, 32, 0x0010)
$cb = [JozmozWinIcon+EnumWindowsProc]{
  param($hWnd, $lParam)
  [uint32]$wpid = 0
  [void][JozmozWinIcon]::GetWindowThreadProcessId($hWnd, [ref]$wpid)
  if ($wpid -eq $targetPid -and [JozmozWinIcon]::IsWindowVisible($hWnd)) {
    if ($hSmall -ne [IntPtr]::Zero) { [void][JozmozWinIcon]::SendMessage($hWnd, 0x0080, [IntPtr]0, $hSmall) }
    if ($hBig -ne [IntPtr]::Zero) { [void][JozmozWinIcon]::SendMessage($hWnd, 0x0080, [IntPtr]1, $hBig) }
  }
  return $true
}
[void][JozmozWinIcon]::EnumWindows($cb, [IntPtr]::Zero)
`;
    const runApply = () => {
      try {
        const childPs = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
          stdio: 'ignore',
          windowsHide: true,
          env: Object.assign({}, process.env, {
            JOZMOZ_PID: String(pid),
            JOZMOZ_ICO: iconPath
          })
        });
        childPs.on('error', () => { });
      } catch { }
    };
    const t1 = setTimeout(runApply, 1000);
    if (typeof t1.unref === 'function') t1.unref();
    const t2 = setTimeout(runApply, 2500);
    if (typeof t2.unref === 'function') t2.unref();
  } catch { }
}

function compareDottedVersionsDesc(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (db !== da) return db - da;
  }
  return 0;
}

function detectVersionFromDirectory(binPath) {
  try {
    const dir = path.dirname(binPath);
    if (!fs.existsSync(dir)) return null;
    const entries = fs.readdirSync(dir);
    if (rust) return rust.newest(entries.join('\0')) || null;
    const vers = entries.filter((name) => /^\d+\.\d+\.\d+\.\d+$/.test(name));
    if (vers.length > 0) {
      vers.sort(compareDottedVersionsDesc);
      return vers[0];
    }
  } catch { }
  return null;
}

function detectBinaryVersion(binPath, kind) {
  if (!binPath) return DEFAULT_CHROME_FULL_VERSION;
  const cached = _binaryVersionCache.get(binPath);
  if (cached) return cached;

  let version = detectVersionFromDirectory(binPath);

  if (!version && kind === 'chromium') {
    try {
      const versionFile = path.join(path.dirname(binPath), 'version.txt');
      if (!isBraveBinaryPath(binPath) && fs.existsSync(versionFile)) {
        const raw = fs.readFileSync(versionFile, 'utf8').trim();
        const m = raw.match(/\d+\.\d+\.\d+\.\d+/);
        if (m) version = m[0];
      }
    } catch { }
  }

  if (!version && process.platform === 'win32') {
    try {
      const escaped = binPath.replace(/'/g, "''");
      const res = spawnSync('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        `(Get-Item -LiteralPath '${escaped}').VersionInfo.ProductVersion`
      ], { encoding: 'utf8', timeout: 2500, windowsHide: true });
      if (res && res.status === 0 && res.stdout) {
        const m = res.stdout.trim().match(/\d+\.\d+\.\d+\.\d+/);
        if (m) version = m[0];
      }
    } catch { }
  }

  const finalVersion = version || DEFAULT_CHROME_FULL_VERSION;
  _binaryVersionCache.set(binPath, finalVersion);
  return finalVersion;
}

function detectBrowserBinaryInfo(binPath) {
  if (!binPath || !fs.existsSync(binPath)) return null;
  const isBrave = isBraveBinaryPath(binPath);
  const rawVersion = detectBinaryVersion(binPath, 'chromium');
  const majorMatch = rawVersion.match(/^(\d+)/);
  const majorVersion = majorMatch ? majorMatch[1] : DEFAULT_CHROME_MAJOR;
  const fullVersion = (isBrave && /^\d+\.[1-9]\d*\./.test(rawVersion))
    ? `${majorVersion}.0.0.0`
    : rawVersion;

  return {
    path: binPath,
    kind: 'chromium',
    name: 'jozmoz',
    fullVersion,
    majorVersion,
    isBrave,
    isDownloadedChromium: binPath === CHROMIUM_EXE
  };
}

function discoverBrowsers() {
  const results = [];
  const seen = new Set();
  const addCandidate = (candidatePath) => {
    try {
      if (!candidatePath || !fs.existsSync(candidatePath)) return;
      const resolved = path.resolve(candidatePath);
      const key = resolved.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const info = detectBrowserBinaryInfo(resolved);
      if (info) results.push(info);
    } catch { }
  };

  for (const bravePath of getBraveBinaryCandidates()) {
    addCandidate(bravePath);
  }
  if (process.resourcesPath) {
    addCandidate(path.join(process.resourcesPath, 'chromium', 'chrome.exe'));
  }
  addCandidate(CHROMIUM_EXE);
  // Preserve Brave preference and avoid downgrading an existing Chromium profile.
  return results.sort((a,b) => {
    if (a.isBrave || b.isBrave) return Number(b.isBrave) - Number(a.isBrave);
    return compareDottedVersionsDesc(a.fullVersion, b.fullVersion);
  });
}

function getActiveEngineVersion() {
  const browsers = discoverBrowsers();
  const preferred = browsers[0];
  if (preferred) {
    return {
      major: preferred.majorVersion,
      full: preferred.fullVersion,
      kind: 'chromium',
      name: 'jozmoz',
      path: preferred.path,
      isBrave: !!preferred.isBrave
    };
  }
  return {
    major: DEFAULT_CHROME_MAJOR,
    full: DEFAULT_CHROME_FULL_VERSION,
    kind: 'chromium',
    name: 'jozmoz',
    path: null,
    isBrave: false
  };
}

function buildChromeBrands(majorStr, fullStr) {
  const major = String(majorStr || DEFAULT_CHROME_MAJOR).replace(/[^\d]/g, '') || DEFAULT_CHROME_MAJOR;
  const full = /^\d+\.\d+\.\d+\.\d+$/.test(String(fullStr || '')) ? String(fullStr) : `${major}.0.0.0`;
  const mNum = parseInt(major, 10) || 136;
  const greaseChars = [' ', '(', ':', '-', '.', '/', ')', ';', '=', '?', '_'];
  const greaseVers = ['8', '99', '24'];
  const greaseBrand = `Not${greaseChars[mNum % greaseChars.length]}A${greaseChars[(mNum + 1) % greaseChars.length]}Brand`;
  const greaseMajor = greaseVers[mNum % greaseVers.length];
  const brands = [
    { brand: greaseBrand, version: greaseMajor },
    { brand: 'Chromium', version: major },
    { brand: 'Google Chrome', version: major }
  ];
  const fullVersionList = [
    { brand: greaseBrand, version: `${greaseMajor}.0.0.0` },
    { brand: 'Chromium', version: full },
    { brand: 'Google Chrome', version: full }
  ];
  const brandsHeader = brands.map((b) => `"${b.brand}";v="${b.version}"`).join(', ');
  const fullVersionListHeader = fullVersionList.map((b) => `"${b.brand}";v="${b.version}"`).join(', ');
  return { brands, fullVersionList, brandsHeader, fullVersionListHeader };
}

function isLikelyLinuxExitIsp(isp) {
  return CLOUD_VPN_ISP_RE.test(String(isp || ''));
}

function adaptGpuForOs(gpuObj, osName) {
  const rawName = String((gpuObj && (gpuObj.webglGpuName || gpuObj.name)) || 'NVIDIA GeForce RTX 4070');
  const rawVendor = String((gpuObj && (gpuObj.webglVendor || gpuObj.vendor)) || 'Google Inc. (NVIDIA)');
  const rawRenderer = String((gpuObj && (gpuObj.webglRenderer || gpuObj.renderer)) || 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)');

  if (osName === 'mac') {
    if (rawVendor.includes('Apple')) {
      return { webglVendor: rawVendor, webglRenderer: rawRenderer, webglGpuName: rawName };
    }
    return {
      webglVendor: 'Apple Inc.',
      webglRenderer: 'ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)',
      webglGpuName: 'Apple M3 Pro'
    };
  }

  if (osName === 'linux') {
    let baseName = rawName;
    let baseVendor = rawVendor;
    if (baseVendor.includes('Apple') || baseName.toLowerCase().includes('apple')) {
      baseName = 'NVIDIA GeForce RTX 3060';
      baseVendor = 'Google Inc. (NVIDIA)';
    }
    if (!/Direct3D11|D3D11/i.test(rawRenderer) && /OpenGL/i.test(rawRenderer) && !rawVendor.includes('Apple')) {
      return { webglVendor: baseVendor, webglRenderer: rawRenderer, webglGpuName: baseName };
    }
    const lowerAll = `${baseVendor} ${baseName} ${rawRenderer}`.toLowerCase();
    if (lowerAll.includes('intel')) {
      return {
        webglVendor: 'Google Inc. (Intel)',
        webglRenderer: `ANGLE (Intel, Mesa ${baseName} (ADL GT2), OpenGL 4.6)`,
        webglGpuName: baseName
      };
    }
    if (lowerAll.includes('amd') || lowerAll.includes('radeon')) {
      return {
        webglVendor: 'Google Inc. (AMD)',
        webglRenderer: `ANGLE (AMD, ${baseName} (radeonsi, navi32, LLVM 17.0.6, DRM 3.57, 6.8.0-45-generic), OpenGL 4.6)`,
        webglGpuName: baseName
      };
    }
    return {
      webglVendor: 'Google Inc. (NVIDIA)',
      webglRenderer: `ANGLE (NVIDIA, ${baseName}/PCIe/SSE2, OpenGL 4.6.0 NVIDIA 550.90.07)`,
      webglGpuName: baseName
    };
  }

  // Windows (10 / 11): ensure no Apple/Linux OpenGL string leaks
  if (rawVendor.includes('Apple') || /OpenGL\s+4\.|Mesa|radeonsi|PCIe\/SSE2/i.test(rawRenderer)) {
    const matched = GPU_PRESETS.find((g) => g.vendor !== 'Apple Inc.' && (g.name === rawName || rawName.toLowerCase().includes(g.id.replace('-', ' ')))) ||
      GPU_PRESETS.find((g) => g.id === 'nvidia-rtx4070') ||
      GPU_PRESETS[0];
    return {
      webglVendor: matched.vendor,
      webglRenderer: matched.renderer,
      webglGpuName: matched.name
    };
  }
  return { webglVendor: rawVendor, webglRenderer: rawRenderer, webglGpuName: rawName };
}

function buildHarmonizedUserAgent(osName, engineInfo) {
  const info = engineInfo || getActiveEngineVersion();
  const major = info.major || DEFAULT_CHROME_MAJOR;
  const suffix = info.kind === 'edge' ? ` Edg/${major}.0.0.0` : '';
  if (osName === 'mac') {
    return `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36${suffix}`;
  }
  if (osName === 'linux') {
    return `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36${suffix}`;
  }
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36${suffix}`;
}

/* ==================== Anti-Detect Presets & Fingerprint Engine ==================== */

const GPU_PRESETS = [
  // NVIDIA GeForce
  {
    id: 'nvidia-rtx4090',
    name: 'NVIDIA GeForce RTX 4090',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx4080',
    name: 'NVIDIA GeForce RTX 4080',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx4070',
    name: 'NVIDIA GeForce RTX 4070',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx4060ti',
    name: 'NVIDIA GeForce RTX 4060 Ti',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx3080',
    name: 'NVIDIA GeForce RTX 3080',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx3070',
    name: 'NVIDIA GeForce RTX 3070',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx3060',
    name: 'NVIDIA GeForce RTX 3060',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-rtx3050-lap',
    name: 'NVIDIA GeForce RTX 3050 Laptop GPU',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'nvidia-gtx1660s',
    name: 'NVIDIA GeForce GTX 1660 SUPER',
    vendor: 'Google Inc. (NVIDIA)',
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  // AMD Radeon
  {
    id: 'amd-rx7900xtx',
    name: 'AMD Radeon RX 7900 XTX',
    vendor: 'Google Inc. (AMD)',
    renderer: 'ANGLE (AMD, AMD Radeon RX 7900 XTX Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'amd-rx7800',
    name: 'AMD Radeon RX 7800 XT',
    vendor: 'Google Inc. (AMD)',
    renderer: 'ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'amd-rx6700xt',
    name: 'AMD Radeon RX 6700 XT',
    vendor: 'Google Inc. (AMD)',
    renderer: 'ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'amd-rx6600',
    name: 'AMD Radeon RX 6600',
    vendor: 'Google Inc. (AMD)',
    renderer: 'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  // Intel
  {
    id: 'intel-arc-a770',
    name: 'Intel(R) Arc(TM) A770 Graphics',
    vendor: 'Google Inc. (Intel)',
    renderer: 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'intel-arc-a750',
    name: 'Intel(R) Arc(TM) A750 Graphics',
    vendor: 'Google Inc. (Intel)',
    renderer: 'ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'intel-iris-xe',
    name: 'Intel(R) Iris(R) Xe Graphics',
    vendor: 'Google Inc. (Intel)',
    renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A8) Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  {
    id: 'intel-uhd-770',
    name: 'Intel(R) UHD Graphics 770',
    vendor: 'Google Inc. (Intel)',
    renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 770 Direct3D11 vs_5_0 ps_5_0, D3D11)'
  },
  // Apple Silicon
  {
    id: 'apple-m3-max',
    name: 'Apple M3 Max',
    vendor: 'Apple Inc.',
    renderer: 'ANGLE (Apple, Apple M3 Max, OpenGL 4.1)'
  },
  {
    id: 'apple-m3',
    name: 'Apple M3 Pro',
    vendor: 'Apple Inc.',
    renderer: 'ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)'
  },
  {
    id: 'apple-m2-pro',
    name: 'Apple M2 Pro',
    vendor: 'Apple Inc.',
    renderer: 'ANGLE (Apple, Apple M2 Pro, OpenGL 4.1)'
  },
  {
    id: 'apple-m1',
    name: 'Apple M1',
    vendor: 'Apple Inc.',
    renderer: 'ANGLE (Apple, Apple M1, OpenGL 4.1)'
  }
];

const RESOLUTIONS = [
  { width: 1920, height: 1080 },
  { width: 1536, height: 864 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 },
  { width: 1366, height: 768 }
];

function getTimezoneOffsetFor(tz, date = new Date()) {
  try {
    if (!tz || tz === 'system') return new Date().getTimezoneOffset();
    const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(date.toLocaleString('en-US', { timeZone: tz }));
    return Math.round((utcDate.getTime() - tzDate.getTime()) / 60000);
  } catch {
    return 0;
  }
}

function getTimezoneName(tz, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'long'
    }).formatToParts(date);
    const tzPart = parts.find(p => p.type === 'timeZoneName');
    return tzPart ? tzPart.value : tz;
  } catch {
    return tz;
  }
}

function generateSmartFingerprint(custom = {}) {
  const osList = ['windows', 'windows10', 'windows', 'mac', 'linux'];
  const osName = custom.os || osList[Math.floor(Math.random() * osList.length)];
  const engineInfo = getActiveEngineVersion();

  let platform = 'Win32';
  const appleGpus = GPU_PRESETS.filter(g => g.vendor === 'Apple Inc.');
  const pcGpus = GPU_PRESETS.filter(g => g.vendor !== 'Apple Inc.');
  let gpu = pcGpus[0];

  if (osName === 'mac') {
    platform = 'MacIntel';
    gpu = appleGpus[Math.floor(Math.random() * appleGpus.length)];
  } else if (osName === 'linux') {
    platform = 'Linux x86_64';
    const linuxFriendly = GPU_PRESETS.filter(g => g.id === 'intel-iris-xe' || g.id === 'amd-rx7800' || g.id === 'nvidia-rtx3060');
    gpu = linuxFriendly[Math.floor(Math.random() * linuxFriendly.length)] || pcGpus[0];
  } else {
    gpu = pcGpus[Math.floor(Math.random() * pcGpus.length)];
  }

  const userAgent = buildHarmonizedUserAgent(osName, engineInfo);
  const res = RESOLUTIONS[Math.floor(Math.random() * RESOLUTIONS.length)];
  const coresList = [4, 6, 8, 12, 16];
  const memList = [4, 8, 16, 32];
  const cores = coresList[Math.floor(Math.random() * coresList.length)];
  const mem = memList[Math.floor(Math.random() * memList.length)];
  const seed = Math.floor(Math.random() * 900000) + 100000;

  const tz = custom.timezone || 'America/New_York';
  const tzOffset = getTimezoneOffsetFor(tz);
  const lang = custom.language || 'en-US';
  const adaptedGpu = adaptGpuForOs({
    vendor: custom.webglVendor || gpu.vendor,
    renderer: custom.webglRenderer || gpu.renderer,
    name: custom.webglGpuName || gpu.name
  }, osName);

  return {
    os: osName,
    platform: custom.platform || platform,
    userAgent: custom.userAgent || userAgent,
    hardwareConcurrency: custom.hardwareConcurrency || cores,
    deviceMemory: custom.deviceMemory || mem,
    screenWidth: custom.screenWidth || res.width,
    screenHeight: custom.screenHeight || res.height,
    webglVendor: adaptedGpu.webglVendor,
    webglRenderer: adaptedGpu.webglRenderer,
    webglGpuName: adaptedGpu.webglGpuName,
    canvasNoise: custom.canvasNoise !== false,
    audioNoise: custom.audioNoise !== false,
    webglNoise: custom.webglNoise !== false,
    captchaSafe: custom.captchaSafe !== false,
    webrtcPolicy: custom.webrtcPolicy || 'disable_non_proxied_udp',
    dnsProtection: custom.dnsProtection !== false,
    timezone: tz,
    timezoneOffset: tzOffset,
    language: lang,
    seed
  };
}

function normalizeUserAgentToEngine(rawUa, osName, engineInfo) {
  const info = engineInfo || getActiveEngineVersion();
  const targetMajor = info.major || DEFAULT_CHROME_MAJOR;
  const cleaned = String(rawUa || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 300);
  if (!cleaned) return buildHarmonizedUserAgent(osName, info);
  const m = cleaned.match(/Chrome\/(\d+)\./);
  const osMismatch =
    (osName === 'linux' && !/X11;\s*Linux/i.test(cleaned)) ||
    (osName === 'mac' && !/Macintosh/i.test(cleaned)) ||
    ((osName === 'windows' || osName === 'windows10') && !/Windows NT/i.test(cleaned));
  if (!m || m[1] !== String(targetMajor) || osMismatch) {
    return buildHarmonizedUserAgent(osName, info);
  }
  return cleaned;
}

function cleanFingerprint(raw) {
  if (!raw || typeof raw !== 'object') return generateSmartFingerprint();
  const def = generateSmartFingerprint(raw);
  const osName = ['windows', 'windows10', 'mac', 'linux'].includes(raw.os) ? raw.os : def.os;
  const rawTz = String(raw.timezone || def.timezone).replace(/[^a-zA-Z0-9/_+\-]/g, '').slice(0, 50);
  const tzOffset = getTimezoneOffsetFor(rawTz);
  const engineInfo = getActiveEngineVersion();
  const adaptedGpu = adaptGpuForOs({
    vendor: String(raw.webglVendor || def.webglVendor).replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 100),
    renderer: String(raw.webglRenderer || def.webglRenderer).replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 150),
    name: String(raw.webglGpuName || def.webglGpuName).replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 60)
  }, osName);
  return {
    os: osName,
    platform: String(raw.platform || def.platform).replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 30),
    userAgent: normalizeUserAgentToEngine(raw.userAgent || def.userAgent, osName, engineInfo),
    hardwareConcurrency: (Number(raw.hardwareConcurrency) > 0) ? Math.min(128, Math.max(1, Number(raw.hardwareConcurrency))) : def.hardwareConcurrency,
    deviceMemory: (Number(raw.deviceMemory) > 0) ? Math.min(256, Math.max(1, Number(raw.deviceMemory))) : def.deviceMemory,
    screenWidth: Math.min(7680, Math.max(320, parseInt(raw.screenWidth, 10) || def.screenWidth)),
    screenHeight: Math.min(4320, Math.max(240, parseInt(raw.screenHeight, 10) || def.screenHeight)),
    webglVendor: adaptedGpu.webglVendor,
    webglRenderer: adaptedGpu.webglRenderer,
    webglGpuName: adaptedGpu.webglGpuName,
    canvasNoise: raw.canvasNoise !== false,
    audioNoise: raw.audioNoise !== false,
    webglNoise: raw.webglNoise !== false,
    captchaSafe: raw.captchaSafe !== false,
    webrtcPolicy: ['disable', 'disable_non_proxied_udp', 'default'].includes(raw.webrtcPolicy) ? raw.webrtcPolicy : 'disable_non_proxied_udp',
    dnsProtection: raw.dnsProtection !== false,
    timezone: rawTz,
    timezoneOffset: tzOffset,
    language: String(raw.language || def.language).replace(/[^a-zA-Z0-9\-_,]/g, '').slice(0, 20),
    seed: Number(raw.seed) || def.seed
  };
}

function buildStealthScript(fp, engineInfoOverride) {
  const engineInfo = engineInfoOverride || getActiveEngineVersion();
  const resolvedTz = (fp.timezone && fp.timezone !== 'system') ? fp.timezone : 'America/New_York';
  const tzOffset = (typeof fp.timezoneOffset === 'number') ? fp.timezoneOffset : getTimezoneOffsetFor(resolvedTz);

  let languages = ['en-US', 'en'];
  if (fp.language) {
    if (fp.language.startsWith('tr')) languages = ['tr-TR', 'tr', 'en-US', 'en'];
    else if (fp.language.startsWith('fa')) languages = ['fa-IR', 'fa', 'en-US', 'en'];
    else if (fp.language.startsWith('de')) languages = ['de-DE', 'de', 'en-US', 'en'];
    else if (fp.language.startsWith('fr')) languages = ['fr-FR', 'fr', 'en-US', 'en'];
    else if (fp.language.startsWith('ru')) languages = ['ru-RU', 'ru', 'en-US', 'en'];
    else if (fp.language.startsWith('ar')) languages = ['ar-AE', 'ar', 'en-US', 'en'];
  }

  let chromeMajor = engineInfo.major || DEFAULT_CHROME_MAJOR;
  let chromeFull = engineInfo.full || DEFAULT_CHROME_FULL_VERSION;
  const uaMatch = (fp.userAgent || '').match(/Chrome\/(\d+)(\.[\d.]+)/);
  if (uaMatch && uaMatch[1] === chromeMajor && uaMatch[2] !== '.0.0.0') {
    chromeFull = uaMatch[1] + uaMatch[2];
  }

  const isMac = fp.os === 'mac' || fp.platform === 'MacIntel';
  const isLinux = fp.os === 'linux' || fp.platform === 'Linux x86_64';
  const isWin10 = fp.os === 'windows10';
  const isCrossPlatform = isMac || isLinux;
  const osPlatform = isMac ? 'macOS' : (isLinux ? 'Linux' : 'Windows');
  const osVersion = isMac ? '14.5.0' : (isLinux ? '6.8.0' : (isWin10 ? '10.0.0' : '15.0.0'));
  const isArm = isMac && (fp.webglVendor && fp.webglVendor.includes('Apple'));
  const architecture = isArm ? 'arm' : 'x86';
  const brandData = buildChromeBrands(chromeMajor, chromeFull);
  const adaptedGpu = adaptGpuForOs(fp, fp.os || (isMac ? 'mac' : (isLinux ? 'linux' : (isWin10 ? 'windows10' : 'windows'))));

  const jsonConfig = JSON.stringify({
    chromeMajor,
    chromeFull,
    brands: brandData.brands,
    fullVersionList: brandData.fullVersionList,
    hardwareConcurrency: Number(fp.hardwareConcurrency) || 8,
    deviceMemory: Number(fp.deviceMemory) || 8,
    os: fp.os || (isMac ? 'mac' : (isLinux ? 'linux' : (isWin10 ? 'windows10' : 'windows'))),
    osPlatform,
    osVersion,
    architecture,
    isCrossPlatform,
    isWin10,
    platform: fp.platform || (isMac ? 'MacIntel' : (isLinux ? 'Linux x86_64' : 'Win32')),
    userAgent: fp.userAgent || buildHarmonizedUserAgent(fp.os, engineInfo),
    languages,
    screenWidth: Number(fp.screenWidth) || 1920,
    screenHeight: Number(fp.screenHeight) || 1080,
    canvasNoise: fp.canvasNoise !== false,
    audioNoise: fp.audioNoise !== false,
    webglNoise: fp.webglNoise !== false,
    captchaSafe: fp.captchaSafe !== false,
    webglVendor: adaptedGpu.webglVendor,
    webglRenderer: adaptedGpu.webglRenderer,
    timezone: (fp.timezone && fp.timezone !== 'system') ? fp.timezone : 'system',
    resolvedTz,
    timezoneOffset: tzOffset,
    seed: Number(fp.seed) || 12345
  });

  return `// System Core Helper
(function() {
  'use strict';
  const cfg = ${jsonConfig};
  const patchedRealms = new WeakSet();
  const sharedHookedFns = new WeakMap();

  function makeGetter(propName, fn) {
    const getter = Object.getOwnPropertyDescriptor({
      get [propName]() {
        return fn.call(this);
      }
    }, propName).get;
    sharedHookedFns.set(getter, 'get ' + propName);
    return getter;
  }

  function makeMethod(methodName, length, fn) {
    const method = ({
      [methodName](...args) {
        return fn.apply(this, args);
      }
    })[methodName];
    try {
      Object.defineProperty(method, 'length', {
        value: length,
        writable: false,
        enumerable: false,
        configurable: true
      });
    } catch (_) {}
    sharedHookedFns.set(method, methodName);
    return method;
  }

  function defineProtoGetter(proto, prop, computeVal) {
    if (!proto) return;
    const origDesc = Object.getOwnPropertyDescriptor(proto, prop);
    if (!origDesc || typeof origDesc.get !== 'function') return;
    const origGet = origDesc.get;
    Object.defineProperty(proto, prop, {
      get: makeGetter(prop, function() {
        const realVal = origGet.call(this);
        return computeVal.call(this, realVal);
      }),
      configurable: true,
      enumerable: origDesc.enumerable !== false
    });
  }

  function installStealth(win) {
    if (!win) return;
    try {
      if (patchedRealms.has(win)) return;
      patchedRealms.add(win);
    } catch (_) {
      return;
    }

    // 1. Native Function.prototype.toString Masking
    try {
      const FnProto = win.Function && win.Function.prototype;
      if (FnProto && typeof FnProto.toString === 'function') {
        const nativeToString = FnProto.toString;
        FnProto.toString = makeMethod('toString', 0, function() {
          if (sharedHookedFns.has(this)) {
            return 'function ' + sharedHookedFns.get(this) + '() { [native code] }';
          }
          try {
            return nativeToString.call(this);
          } catch (err) {
            if (err && typeof err.stack === 'string') {
              err.stack = err.stack.split('\\n').filter((l) => l.indexOf('stealth.js') === -1 && l.indexOf('chrome-extension://') === -1).join('\\n');
            }
            throw err;
          }
        });
      }
    } catch (_) {}

    // 2. Navigator Prototype Hardware, Language & Webdriver Masking
    try {
      const navProto = win.Navigator && win.Navigator.prototype;
      if (navProto) {
        const frozenLangs = Object.freeze((cfg.languages && cfg.languages.length ? cfg.languages : ['en-US', 'en']).slice());
        defineProtoGetter(navProto, 'hardwareConcurrency', () => Number(cfg.hardwareConcurrency) || 8);
        defineProtoGetter(navProto, 'deviceMemory', () => Number(cfg.deviceMemory) || 8);
        defineProtoGetter(navProto, 'language', () => frozenLangs[0]);
        defineProtoGetter(navProto, 'languages', () => frozenLangs);
        defineProtoGetter(navProto, 'webdriver', () => false);

        if (cfg.isCrossPlatform) {
          defineProtoGetter(navProto, 'platform', () => cfg.platform);
          if (cfg.userAgent) {
            defineProtoGetter(navProto, 'userAgent', () => cfg.userAgent);
            defineProtoGetter(navProto, 'appVersion', () => cfg.userAgent.replace(/^Mozilla\\//, ''));
          }
        }
      }
    } catch (_) {}

    // 3. Client Hints (NavigatorUAData prototype: Google Chrome brand disguise + OS consistency)
    try {
      const UADProto = win.NavigatorUAData && win.NavigatorUAData.prototype;
      if (UADProto) {
        if (Array.isArray(cfg.brands) && cfg.brands.length) {
          defineProtoGetter(UADProto, 'brands', () => cfg.brands.map((b) => Object.assign({}, b)));
        }
        defineProtoGetter(UADProto, 'mobile', () => false);
        if (cfg.isCrossPlatform) {
          defineProtoGetter(UADProto, 'platform', () => cfg.osPlatform);
        }
        const origGetHighEntropy = UADProto.getHighEntropyValues;
        if (typeof origGetHighEntropy === 'function') {
          UADProto.getHighEntropyValues = makeMethod('getHighEntropyValues', 1, function(hints) {
            return origGetHighEntropy.call(this, hints).then((data) => {
              if (!data || typeof data !== 'object') return data;
              const out = Object.assign({}, data);
              if (Array.isArray(cfg.brands) && cfg.brands.length) {
                out.brands = cfg.brands.map((b) => Object.assign({}, b));
              }
              out.mobile = false;
              if ('platform' in out) out.platform = cfg.osPlatform;
              if ('platformVersion' in out) out.platformVersion = cfg.osVersion;
              if ('architecture' in out && (cfg.isCrossPlatform || !out.architecture)) out.architecture = cfg.architecture;
              if ('bitness' in out && !out.bitness) out.bitness = '64';
              if ('fullVersionList' in out && Array.isArray(cfg.fullVersionList) && cfg.fullVersionList.length) {
                out.fullVersionList = cfg.fullVersionList.map((b) => Object.assign({}, b));
              }
              if ('wow64' in out) out.wow64 = false;
              return out;
            });
          });
        }
        const origToJSON = UADProto.toJSON;
        if (typeof origToJSON === 'function') {
          UADProto.toJSON = makeMethod('toJSON', 0, function() {
            const res = origToJSON.call(this);
            if (res && typeof res === 'object') {
              if (Array.isArray(cfg.brands) && cfg.brands.length) {
                res.brands = cfg.brands.map((b) => Object.assign({}, b));
              }
              res.mobile = false;
              if (cfg.isCrossPlatform) res.platform = cfg.osPlatform;
            }
            return res;
          });
        }
      }
    } catch (_) {}

    // 4. Screen Dimensions (Prototype only, when overriding physical monitor)
    try {
      const scrProto = win.Screen && win.Screen.prototype;
      const scr = win.screen;
      const sw = Number(cfg.screenWidth) || 1920;
      const sh = Number(cfg.screenHeight) || 1080;
      if (scrProto && scr && (scr.width !== sw || scr.height !== sh)) {
        defineProtoGetter(scrProto, 'width', () => sw);
        defineProtoGetter(scrProto, 'height', () => sh);
        defineProtoGetter(scrProto, 'availWidth', () => sw);
        defineProtoGetter(scrProto, 'availHeight', () => sh - 40);
        defineProtoGetter(scrProto, 'colorDepth', () => 24);
        defineProtoGetter(scrProto, 'pixelDepth', () => 24);
      }
    } catch (_) {}

    // 5. WebGL & WebGPU Hardware Consistency
    try {
      if (cfg.webglVendor || cfg.webglRenderer) {
        const targetVendor = cfg.webglVendor || 'Google Inc. (NVIDIA)';
        const targetRenderer = cfg.webglRenderer || 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)';

        const hookWebGL = (proto) => {
          if (!proto || typeof proto.getParameter !== 'function') return;
          const origGetParam = proto.getParameter;
          proto.getParameter = makeMethod('getParameter', 1, function(param) {
            const real = origGetParam.call(this, param);
            if (real !== null && real !== undefined) {
              if (param === 37445) return targetVendor;
              if (param === 37446) return targetRenderer;
            }
            return real;
          });
        };
        if (win.WebGLRenderingContext) hookWebGL(win.WebGLRenderingContext.prototype);
        if (win.WebGL2RenderingContext) hookWebGL(win.WebGL2RenderingContext.prototype);

        if (win.GPUAdapterInfo && win.GPUAdapterInfo.prototype) {
          const lowerV = targetVendor.toLowerCase();
          const gpuVendorName = lowerV.includes('apple') ? 'apple' : (lowerV.includes('amd') ? 'amd' : (lowerV.includes('intel') ? 'intel' : 'nvidia'));
          defineProtoGetter(win.GPUAdapterInfo.prototype, 'vendor', () => gpuVendorName);
        }
      }
    } catch (_) {}

    // 6. Exact, NaN-Proof, DST-Aware Timezone & Date Emulation
    try {
      const OrigDate = win.Date;
      const OrigDTF = win.Intl && win.Intl.DateTimeFormat;
      if (OrigDate && OrigDTF && cfg.timezone && cfg.timezone !== 'system') {
        const targetTz = cfg.timezone;
        const actualTz = new OrigDTF().resolvedOptions().timeZone;
        if (actualTz !== targetTz) {
          const tzPartsFmt = new OrigDTF('en-US', {
            timeZone: targetTz,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
          const tzNameFmt = new OrigDTF('en-US', { timeZone: targetTz, timeZoneName: 'long' });
          const offsetCache = new Map();

          function getOffsetMinutes(utcMs) {
            if (Number.isNaN(utcMs)) return NaN;
            const bucket = Math.floor(utcMs / 900000);
            if (offsetCache.has(bucket)) return offsetCache.get(bucket);
            try {
              const parts = tzPartsFmt.formatToParts(utcMs);
              let y = 0, m = 0, d = 0, h = 0, min = 0, s = 0;
              for (let i = 0; i < parts.length; i++) {
                const p = parts[i];
                if (p.type === 'year') y = parseInt(p.value, 10);
                else if (p.type === 'month') m = parseInt(p.value, 10);
                else if (p.type === 'day') d = parseInt(p.value, 10);
                else if (p.type === 'hour') h = parseInt(p.value, 10) % 24;
                else if (p.type === 'minute') min = parseInt(p.value, 10);
                else if (p.type === 'second') s = parseInt(p.value, 10);
              }
              const wallAsUtc = OrigDate.UTC(y, m - 1, d, h, min, s);
              const utcSecMs = Math.floor(utcMs / 1000) * 1000;
              const offMin = Math.round((utcSecMs - wallAsUtc) / 60000);
              if (offsetCache.size > 64) offsetCache.clear();
              offsetCache.set(bucket, offMin);
              return offMin;
            } catch (_) {
              return typeof cfg.timezoneOffset === 'number' ? cfg.timezoneOffset : 0;
            }
          }

          const origGetTime = OrigDate.prototype.getTime;
          const origSetTime = OrigDate.prototype.setTime;
          const origToLocaleString = OrigDate.prototype.toLocaleString;
          const origToLocaleDateString = OrigDate.prototype.toLocaleDateString;
          const origToLocaleTimeString = OrigDate.prototype.toLocaleTimeString;
          const origResolvedOptions = OrigDTF.prototype.resolvedOptions;

          function getShiftedInfo(dateObj) {
            const ms = origGetTime.call(dateObj);
            if (Number.isNaN(ms)) return { valid: false, shifted: null, offsetMin: NaN };
            const offsetMin = getOffsetMinutes(ms);
            return { valid: true, ms, shifted: new OrigDate(ms - offsetMin * 60000), offsetMin };
          }

          function applyWallSetter(dateObj, utcSetterName, args) {
            const info = getShiftedInfo(dateObj);
            if (!info.valid) return origSetTime.call(dateObj, NaN);
            const sh = info.shifted;
            sh[utcSetterName](...args);
            const newWallMs = sh.getTime();
            if (Number.isNaN(newWallMs)) return origSetTime.call(dateObj, NaN);
            const guessUtc = newWallMs + info.offsetMin * 60000;
            const refinedOff = getOffsetMinutes(guessUtc);
            return origSetTime.call(dateObj, newWallMs + refinedOff * 60000);
          }

          OrigDate.prototype.getTimezoneOffset = makeMethod('getTimezoneOffset', 0, function() {
            return getShiftedInfo(this).offsetMin;
          });

          const wallGetters = [
            ['getHours', 'getUTCHours'],
            ['getMinutes', 'getUTCMinutes'],
            ['getSeconds', 'getUTCSeconds'],
            ['getDate', 'getUTCDate'],
            ['getDay', 'getUTCDay'],
            ['getMonth', 'getUTCMonth'],
            ['getFullYear', 'getUTCFullYear']
          ];
          for (let i = 0; i < wallGetters.length; i++) {
            const name = wallGetters[i][0];
            const utcName = wallGetters[i][1];
            OrigDate.prototype[name] = makeMethod(name, 0, function() {
              const info = getShiftedInfo(this);
              return info.valid ? info.shifted[utcName]() : NaN;
            });
          }
          OrigDate.prototype.getYear = makeMethod('getYear', 0, function() {
            const info = getShiftedInfo(this);
            return info.valid ? info.shifted.getUTCFullYear() - 1900 : NaN;
          });

          const wallSetters = [
            ['setHours', 'setUTCHours', 4],
            ['setMinutes', 'setUTCMinutes', 3],
            ['setSeconds', 'setUTCSeconds', 2],
            ['setMilliseconds', 'setUTCMilliseconds', 1],
            ['setDate', 'setUTCDate', 1],
            ['setMonth', 'setUTCMonth', 2],
            ['setFullYear', 'setUTCFullYear', 3]
          ];
          for (let i = 0; i < wallSetters.length; i++) {
            const name = wallSetters[i][0];
            const utcName = wallSetters[i][1];
            const len = wallSetters[i][2];
            OrigDate.prototype[name] = makeMethod(name, len, function(...args) {
              return applyWallSetter(this, utcName, args);
            });
          }

          OrigDate.prototype.toLocaleString = makeMethod('toLocaleString', 0, function(locales, options) {
            origGetTime.call(this);
            const opt = Object.assign({}, options);
            if (!opt.timeZone) opt.timeZone = targetTz;
            return origToLocaleString.call(this, locales, opt);
          });
          OrigDate.prototype.toLocaleDateString = makeMethod('toLocaleDateString', 0, function(locales, options) {
            origGetTime.call(this);
            const opt = Object.assign({}, options);
            if (!opt.timeZone) opt.timeZone = targetTz;
            return origToLocaleDateString.call(this, locales, opt);
          });
          OrigDate.prototype.toLocaleTimeString = makeMethod('toLocaleTimeString', 0, function(locales, options) {
            origGetTime.call(this);
            const opt = Object.assign({}, options);
            if (!opt.timeZone) opt.timeZone = targetTz;
            return origToLocaleTimeString.call(this, locales, opt);
          });

          const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          const pad2 = (n) => String(n).padStart(2, '0');

          OrigDate.prototype.toDateString = makeMethod('toDateString', 0, function() {
            const info = getShiftedInfo(this);
            if (!info.valid) return 'Invalid Date';
            const sh = info.shifted;
            return days[sh.getUTCDay()] + ' ' + months[sh.getUTCMonth()] + ' ' + pad2(sh.getUTCDate()) + ' ' + sh.getUTCFullYear();
          });

          OrigDate.prototype.toTimeString = makeMethod('toTimeString', 0, function() {
            const info = getShiftedInfo(this);
            if (!info.valid) return 'Invalid Date';
            const sh = info.shifted;
            const offsetMin = info.offsetMin;
            const sign = offsetMin <= 0 ? '+' : '-';
            const absMin = Math.abs(offsetMin);
            let tzLong = targetTz;
            try {
              const p = tzNameFmt.formatToParts(info.ms).find((x) => x.type === 'timeZoneName');
              if (p) tzLong = p.value;
            } catch (_) {}
            return pad2(sh.getUTCHours()) + ':' + pad2(sh.getUTCMinutes()) + ':' + pad2(sh.getUTCSeconds()) +
              ' GMT' + sign + pad2(Math.floor(absMin / 60)) + pad2(absMin % 60) + ' (' + tzLong + ')';
          });

          OrigDate.prototype.toString = makeMethod('toString', 0, function() {
            const info = getShiftedInfo(this);
            if (!info.valid) return 'Invalid Date';
            return this.toDateString() + ' ' + this.toTimeString();
          });

          OrigDTF.prototype.resolvedOptions = makeMethod('resolvedOptions', 0, function() {
            const opts = origResolvedOptions.call(this);
            if (!opts.timeZone || opts.timeZone === actualTz) {
              opts.timeZone = targetTz;
            }
            return opts;
          });

          const CustomDTF = function DateTimeFormat(locales, options) {
            const opt = Object.assign({}, options);
            if (!opt.timeZone) opt.timeZone = targetTz;
            if (new.target) return new OrigDTF(locales, opt);
            return OrigDTF(locales, opt);
          };
          CustomDTF.prototype = OrigDTF.prototype;
          CustomDTF.supportedLocalesOf = OrigDTF.supportedLocalesOf;
          try {
            Object.defineProperty(CustomDTF, 'length', { value: 0, writable: false, enumerable: false, configurable: true });
          } catch (_) {}
          sharedHookedFns.set(CustomDTF, 'DateTimeFormat');
          win.Intl.DateTimeFormat = CustomDTF;
        }
      }
    } catch (_) {}

    // 7. Canvas & Audio Noise (ONLY when captchaSafe is explicitly disabled)
    if (!cfg.captchaSafe) {
      if (cfg.canvasNoise && win.CanvasRenderingContext2D && win.HTMLCanvasElement) {
        try {
          const shift = ((cfg.seed % 5) || 2);
          const origGetImageData = win.CanvasRenderingContext2D.prototype.getImageData;
          const origToDataURL = win.HTMLCanvasElement.prototype.toDataURL;
          const origToBlob = win.HTMLCanvasElement.prototype.toBlob;

          const applyNoiseToImageData = (imgData) => {
            const d = imgData.data;
            for (let i = 0; i < d.length; i += 188) {
              if (d[i + 3] > 0) d[i] = (d[i] + shift) % 256;
            }
            return imgData;
          };

          const makeNoisyCanvasCopy = (canvas) => {
            if (!canvas || canvas.width <= 16 || canvas.height <= 16) return canvas;
            const ctx = canvas.getContext('2d');
            if (!ctx) return canvas;
            const copy = win.document.createElement('canvas');
            copy.width = canvas.width;
            copy.height = canvas.height;
            const cctx = copy.getContext('2d');
            if (!cctx) return canvas;
            cctx.drawImage(canvas, 0, 0);
            const imgData = origGetImageData.call(cctx, 0, 0, copy.width, copy.height);
            applyNoiseToImageData(imgData);
            cctx.putImageData(imgData, 0, 0);
            return copy;
          };

          win.CanvasRenderingContext2D.prototype.getImageData = makeMethod('getImageData', 4, function(...args) {
            const imgData = origGetImageData.apply(this, args);
            if (this.canvas && this.canvas.width > 16 && this.canvas.height > 16) {
              applyNoiseToImageData(imgData);
            }
            return imgData;
          });

          win.HTMLCanvasElement.prototype.toDataURL = makeMethod('toDataURL', 0, function(...args) {
            try {
              const copy = makeNoisyCanvasCopy(this);
              return origToDataURL.apply(copy, args);
            } catch (_) {
              return origToDataURL.apply(this, args);
            }
          });

          if (typeof origToBlob === 'function') {
            win.HTMLCanvasElement.prototype.toBlob = makeMethod('toBlob', 1, function(...args) {
              try {
                const copy = makeNoisyCanvasCopy(this);
                return origToBlob.apply(copy, args);
              } catch (_) {
                return origToBlob.apply(this, args);
              }
            });
          }
        } catch (_) {}
      }

      if (cfg.audioNoise && win.AudioBuffer) {
        try {
          const origGetChannelData = win.AudioBuffer.prototype.getChannelData;
          win.AudioBuffer.prototype.getChannelData = makeMethod('getChannelData', 1, function(channel) {
            const data = origGetChannelData.call(this, channel);
            for (let i = 0; i < data.length; i += 200) {
              data[i] = data[i] + (Math.sin(i + (cfg.seed || 42)) * 1e-7);
            }
            return data;
          });
        } catch (_) {}
      }
    }

    // 8. Same-Origin Synchronous IFrame Protection (disabled in Captcha Safe mode)
    if (!cfg.captchaSafe) {
      try {
        const iframeProto = win.HTMLIFrameElement && win.HTMLIFrameElement.prototype;
        if (iframeProto) {
          const cwDesc = Object.getOwnPropertyDescriptor(iframeProto, 'contentWindow');
          if (cwDesc && typeof cwDesc.get === 'function') {
            Object.defineProperty(iframeProto, 'contentWindow', {
              get: makeGetter('contentWindow', function() {
                const childWin = cwDesc.get.call(this);
                if (childWin) {
                  let sameOrigin = false;
                  try { void childWin.document; sameOrigin = true; } catch (_) {}
                  if (sameOrigin) installStealth(childWin);
                }
                return childWin;
              }),
              configurable: true,
              enumerable: true
            });
          }
          const cdDesc = Object.getOwnPropertyDescriptor(iframeProto, 'contentDocument');
          if (cdDesc && typeof cdDesc.get === 'function') {
            Object.defineProperty(iframeProto, 'contentDocument', {
              get: makeGetter('contentDocument', function() {
                const doc = cdDesc.get.call(this);
                if (doc && doc.defaultView) installStealth(doc.defaultView);
                return doc;
              }),
              configurable: true,
              enumerable: true
            });
          }
        }
      } catch (_) {}
    }

    // 9. SpeechSynthesis Voices Protection on Cross-OS Emulation
    if (cfg.isCrossPlatform) {
      try {
        const ssProto = win.SpeechSynthesis && win.SpeechSynthesis.prototype;
        if (ssProto && typeof ssProto.getVoices === 'function') {
          ssProto.getVoices = makeMethod('getVoices', 0, function() {
            return [];
          });
        }
      } catch (_) {}
    }
  }

  installStealth(window);
})();
`;
}

const ENC_PREFIX = 'enc:v1:';
const ENC_V2_PREFIX = 'enc:v2:';

let _derivedFallbackKey = null;
// Read-only compatibility for credentials written by older releases.
function getLegacyEncryptionKey() {
  if (_derivedFallbackKey) return _derivedFallbackKey;
  try {
    const seed = (os.hostname() || 'localhost') + '|' + ((os.userInfo && os.userInfo().username) || 'user') + '|PBProFallbackMachineSalt2026';
    _derivedFallbackKey = crypto.pbkdf2Sync(seed, 'PBProFixedSaltKey2026', 100000, 32, 'sha256');
    return _derivedFallbackKey;
  } catch {
    _derivedFallbackKey = crypto.createHash('sha256').update('PBProStaticFallbackKey2026').digest();
    return _derivedFallbackKey;
  }
}

function secureStorageReady() {
  try {
    return Boolean(app?.isReady() && safeStorage?.isEncryptionAvailable() &&
      (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend?.() !== 'basic_text'));
  } catch {
    return false;
  }
}

function encryptSecret(plain) {
  if (!plain) return '';
  if (!secureStorageReady()) throw new Error('SECURE_STORAGE_UNAVAILABLE');
  try {
    const encrypted = safeStorage.encryptString(plain);
    if (!encrypted.length) throw new Error();
    return ENC_PREFIX + encrypted.toString('base64');
  } catch {
    throw new Error('SECURE_STORAGE_UNAVAILABLE');
  }
}

function decryptSecret(cipherOrPlain) {
  if (!cipherOrPlain) return '';
  if (typeof cipherOrPlain === 'string') {
    if (cipherOrPlain.startsWith(ENC_PREFIX)) {
      try {
        if (secureStorageReady()) {
          const buf = Buffer.from(cipherOrPlain.slice(ENC_PREFIX.length), 'base64');
          const value = safeStorage.decryptString(buf);
          if (value) return value;
        }
      } catch { }
      throw new Error('SECURE_STORAGE_UNAVAILABLE');
    } else if (cipherOrPlain.startsWith(ENC_V2_PREFIX)) {
      try {
        const parts = cipherOrPlain.slice(ENC_V2_PREFIX.length).split(':');
        if (parts.length === 3) {
          const iv = Buffer.from(parts[0], 'base64');
          const tag = Buffer.from(parts[1], 'base64');
          const enc = parts[2];
          if (iv.length !== 12 || tag.length !== 16) throw new Error();
          const key = getLegacyEncryptionKey();
          const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
          decipher.setAuthTag(tag);
          let dec = decipher.update(enc, 'base64', 'utf8');
          dec += decipher.final('utf8');
          return dec;
        }
      } catch { }
      throw new Error('SECURE_STORAGE_UNAVAILABLE');
    }
  }
  return cipherOrPlain;
}

// Set to true while profiles.json is unparseable: any save attempt is refused
// so a corrupt file is never silently overwritten with an empty/partial list.
let profilesCorrupt = false;
let proxiesCorrupt = false;

function writeJsonAtomic(file, data) {
  try {
    if (fs.existsSync(file)) {
      const existingRaw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(existingRaw);
      if (Array.isArray(parsed)) {
        let backup = existingRaw;
        // Never create a new plaintext or legacy-key backup during migration.
        if (file === PROFILES_FILE || file === PROXIES_FILE) {
          for (const entry of parsed) {
            const proxy = file === PROFILES_FILE ? entry?.proxy : entry;
            if (typeof proxy?.password === 'string' && proxy.password && !proxy.password.startsWith(ENC_PREFIX)) {
              proxy.password = encryptSecret(decryptSecret(proxy.password));
              backup = null;
            }
          }
        }
        writeFileAtomic(file + '.bak', backup ?? JSON.stringify(parsed, null, 2));
      }
    }
  } catch { }

  writeFileAtomic(file, JSON.stringify(data, null, 2));
}

function writeFileAtomic(file, contents) {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(12).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, contents, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch { }
    throw err;
  }
}

function restoreLatestBackup(backupPrefix, targetFile) {
  const bakFile = targetFile + '.bak';
  try {
    if (fs.existsSync(bakFile)) {
      const raw = fs.readFileSync(bakFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const tmp = `${targetFile}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(parsed, null, 2), 'utf8');
        fs.renameSync(tmp, targetFile);
        return true;
      }
    }
  } catch { }
  try {
    const candidates = fs.readdirSync(DATA_DIR)
      .filter((n) => n.startsWith(backupPrefix) && n.endsWith('.json'))
      .sort()
      .reverse();
    for (const name of candidates) {
      try {
        const raw = fs.readFileSync(path.join(DATA_DIR, name), 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const tmp = `${targetFile}.${process.pid}.${Date.now()}.tmp`;
          fs.writeFileSync(tmp, JSON.stringify(parsed, null, 2), 'utf8');
          fs.renameSync(tmp, targetFile);
          return true;
        }
      } catch { }
    }
  } catch { }
  return false;
}

function loadProfiles() {
  ensureDataDir();
  ensureSeedProfiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
    if (!Array.isArray(parsed)) throw new SyntaxError('Expected an array in profiles.json');
    profilesCorrupt = false;
    const canSaveSecrets = secureStorageReady();
    const engineInfo = getActiveEngineVersion();
    let updated = false;
    const cleanedProfiles = [];
    for (const rawItem of parsed) {
      if (!isPlainObject(rawItem)) continue;
      const p = stripProtoKeys(rawItem);
      if ('bandwidth' in p) p.bandwidth = cleanBandwidth(p.bandwidth);
      if (!isPlainObject(p.fingerprint)) {
        p.fingerprint = generateSmartFingerprint();
        updated = true;
      } else {
        const osName = ['windows', 'windows10', 'mac', 'linux'].includes(p.fingerprint.os) ? p.fingerprint.os : 'windows';
        const syncedUa = normalizeUserAgentToEngine(p.fingerprint.userAgent, osName, engineInfo);
        if (syncedUa !== p.fingerprint.userAgent) {
          p.fingerprint.userAgent = syncedUa;
          updated = true;
        }
      }
      if (typeof p.group !== 'string') { p.group = ''; updated = true; }
      else p.group = cleanGroup(p.group);
      if (!PROFILE_STATUS_SET.has(p.status)) { p.status = 'ready'; updated = true; }
      if (typeof p.pinned !== 'boolean') { p.pinned = Boolean(p.pinned); updated = true; }
      if (!Array.isArray(p.startupUrls)) {
        p.startupUrls = cleanStartupUrls(null, p.startupUrl);
        p.startupUrl = p.startupUrls[0] || '';
        updated = true;
      } else {
        p.startupUrls = cleanStartupUrls(p.startupUrls, p.startupUrl);
        p.startupUrl = p.startupUrls[0] || '';
      }
      if (!Array.isArray(p.customExtensions)) {
        p.customExtensions = [];
        updated = true;
      } else {
        p.customExtensions = cleanCustomExtensions(p.customExtensions, false);
      }

      if (p.proxy && typeof p.proxy === 'object' && typeof p.proxy.password === 'string' && p.proxy.password) {
        if (!p.proxy.password.startsWith(ENC_PREFIX)) updated = true;
        p.proxy.password = decryptSecret(p.proxy.password);
      }
      cleanedProfiles.push(p);
    }
    if (updated && canSaveSecrets && !profilesCorrupt) saveProfiles(cleanedProfiles);
    return cleanedProfiles;
  } catch (err) {
    if (err.message === 'SECURE_STORAGE_UNAVAILABLE') {
      profilesCorrupt = true;
      throw err;
    }
    if (err && err.code !== 'ENOENT') {
      if (err instanceof SyntaxError) {
        profilesCorrupt = true;
        try {
          if (fs.existsSync(PROFILES_FILE)) {
            fs.copyFileSync(PROFILES_FILE, path.join(DATA_DIR, `profiles.corrupt-${Date.now()}.json`));
          }
        } catch { }
        if (restoreLatestBackup('profiles.corrupt-', PROFILES_FILE)) {
          profilesCorrupt = false;
          return loadProfiles();
        }
      } else {
        try { console.error('[data] loadProfiles I/O error:', err && err.message); } catch { }
      }
    }
    return [];
  }
}

function saveProfiles(profiles) {
  if (profilesCorrupt) {
    try { console.error('[data] profiles.json is corrupt; refusing to overwrite it. A backup exists next to it (profiles.corrupt-*.json).'); } catch { }
    return false;
  }
  ensureDataDir();
  const toSave = (Array.isArray(profiles) ? profiles : []).map((p) => {
    if (!p || !p.proxy || !p.proxy.password) return p;
    return {
      ...p,
      proxy: {
        ...p.proxy,
        password: encryptSecret(p.proxy.password)
      }
    };
  });
  writeJsonAtomic(PROFILES_FILE, toSave);
  return true;
}

function loadProxies() {
  ensureDataDir();
  try {
    if (!fs.existsSync(PROXIES_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(PROXIES_FILE, 'utf8'));
    if (!Array.isArray(parsed)) throw new SyntaxError('Expected an array in proxies.json');
    proxiesCorrupt = false;
    const canSaveSecrets = secureStorageReady();
    let updated = false;
    for (const prx of parsed) {
      if (!prx || typeof prx !== 'object' || Array.isArray(prx)) continue;
      if (!prx.id || typeof prx.id !== 'string') {
        prx.id = 'prx_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex');
        updated = true;
      }
      if (typeof prx.password === 'string' && prx.password) {
        if (!prx.password.startsWith(ENC_PREFIX)) updated = true;
        prx.password = decryptSecret(prx.password);
      }
    }
    if (updated && canSaveSecrets && !proxiesCorrupt) saveProxies(parsed);
    return parsed;
  } catch (err) {
    if (err.message === 'SECURE_STORAGE_UNAVAILABLE') {
      proxiesCorrupt = true;
      throw err;
    }
    if (err && err.code !== 'ENOENT') {
      if (err instanceof SyntaxError) {
        proxiesCorrupt = true;
        try {
          if (fs.existsSync(PROXIES_FILE)) {
            fs.copyFileSync(PROXIES_FILE, path.join(DATA_DIR, `proxies.corrupt-${Date.now()}.json`));
          }
        } catch { }
        if (restoreLatestBackup('proxies.corrupt-', PROXIES_FILE)) {
          proxiesCorrupt = false;
          return loadProxies();
        }
      } else {
        try { console.error('[data] loadProxies I/O error:', err && err.message); } catch { }
      }
    }
    return [];
  }
}

function saveProxies(proxies) {
  if (proxiesCorrupt) {
    try { console.error('[data] proxies.json is corrupt; refusing to overwrite it. A backup exists next to it (proxies.corrupt-*.json).'); } catch { }
    return false;
  }
  ensureDataDir();
  const toSave = (Array.isArray(proxies) ? proxies : []).map((prx) => {
    if (!prx || typeof prx !== 'object' || !prx.password) return prx;
    return {
      ...prx,
      password: encryptSecret(prx.password)
    };
  });
  writeJsonAtomic(PROXIES_FILE, toSave);
  return true;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const PROFILE_STATUS_SET = new Set(['ready', 'active', 'review', 'archived']);
const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function hasProtoKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_PROTO_KEYS.has(key)) return true;
  }
  return false;
}

function stripProtoKeys(obj) {
  if (Array.isArray(obj)) return obj.map(stripProtoKeys);
  if (!isPlainObject(obj)) return obj;
  const out = {};
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_PROTO_KEYS.has(key)) continue;
    out[key] = stripProtoKeys(obj[key]);
  }
  return out;
}

function cleanName(raw) {
  if (rustText(raw)) return String.fromCharCode(...rust.name(raw));
  const n = String(raw || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 60);
  return n || 'Untitled Profile';
}

function cleanGroup(raw) {
  if (rustText(raw)) return String.fromCharCode(...rust.group(raw));
  return String(raw || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 40);
}

function cleanStatus(raw) {
  if (rustText(raw)) return rust.status(raw);
  const s = String(raw || '').trim().toLowerCase();
  return PROFILE_STATUS_SET.has(s) ? s : 'ready';
}

function cleanColor(raw) {
  if (rustText(raw)) return rust.color(raw);
  const c = String(raw || '').trim();
  return HEX_COLOR.test(c) ? c : '#4f8cff';
}

function cleanStartupUrl(raw) {
  const u = String(raw || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim();
  if (!u) return '';
  const withProto = /^https?:\/\//i.test(u) ? u : 'https://' + u;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function cleanStartupUrls(rawUrls, fallbackSingleUrl) {
  const out = [];
  const seen = new Set();
  const pushClean = (val) => {
    const cleaned = cleanStartupUrl(val);
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  };
  if (Array.isArray(rawUrls)) {
    for (const item of rawUrls) {
      if (out.length >= 15) break;
      pushClean(item);
    }
  } else if (typeof rawUrls === 'string' && rawUrls.trim()) {
    for (const part of rawUrls.split(/[\r\n,]+/)) {
      if (out.length >= 15) break;
      pushClean(part);
    }
  }
  if (out.length === 0 && typeof fallbackSingleUrl === 'string' && fallbackSingleUrl.trim()) {
    pushClean(fallbackSingleUrl);
  }
  return out;
}

function validateExtensionDir(dirPath) {
  if (typeof dirPath !== 'string') return { ok: false, error: 'INVALID_EXTENSION_PATH' };
  const raw = dirPath.replace(/[\x00-\x1f\x7f\r\n]/g, '').trim();
  if (!raw || raw.includes('\0') || !path.isAbsolute(raw)) {
    return { ok: false, error: 'INVALID_EXTENSION_PATH' };
  }
  if (raw.split(/[\\/]+/).includes('..')) {
    return { ok: false, error: 'PATH_TRAVERSAL_BLOCKED' };
  }
  try {
    const resolved = fs.realpathSync(path.resolve(raw));
    const stat = fs.lstatSync(resolved);
    if (!stat.isDirectory() || stat.isSymbolicLink()) {
      return { ok: false, error: 'NOT_A_DIRECTORY' };
    }
    const manifestPath = path.join(resolved, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      return { ok: false, error: 'MISSING_MANIFEST_JSON' };
    }
    const mStat = fs.lstatSync(manifestPath);
    if (!mStat.isFile() || mStat.isSymbolicLink() || mStat.size > 512 * 1024) {
      return { ok: false, error: 'INVALID_MANIFEST_FILE' };
    }
    const resolvedManifest = fs.realpathSync(manifestPath);
    const resolvedPrefix = resolved.endsWith(path.sep) ? resolved : resolved + path.sep;
    if (!resolvedManifest.toLowerCase().startsWith(resolvedPrefix.toLowerCase())) {
      return { ok: false, error: 'PATH_TRAVERSAL_BLOCKED' };
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!isPlainObject(manifest) || (manifest.manifest_version !== 2 && manifest.manifest_version !== 3)) {
      return { ok: false, error: 'INVALID_MANIFEST_VERSION' };
    }
    return {
      ok: true,
      path: resolved,
      name: String(manifest.name || path.basename(resolved)).replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 80)
    };
  } catch {
    return { ok: false, error: 'EXTENSION_VALIDATION_FAILED' };
  }
}

function cleanCustomExtensions(raw, strictDiskCheck = true) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (out.length >= 10) break;
    if (typeof item !== 'string') continue;
    const trimmed = item.replace(/[\x00-\x1f\x7f\r\n]/g, '').trim();
    if (!trimmed || !path.isAbsolute(trimmed) || trimmed.split(/[\\/]+/).includes('..')) continue;
    if (strictDiskCheck) {
      const check = validateExtensionDir(trimmed);
      if (check.ok && !seen.has(check.path.toLowerCase())) {
        seen.add(check.path.toLowerCase());
        out.push(check.path);
      }
    } else {
      const normalized = path.resolve(trimmed);
      if (!seen.has(normalized.toLowerCase())) {
        seen.add(normalized.toLowerCase());
        out.push(normalized);
      }
    }
  }
  return out;
}

function cleanProxy(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const enabled = raw.enabled !== false;
  if (!enabled) return null;
  let host = String(raw.host || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim();
  if (!host) return null;
  host = host.replace(/^https?:\/\//i, '').replace(/^socks5?:\/\//i, '').split('/')[0].trim();
  if (!host || host.length > 255 || /\s/.test(host)) return null;
  if (rust ? !rust.valid_proxy_host(host) : !/^[A-Za-z0-9.\-_:[\]]+$/.test(host)) return null;
  const port = parseInt(String(raw.port || '').trim(), 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const type = (raw.type === 'socks5') ? 'socks5' : 'http';
  const username = String(raw.username || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 256);
  const password = String(raw.password || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 256);
  const name = String(raw.name || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 80);
  return { enabled: true, type, host, port, username, password, name };
}

function cleanSavedProxyItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = cleanProxy({ ...raw, enabled: true });
  if (!base) return null;
  const rawId = typeof raw.id === 'string' ? raw.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
  const id = rawId || ('prx_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'));
  const status = ['alive', 'dead', 'untested'].includes(raw.status) ? raw.status : 'untested';
  const latencyMs = (typeof raw.latencyMs === 'number' && Number.isFinite(raw.latencyMs) && raw.latencyMs >= 0) ? Math.round(raw.latencyMs) : null;
  const cleanStr = (v, max) => String(v || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, max);
  const lastTested = (typeof raw.lastTested === 'number' && Number.isFinite(raw.lastTested) && raw.lastTested > 0) ? raw.lastTested : null;
  return {
    id,
    name: cleanStr(raw.name, 80),
    type: base.type,
    host: base.host,
    port: base.port,
    username: base.username,
    password: base.password,
    status,
    latencyMs,
    country: cleanStr(raw.country, 80),
    countryCode: cleanStr(raw.countryCode, 8).toUpperCase(),
    flag: cleanStr(raw.flag, 16) || '🌐',
    timezone: raw.timezone ? cleanStr(raw.timezone, 60) : null,
    city: cleanStr(raw.city, 80),
    isp: cleanStr(raw.isp, 100),
    likelyLinuxExit: Boolean(raw.likelyLinuxExit),
    exitIp: cleanStr(raw.exitIp, 64),
    lastTested
  };
}

function cleanTags(raw) {
  const sanitizeTag = (t) => rustText(t) ? String.fromCharCode(...rust.field(t,30)) : String(t || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 30);
  if (Array.isArray(raw)) {
    return raw.map(sanitizeTag).filter(Boolean).slice(0, 10);
  }
  if (typeof raw === 'string') {
    return raw.split(/[,،]/).map(sanitizeTag).filter(Boolean).slice(0, 10);
  }
  return [];
}

function cleanNotes(raw) {
  if (rustText(raw)) return String.fromCharCode(...rust.notes(raw));
  return String(raw || '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').trim().slice(0, 2000);
}

/* Base Anti-Detection Flags (clean, natural desktop flags without bot/automation tells or warning banners) */
const PRIVATE_FLAGS = [
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-sync',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-domain-reliability',
  '--disable-breakpad',
  '--disable-crash-reporter',
  '--disable-client-side-phishing-detection',
  '--disable-search-engine-choice-screen',
  '--disable-default-apps',
  '--disable-dns-prefetch',
  '--disable-session-crashed-bubble',
  '--hide-crash-restore-bubble',
  '--suppress-message-center-popups'
];

function findChromiumBinary() {
  const browsers = discoverBrowsers();
  return browsers.length > 0 ? browsers[0].path : null;
}

function findGoogleCapableBrowser() {
  return findChromiumBinary();
}

const running = new Map();
let mainWindow = null;

function runningSnapshot() {
  return snapshotRecords(running.values());
}

function snapshotRecords(records) {
  if (rust) {
    const ids = Array.from(records, rec=>rec.profileId);
    if (!ids.length) return {running:[],counts:{}};
    if (ids.every(isValidProfileId)) {
      const counts = Object.fromEntries(rust.session_counts(ids.join('\0')).split(',').map(pair=>{
        const [id,n]=pair.split(':');
        return [id,Number(n)];
      }));
      return {running:Object.keys(counts),counts};
    }
    records = ids.map(profileId=>({profileId}));
  }
  const counts = {};
  for (const rec of records) {
    counts[rec.profileId] = (counts[rec.profileId] || 0) + 1;
  }
  return { running: Object.keys(counts), counts };
}

function broadcastRunning() {
  if (mainWindow && !mainWindow.isDestroyed() && !isVaultLocked()) {
    try {
      mainWindow.webContents.send('browser:status', runningSnapshot());
    } catch { }
  }
}

function isValidProfileId(id) {
  if (rust && typeof id==='string' && id.length<=128) return rust.valid_id(id);
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function isWorkspaceUrl(raw) {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'file:' || parsed.host || parsed.search) return false;
    const actual = require('node:url').fileURLToPath(parsed);
    const expected = path.resolve(__dirname, 'index.html');
    return process.platform === 'win32'
      ? actual.toLowerCase() === expected.toLowerCase()
      : actual === expected;
  } catch {
    return false;
  }
}

function isTrustedSender(e) {
  if (!e || !e.sender) return false;
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  try {
    return e.sender === mainWindow.webContents && e.senderFrame === e.sender.mainFrame &&
      isWorkspaceUrl(e.senderFrame.url);
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return false;
  if (/[\x00-\x1f\x7f]/.test(rawUrl)) return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return !u.username && !u.password && !isBlockedDestinationHost(u.hostname);
  } catch {
    return false;
  }
}

function isLocalAddress(addr) {
  if (rustText(addr)) return rust.loopback(addr);
  if (!addr || typeof addr !== 'string') return false;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function cleanCliArg(val) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\x00-\x1f\x7f\r\n"]/g, '').trim();
}

function isPathContainedInRealRoot(targetPath, rootPath) {
  try {
    if (!targetPath || !rootPath || !fs.existsSync(rootPath)) return false;
    const realRoot = fs.realpathSync(path.resolve(rootPath));
    const rootPrefix = realRoot.endsWith(path.sep) ? realRoot : realRoot + path.sep;
    const resolvedTarget = path.resolve(targetPath);
    if (resolvedTarget.toLowerCase() === realRoot.toLowerCase()) return false;

    // Walk segments from root to target: reject any symlink/junction along the chain
    const rel = path.relative(path.resolve(rootPath), resolvedTarget);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;

    let cur = path.resolve(rootPath);
    const segments = rel.split(path.sep).filter(Boolean);
    for (const seg of segments) {
      cur = path.join(cur, seg);
      if (fs.existsSync(cur)) {
        const lst = fs.lstatSync(cur);
        if (lst.isSymbolicLink()) return false;
        const realCur = fs.realpathSync(cur);
        if (!realCur.toLowerCase().startsWith(rootPrefix.toLowerCase())) return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function isSafeDirToDelete(dir) {
  if (!dir || typeof dir !== 'string') return false;
  let resolved;
  try {
    resolved = path.resolve(dir);
  } catch {
    return false;
  }
  const roots = [SESSIONS_DIR, PROFILES_STORAGE_DIR, LEGACY_PROFILES_DIR];
  for (const root of roots) {
    if (!root || typeof root !== 'string') continue;
    let resolvedRoot;
    try {
      resolvedRoot = path.resolve(root);
    } catch {
      continue;
    }
    if (resolved.toLowerCase() === resolvedRoot.toLowerCase()) return false;
    const prefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : resolvedRoot + path.sep;
    if (resolved.toLowerCase().startsWith(prefix.toLowerCase())) {
      if (fs.existsSync(resolvedRoot)) {
        return isPathContainedInRealRoot(resolved, resolvedRoot);
      }
      return true;
    }
  }
  return false;
}

function safeRmSessionDir(dir) {
  try {
    if (isSafeDirToDelete(dir) && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    }
  } catch { }
}

async function safeRmSessionDirAsync(dir, retries = 5, delay = 500) {
  if (!isSafeDirToDelete(dir)) return;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
      }
      if (!fs.existsSync(dir)) return;
    } catch { }
    await new Promise((r) => setTimeout(r, delay * (attempt + 1)));
  }
}

/* ==================== Local Proxy Bridge (SOCKS5 & HTTP with Auth) ==================== */

/**
 * Creates a local HTTP proxy bridge that transparently tunnels browser traffic
 * to the user's SOCKS5 or HTTP proxy. Handles RFC 1928/1929 username/password auth,
 * executes remote DNS resolution on the proxy (anti-DNS leak), and prevents browser auth prompts.
 */
// Ports & destinations the local bridge is allowed to tunnel to.
const BRIDGE_ALLOWED_PORTS = new Set([
  80, 443, 2052, 2053, 2082, 2083, 2086, 2087, 2095, 2096,
  8000, 8008, 8080, 8081, 8443, 8880, 8888, 9443
]);
const BRIDGE_HANDSHAKE_TIMEOUT_MS = 15000;
const BRIDGE_IDLE_TIMEOUT_MS = 300000;

function isAllowedBridgePort(port) {
  if (rust) return Number.isInteger(port) && port>0 && port<=65535 && rust.bridge_port(port);
  return Number.isInteger(port) && BRIDGE_ALLOWED_PORTS.has(port);
}

function isBlockedIpv4(ip) {
  const parts = String(ip || '').split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 Loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 Link-local / Cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 IETF protocol assignments
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 Benchmarking
  if (a >= 224) return true; // Multicast & Reserved (224.0.0.0/4+)
  return false;
}

function isBlockedDestinationHost(host) {
  if (!host || typeof host !== 'string') return true;
  const h = host.trim().replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
  if (!h || /[\r\n\x00-\x1f\s@]/.test(h)) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h === '0.0.0.0' || h === '::' || h === '::1' || h === 'metadata' || h === 'metadata.google.internal') {
    return true;
  }
  if (h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.arpa')) return true;
  // Block non-canonical integer / hex / octal IPv4 representations (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
  if (/^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h)) return true;
  if (/^[0-9a-fx.]+$/i.test(h) && net.isIP(h) === 0 && h.split('.').every((seg) => /^(0[0-7]+|0x[0-9a-f]+|\d+)$/i.test(seg))) {
    return true;
  }
  const ipKind = net.isIP(h);
  if (ipKind === 4) {
    return isBlockedIpv4(h);
  }
  if (ipKind === 6) {
    if (h === '::' || h === '::1') return true;
    // Dotted IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:169.254.169.254)
    if (h.startsWith('::ffff:')) {
      const rest = h.slice(7);
      if (net.isIP(rest) === 4) return isBlockedIpv4(rest);
      const hexParts = rest.split(':');
      if (hexParts.length === 2 && /^[0-9a-f]{1,4}$/.test(hexParts[0]) && /^[0-9a-f]{1,4}$/.test(hexParts[1])) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        const mappedV4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpv4(mappedV4);
      }
    }
    const clean6 = h.split('%')[0];
    if (/^(fc|fd|fe[89ab]|ff)/i.test(clean6)) return true; // ULA fc00::/7, Link-local fe80::/10, Multicast ff00::/8
    if (/^(0{1,4}:){7}0{0,3}[01]$/.test(clean6)) return true;
  }
  return false;
}

function isAllowedBridgeTarget(host, port) {
  return isAllowedBridgePort(port) && !isBlockedDestinationHost(host);
}

// Validate proxy bridge targets strictly with static SSRF checks (no local dns.lookup)
// so DNS resolves exclusively on the remote proxy and ISP DNS sinkholes cannot block domains.
function validateBridgeTargetAsync(host, port) {
  return Promise.resolve(isAllowedBridgeTarget(host, port));
}

function parseConnectTarget(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str || /[\r\n\x00-\x1f]/.test(str)) return null;
  if (str.startsWith('[')) {
    const endBracket = str.indexOf(']:');
    if (endBracket === -1) return null;
    const host = str.slice(1, endBracket);
    const port = parseInt(str.slice(endBracket + 2), 10);
    return { host, port, rawHostPort: `[${host}]:${port}` };
  }
  const lastColon = str.lastIndexOf(':');
  if (lastColon === -1) return { host: str, port: 443, rawHostPort: `${str}:443` };
  const host = str.slice(0, lastColon);
  const port = parseInt(str.slice(lastColon + 1), 10);
  return { host, port, rawHostPort: `${host}:${port}` };
}

// A capped profile without an upstream proxy needs a direct route. Validate
// the resolved IP and connect to that exact IP, without a second DNS lookup.
async function directAddress(host, port) {
  const name = host.replace(/^\[|\]$/g, '');
  if (!isAllowedBridgeTarget(name,port)) throw new Error('BLOCKED');
  const entries = await dns.promises.lookup(name,{all:true});
  const valid = entries.filter(({address}) => net.isIP(address) && !isBlockedDestinationHost(address));
  const selected = valid.find(({family}) => family === 4) || valid[0];
  if (!selected) throw new Error('BLOCKED');
  return selected.address;
}

async function directConnect(target,client,head,track) {
  let socket;
  const failed = () => {
    if (socket) socket.destroy();
    if (!client.destroyed) client.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
  };
  try {
    const address = await directAddress(target.host,target.port);
    if (client.destroyed) return;
    socket = net.connect(target.port,address);
    track(socket);
    socket.once('error',failed);
    socket.setTimeout(BRIDGE_HANDSHAKE_TIMEOUT_MS,failed);
    client.once('close',()=>socket.destroy());
    socket.once('connect',()=>{
      socket.removeListener('timeout',failed);
      socket.removeListener('error',failed);
      socket.on('error',()=>client.destroy());
      socket.setTimeout(BRIDGE_IDLE_TIMEOUT_MS,()=>socket.destroy());
      socket.once('close',()=>client.end());
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) socket.write(head);
      client.pipe(socket);
      socket.pipe(client);
    });
  } catch { failed(); }
}

async function profileBridge(upstream, limits, resolveProxy) {
  const rates = cleanBandwidth(limits);
  const limited = !!(rates.download || rates.upload);
  if (!upstream && !limited) return null;
  if (!upstream && !resolveProxy && session?.defaultSession) {
    resolveProxy = url => session.defaultSession.resolveProxy(url);
  }
  const route = await createProxyBridge(upstream, resolveProxy);
  if (!limited) return route;
  try {
    const relay = await startRelay(route.port,rates);
    return {port:relay.port,close(){relay.close();route.close();}};
  } catch {
    route.close();
    throw new Error('BANDWIDTH_UNAVAILABLE');
  }
}

// The browser points at our relay, so it can no longer select the Windows
// proxy itself. Resolve the original destination in the manager's unmodified
// session. Never trust a proxy address supplied by the client request.
async function systemRoute(url, resolveProxy) {
  const answer = await resolveProxy(url);
  const first = answer.split(';',1)[0].trim();
  if (first === 'DIRECT') return null;
  const match = /^(PROXY|HTTP|SOCKS5)\s+(\[[0-9a-f:]+\]|[a-z0-9_.-]+):(\d{1,5})$/i.exec(first);
  if (!match || +match[3]<1 || +match[3]>65535) throw new Error('UNSUPPORTED_PROXY');
  return {
    type:match[1].toUpperCase()==='SOCKS5' ? 'socks5' : 'http',
    host:match[2].replace(/^\[|\]$/g,''),
    port:Number(match[3])
  };
}

function createProxyBridge(configured, resolveProxy) {
  return new Promise((resolve, reject) => {
    const bridgeToken = crypto.randomBytes(24).toString('base64');

    // Track every socket so close() can tear down live tunnels too.
    const sockets = new Set();
    const track = (s) => {
      if (!s) return;
      sockets.add(s);
      const untrack = () => { sockets.delete(s); };
      s.on('close', untrack);
      s.on('error', untrack);
    };

    const server = http.createServer((req, res) => {
      track(req.socket);
      if (!req.socket || !isLocalAddress(req.socket.remoteAddress)) {
        if (req.socket) req.socket.destroy();
        return;
      }
      let parsed;
      try {
        parsed = new URL(req.url);
      } catch {
        if (!res.headersSent && !res.writableEnded) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Bad Request');
        }
        return;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        if (!res.headersSent && !res.writableEnded) {
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          res.end('Forbidden');
        }
        return;
      }
      const targetPort = parseInt(parsed.port, 10) || (parsed.protocol === 'https:' ? 443 : 80);
      validateBridgeTargetAsync(parsed.hostname, targetPort).then(async (allowed) => {
        if (!allowed) {
          if (!res.headersSent && !res.writableEnded) {
            res.writeHead(403, { 'Content-Type': 'text/plain' });
            res.end('Forbidden');
          }
          return;
        }
        if (!configured && (parsed.protocol !== 'http:' || parsed.username || parsed.password)) {
          res.writeHead(400).end();
          return;
        }
        let upstream = configured;
        if (!upstream && resolveProxy) {
          try { upstream = await systemRoute(parsed.href,resolveProxy); }
          catch {
            if (!res.destroyed && !res.headersSent) res.writeHead(502).end();
            return;
          }
          if (res.destroyed) return;
        }
        if (!upstream) {
          directAddress(parsed.hostname,targetPort).then(host=>{
            if (!res.destroyed) handleBridgeHttpDirect(req,res,{host,port:targetPort},parsed,track);
          }).catch(()=>{ if (!res.headersSent && !res.destroyed) res.writeHead(502).end(); });
        } else if (upstream.type === 'socks5') {
          handleBridgeSocks5Http(req, res, parsed, targetPort, upstream, track);
        } else {
          handleBridgeHttpDirect(req, res, upstream);
        }
      });
    });

    server.on('connect', (req, clientSocket, head) => {
      track(clientSocket);
      if (!clientSocket || !isLocalAddress(clientSocket.remoteAddress)) {
        if (clientSocket) clientSocket.destroy();
        return;
      }
      const target = parseConnectTarget(req.url);
      if (!target) {
        try {
          clientSocket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
          clientSocket.end();
        } catch { }
        return;
      }
      validateBridgeTargetAsync(target.host, target.port).then(async (allowed) => {
        if (!allowed) {
          try {
            if (!clientSocket.destroyed) {
              clientSocket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
              clientSocket.end();
            }
          } catch { }
          return;
        }
        if (clientSocket.destroyed) return;
        let upstream = configured;
        if (!upstream && resolveProxy) {
          try { upstream = await systemRoute('https://'+target.rawHostPort+'/',resolveProxy); }
          catch {
            if (!clientSocket.destroyed) clientSocket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
            return;
          }
          if (clientSocket.destroyed) return;
        }
        if (!upstream) {
          directConnect(target,clientSocket,head,track);
        } else if (upstream.type === 'socks5') {
          handleBridgeSocks5Connect(target, clientSocket, head, upstream, track);
        } else {
          handleBridgeHttpConnect(target, clientSocket, head, upstream, track);
        }
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        server,
        port,
        token: bridgeToken,
        close: () => {
          try { server.close(); } catch { }
          for (const s of sockets) {
            try { s.destroy(); } catch { }
          }
          sockets.clear();
        }
      });
    });

    server.on('error', reject);
  });
}

function ipv6ToBuffer(ip) {
  const halves = ip.split('::');
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves.length > 1 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;
  const full = [...left, ...new Array(missing).fill('0'), ...right];
  if (full.length !== 8) return null;
  const buf = Buffer.alloc(16);
  for (let i = 0; i < 8; i++) {
    const v = parseInt(full[i], 16);
    if (Number.isNaN(v)) return null;
    buf.writeUInt16BE(v, i * 2);
  }
  return buf;
}

function sendBridgeSocks5Connect(socket, host, port) {
  const cleanHost = String(host || '').replace(/^\[|\]$/g, '');
  const ipKind = net.isIP(cleanHost);
  if (ipKind === 4) {
    const parts = cleanHost.split('.').map(Number);
    socket.write(Buffer.concat([
      Buffer.from([0x05, 0x01, 0x00, 0x01, ...parts]),
      Buffer.from([(port >> 8) & 0xff, port & 0xff])
    ]));
    return true;
  }
  if (ipKind === 6) {
    const ipBuf = ipv6ToBuffer(cleanHost);
    if (ipBuf) {
      socket.write(Buffer.concat([
        Buffer.from([0x05, 0x01, 0x00, 0x04]),
        ipBuf,
        Buffer.from([(port >> 8) & 0xff, port & 0xff])
      ]));
      return true;
    }
  }
  const hostBuf = Buffer.from(cleanHost, 'utf8');
  if (!hostBuf.length || hostBuf.length > 255) {
    socket.destroy();
    return false;
  }
  socket.write(Buffer.concat([
    Buffer.from([0x05, 0x01, 0x00, 0x03, hostBuf.length]),
    hostBuf,
    Buffer.from([(port >> 8) & 0xff, port & 0xff])
  ]));
  return true;
}

function connectBridgeSocks5Tunnel(upstream, targetHost, targetPort) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err, sock) => {
      if (settled) return;
      settled = true;
      try { if (sock) sock.destroy(); } catch { }
      reject(err);
    };

    const socket = net.connect(upstream.port, upstream.host, () => {
      const hasAuth = !!(upstream.username || upstream.password);
      socket.write(hasAuth ? Buffer.from([0x05, 0x02, 0x00, 0x02]) : Buffer.from([0x05, 0x01, 0x00]));
    });

    const onHandshakeTimeout = () => {
      fail(new Error('SOCKS5 connection timeout'), socket);
    };
    socket.setTimeout(BRIDGE_HANDSHAKE_TIMEOUT_MS);
    socket.on('timeout', onHandshakeTimeout);

    let stage = 'greeting';
    let buf = Buffer.alloc(0);

    function onData(chunk) {
      try {
        buf = Buffer.concat([buf, chunk]);
        if (buf.length > 8192) {
          return fail(new Error('SOCKS5 handshake response too large'), socket);
        }

        if (stage === 'greeting') {
          if (buf.length < 2) return;
          const ver = buf[0];
          const method = buf[1];
          buf = buf.subarray(2);
          if (ver !== 0x05) {
            return fail(new Error('Invalid SOCKS5 version from upstream'), socket);
          }
          if (method === 0x02) {
            const u = Buffer.from(upstream.username || '', 'utf8');
            const p = Buffer.from(upstream.password || '', 'utf8');
            if (u.length > 255 || p.length > 255) {
              return fail(new Error('SOCKS5 credentials exceed 255 bytes'), socket);
            }
            stage = 'auth';
            socket.write(Buffer.concat([
              Buffer.from([0x01, u.length]),
              u,
              Buffer.from([p.length]),
              p
            ]));
            if (buf.length === 0) return;
          } else if (method === 0xFF) {
            return fail(new Error('SOCKS5 proxy rejected authentication'), socket);
          } else if (method === 0x00) {
            stage = 'connect';
            if (!sendBridgeSocks5Connect(socket, targetHost, targetPort)) {
              return fail(new Error('Invalid SOCKS5 target host'), socket);
            }
            if (buf.length === 0) return;
          } else {
            return fail(new Error('Unsupported SOCKS5 auth method: ' + method), socket);
          }
        }

        if (stage === 'auth') {
          if (buf.length < 2) return;
          const status = buf[1];
          buf = buf.subarray(2);
          if (status !== 0x00) {
            return fail(new Error('SOCKS5 username/password rejected'), socket);
          }
          stage = 'connect';
          if (!sendBridgeSocks5Connect(socket, targetHost, targetPort)) {
            return fail(new Error('Invalid SOCKS5 target host'), socket);
          }
          if (buf.length === 0) return;
        }

        if (stage === 'connect') {
          if (buf.length < 4) return;
          if (buf[0] !== 0x05) {
            return fail(new Error('Invalid SOCKS5 connect reply version'), socket);
          }
          if (buf[1] !== 0x00) {
            return fail(new Error('SOCKS5 connect error: ' + buf[1]), socket);
          }
          const atyp = buf[3];
          let replyLen = 0;
          if (atyp === 0x01) replyLen = 10;
          else if (atyp === 0x04) replyLen = 22;
          else if (atyp === 0x03) {
            if (buf.length < 5) return;
            replyLen = 4 + 1 + buf[4] + 2;
          } else {
            return fail(new Error('Invalid SOCKS5 ATYP: ' + atyp), socket);
          }
          if (buf.length < replyLen) return;

          const extra = buf.subarray(replyLen);
          buf = Buffer.alloc(0);

          socket.removeListener('data', onData);
          socket.removeListener('timeout', onHandshakeTimeout);
          socket.setTimeout(BRIDGE_IDLE_TIMEOUT_MS);
          socket.on('timeout', () => { try { socket.destroy(); } catch { } });
          if (extra.length > 0) {
            socket.unshift(extra);
          }
          settled = true;
          resolve(socket);
        }
      } catch (err) {
        fail(err, socket);
      }
    }

    socket.on('data', onData);
    socket.on('error', (err) => fail(err, socket));
    socket.on('close', () => {
      if (!settled) fail(new Error('SOCKS5 connection closed during handshake'), socket);
    });
  });
}

function handleBridgeSocks5Connect(target, clientSocket, head, upstream, track) {
  connectBridgeSocks5Tunnel(upstream, target.host, target.port)
    .then((tunnelSocket) => {
      if (track) track(tunnelSocket);
      if (clientSocket.destroyed) {
        tunnelSocket.destroy();
        return;
      }
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head && head.length) tunnelSocket.write(head);
      tunnelSocket.pipe(clientSocket);
      clientSocket.pipe(tunnelSocket);
      tunnelSocket.on('error', () => { try { clientSocket.destroy(); } catch { } });
      clientSocket.on('error', () => { try { tunnelSocket.destroy(); } catch { } });
    })
    .catch(() => {
      try {
        if (!clientSocket.destroyed) {
          clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
          clientSocket.end();
        }
      } catch { }
    });
}

function writeSanitizedUpstreamHeaders(tunnelSocket, req) {
  if (Array.isArray(req.rawHeaders) && req.rawHeaders.length >= 2) {
    for (let i = 0; i < req.rawHeaders.length - 1; i += 2) {
      const k = String(req.rawHeaders[i] || '').replace(/[\r\n]/g, '');
      const v = String(req.rawHeaders[i + 1] || '').replace(/[\r\n]/g, '');
      if (k && !/^proxy-/i.test(k)) {
        tunnelSocket.write(`${k}: ${v}\r\n`);
      }
    }
    return;
  }
  for (const h in req.headers) {
    if (/^proxy-/i.test(h)) continue;
    const val = req.headers[h];
    if (Array.isArray(val)) {
      for (const item of val) {
        tunnelSocket.write(`${h}: ${String(item).replace(/[\r\n]/g, '')}\r\n`);
      }
    } else if (val !== undefined) {
      tunnelSocket.write(`${h}: ${String(val).replace(/[\r\n]/g, '')}\r\n`);
    }
  }
}

function handleBridgeSocks5Http(req, res, parsed, targetPort, upstream, track) {
  connectBridgeSocks5Tunnel(upstream, parsed.hostname, targetPort)
    .then((tunnelSocket) => {
      if (track) track(tunnelSocket);
      const reqPath = (parsed.pathname || '/') + (parsed.search || '');
      tunnelSocket.write(`${req.method} ${reqPath} HTTP/1.1\r\n`);
      writeSanitizedUpstreamHeaders(tunnelSocket, req);
      tunnelSocket.write('\r\n');
      req.pipe(tunnelSocket);
      tunnelSocket.pipe(res);
      tunnelSocket.on('error', () => { try { res.destroy(); } catch { } });
      res.on('error', () => { try { tunnelSocket.destroy(); } catch { } });
    })
    .catch(() => {
      if (!res.headersSent && !res.writableEnded) {
        res.writeHead(502, { 'Content-Type': 'text/plain' });
        res.end('Bad Gateway');
      } else {
        try { res.destroy(); } catch { }
      }
    });
}

function handleBridgeHttpConnect(target, clientSocket, head, upstream, track) {
  let established = false;
  const upstreamSocket = net.connect(upstream.port, upstream.host, () => {
    let connectReq = `CONNECT ${target.rawHostPort} HTTP/1.1\r\nHost: ${target.rawHostPort}\r\n`;
    if (upstream.username || upstream.password) {
      const auth = Buffer.from(`${upstream.username || ''}:${upstream.password || ''}`).toString('base64');
      connectReq += `Proxy-Authorization: Basic ${auth}\r\n`;
    }
    connectReq += 'Proxy-Connection: Keep-Alive\r\n\r\n';
    upstreamSocket.write(connectReq);
  });
  if (track) track(upstreamSocket);

  const onHandshakeTimeout = () => {
    try { upstreamSocket.destroy(); } catch { }
    try { clientSocket.destroy(); } catch { }
  };
  upstreamSocket.setTimeout(BRIDGE_HANDSHAKE_TIMEOUT_MS);
  upstreamSocket.on('timeout', onHandshakeTimeout);

  let headerBuf = Buffer.alloc(0);
  function onUpstreamData(chunk) {
    headerBuf = Buffer.concat([headerBuf, chunk]);
    const headerEnd = headerBuf.indexOf('\r\n\r\n');
    if (headerEnd === -1) {
      if (headerBuf.length > 16384) {
        upstreamSocket.removeListener('data', onUpstreamData);
        try {
          if (!clientSocket.destroyed) {
            clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
            clientSocket.end();
          }
        } catch { }
        upstreamSocket.destroy();
      }
      return;
    }

    upstreamSocket.removeListener('data', onUpstreamData);
    upstreamSocket.removeListener('timeout', onHandshakeTimeout);

    const headerStr = headerBuf.subarray(0, headerEnd).toString('utf8');
    const statusLine = headerStr.split('\r\n')[0] || '';
    const extra = headerBuf.subarray(headerEnd + 4);

    if (/^HTTP\/\d(?:\.\d)? 2\d\d(?: |$)/.test(statusLine)) {
      established = true;
      upstreamSocket.setTimeout(BRIDGE_IDLE_TIMEOUT_MS);
      upstreamSocket.on('timeout', () => { try { upstreamSocket.destroy(); } catch { } });
      if (clientSocket.destroyed) {
        upstreamSocket.destroy();
        return;
      }
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head && head.length) upstreamSocket.write(head);
      if (extra.length > 0) clientSocket.write(extra);
      upstreamSocket.pipe(clientSocket);
      clientSocket.pipe(upstreamSocket);
    } else {
      try {
        if (!clientSocket.destroyed) {
          clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
          clientSocket.end();
        }
      } catch { }
      upstreamSocket.destroy();
    }
  }

  upstreamSocket.on('data', onUpstreamData);
  upstreamSocket.on('error', () => {
    if (!established && !clientSocket.destroyed) {
      try {
        clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
        clientSocket.end();
      } catch { }
    } else {
      try { clientSocket.destroy(); } catch { }
    }
  });
  clientSocket.on('error', () => { try { upstreamSocket.destroy(); } catch { } });
}

function handleBridgeHttpDirect(req, res, upstream, direct, track) {
  const headers = Object.assign({}, req.headers);
  delete headers['proxy-authorization'];
  delete headers['Proxy-Authorization'];
  delete headers['proxy-connection'];
  if (upstream.username || upstream.password) {
    headers['Proxy-Authorization'] = 'Basic ' + Buffer.from(`${upstream.username || ''}:${upstream.password || ''}`).toString('base64');
  }

  if (direct) headers.host = direct.host;
  const opt = {
    host: upstream.host,
    port: upstream.port,
    ...(direct ? {agent:false} : {}),
    path: direct ? direct.pathname + direct.search : req.url,
    method: req.method,
    headers: headers,
    timeout: 30000
  };

  const proxyReq = http.request(opt, (proxyRes) => {
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
    }
    proxyRes.pipe(res);
  });

  if (track) proxyReq.once('socket',track);
  proxyReq.on('timeout', () => {
    try { proxyReq.destroy(); } catch { }
    if (!res.headersSent && !res.writableEnded) {
      try {
        res.writeHead(504, { 'Content-Type': 'text/plain' });
        res.end('Gateway Timeout');
      } catch { }
    } else {
      try { res.destroy(); } catch { }
    }
  });

  proxyReq.on('error', () => {
    if (!res.headersSent && !res.writableEnded) {
      try {
        res.writeHead(502, { 'Content-Type': 'text/plain' });
        res.end('Bad Gateway');
      } catch { }
    } else {
      try { res.destroy(); } catch { }
    }
  });

  req.on('aborted', () => { try { proxyReq.destroy(); } catch { } });
  res.on('close', () => { if (!res.writableEnded) try { proxyReq.destroy(); } catch { } });

  req.pipe(proxyReq);
}

function cleanupLaunch(token) {
  const rec = running.get(token);
  if (!rec) return;
  running.delete(token);
  if (rec.bridge && typeof rec.bridge.close === 'function') {
    try { rec.bridge.close(); } catch { }
  }
  broadcastRunning();
  if (rec.isEphemeral) {
    safeRmSessionDirAsync(rec.dir);
  }
}

const startingProfiles = new Set();
async function launchProfile(profile) {
  const id = profile?.id;
  if (startingProfiles.has(id)) return {ok:false,error:'ALREADY_RUNNING'};
  startingProfiles.add(id);
  try { return await launchProfileOnce(profile); }
  finally { startingProfiles.delete(id); }
}

async function launchProfileOnce(profile) {
  const browsers = discoverBrowsers();
  const chosenEngine = browsers[0] || null;
  if (!chosenEngine) return { ok: false, error: 'NO_BROWSER' };
  if (!profile || typeof profile !== 'object') return { ok: false, error: 'INVALID_PROFILE' };
  if (!isValidProfileId(profile.id)) return { ok: false, error: 'INVALID_ID' };
  // Prevent concurrent launches of the same profile: two Chromium instances
  // sharing one --user-data-dir corrupt the profile's databases.
  if (runningSnapshot().counts[profile.id] > 0) return { ok: false, error: 'ALREADY_RUNNING' };
  const bin = chosenEngine.path;
  const jozmozIcon = resolveJozmozIconPath();
  if (chosenEngine.isDownloadedChromium) {
    applyIconToChromiumExe(bin);
  }
  const engineInfo = {
    major: chosenEngine.majorVersion,
    full: chosenEngine.fullVersion,
    kind: 'chromium',
    name: 'jozmoz',
    path: chosenEngine.path,
    isBrave: !!chosenEngine.isBrave
  };

  const isPersistent = profile.saveData !== false;
  const token = crypto.randomUUID();
  const dir = isPersistent
    ? path.join(PROFILES_STORAGE_DIR, profile.id)
    : path.join(SESSIONS_DIR, `session-${profile.id}-${Date.now()}-${token.slice(0, 8)}`);

  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }

  const fp = cleanFingerprint(profile.fingerprint || generateSmartFingerprint());
  const resolvedTz = (fp.timezone && fp.timezone !== 'system') ? fp.timezone : 'America/New_York';

  let langList = ['en-US', 'en'];
  if (fp.language) {
    if (fp.language.startsWith('tr')) langList = ['tr-TR', 'tr', 'en-US', 'en'];
    else if (fp.language.startsWith('fa')) langList = ['fa-IR', 'fa', 'en-US', 'en'];
    else if (fp.language.startsWith('de')) langList = ['de-DE', 'de', 'en-US', 'en'];
    else if (fp.language.startsWith('fr')) langList = ['fr-FR', 'fr', 'en-US', 'en'];
    else if (fp.language.startsWith('ru')) langList = ['ru-RU', 'ru', 'en-US', 'en'];
    else if (fp.language.startsWith('ar')) langList = ['ar-AE', 'ar', 'en-US', 'en'];
  }

  const isMac = fp.os === 'mac' || fp.platform === 'MacIntel';
  const isLinux = fp.os === 'linux' || fp.platform === 'Linux x86_64';
  const isWin10 = fp.os === 'windows10';
  const isCrossPlatform = isMac || isLinux;

  // Create isolated stealth extension inside the session folder
  const extDir = path.join(dir, 'stealth-ext');
  try {
    fs.mkdirSync(extDir, { recursive: true });

    const appIconSrc = jozmozIcon || [
      path.join(__dirname, 'jozmoz.ico'),
      path.join(__dirname, 'assets', 'icon.ico'),
      path.join(__dirname, 'build', 'icon.ico'),
      path.join(__dirname, 'assets', 'icon.png')
    ].find(p => fs.existsSync(p));
    if (appIconSrc) {
      try { fs.copyFileSync(appIconSrc, path.join(extDir, 'icon.ico')); } catch (_) { }
    }

    const osPlatform = isMac ? 'macOS' : (isLinux ? 'Linux' : 'Windows');
    const osLabel = isMac ? 'macOS Sonoma (14.5)' : (isLinux ? 'Linux (Ubuntu 24.04)' : (isWin10 ? 'Windows 10 (Build 19045)' : 'Windows 11 (Build 22631)'));

    // Keep per-profile data in escaped text and attributes, never in executable code.
    const persian = langList[0].startsWith('fa');
    const values = {
      name: profile.name || 'jozmoz',
      lang: persian ? 'fa' : 'en',
      dir: persian ? 'rtl' : 'ltr',
      zone: resolvedTz,
      mode: isPersistent ? 'persistent' : 'ephemeral',
      os: osLabel,
      platform: fp.platform || (isMac ? 'MacIntel' : (isLinux ? 'Linux x86_64' : 'Win32')),
      cores: fp.hardwareConcurrency || 8,
      memory: fp.deviceMemory || 8,
      gpu: fp.webglGpuName || 'NVIDIA GeForce RTX 4070'
    };
    const assetDir = path.join(__dirname, 'assets');
    const template = fs.readFileSync(path.join(assetDir, 'newtab.html'), 'utf8');
    const newtabHtml = template.replace(/{{(\w+)}}/g, (_, key) => escapeHtml(values[key]));
    fs.writeFileSync(path.join(extDir, 'newtab.html'), newtabHtml, 'utf8');
    for (const asset of ['newtab.js', 'theme.css', 'newtab.css', 'night.svg']) {
      fs.copyFileSync(path.join(assetDir, asset), path.join(extDir, asset));
    }

    const captchaSafe = fp.captchaSafe !== false;
    const captchaExcludeMatches = [
      'https://challenges.cloudflare.com/*',
      'https://*.challenges.cloudflare.com/*',
      'https://hcaptcha.com/*',
      'https://*.hcaptcha.com/*',
      'https://newassets.hcaptcha.com/*',
      'https://www.google.com/recaptcha/*',
      'https://www.recaptcha.net/*'
    ];
    const captchaExcludedDomains = ['challenges.cloudflare.com', 'hcaptcha.com', 'recaptcha.net'];
    const contentScriptEntry = {
      matches: ['<all_urls>'],
      js: ['stealth.js'],
      run_at: 'document_start',
      world: 'MAIN',
      all_frames: true,
      match_about_blank: true,
      match_origin_as_fallback: true
    };
    if (captchaSafe && !isCrossPlatform) {
      contentScriptEntry.exclude_matches = captchaExcludeMatches;
    }

    const manifestObj = {
      manifest_version: 3,
      name: 'System Web Helper',
      version: '2.0.0',
      icons: {
        '16': 'icon.ico',
        '48': 'icon.ico',
        '128': 'icon.ico'
      },
      chrome_url_overrides: {
        newtab: 'newtab.html'
      },
      content_scripts: [contentScriptEntry]
    };

    // Set Google Chrome brands & harmonized Client Hints over HTTPS so unbranded
    // Chromium never advertises "Chromium"-only brands or mismatched OS/version hints.
    const rulesPath = path.join(extDir, 'rules.json');
    const brandData = buildChromeBrands(engineInfo.major, engineInfo.full);
    const osVersion = isMac ? '14.5.0' : (isLinux ? '6.8.0' : (isWin10 ? '10.0.0' : '15.0.0'));
    const isArm = isMac && (fp.webglVendor && fp.webglVendor.includes('Apple'));
    const architecture = isArm ? 'arm' : 'x86';
    manifestObj.permissions = ['declarativeNetRequest'];
    // Switching tabs needs no additional access. Titles are opt-in per profile.
    manifestObj.optional_permissions = ['tabs'];
    manifestObj.declarative_net_request = {
      rule_resources: [
        {
          id: 'ruleset_1',
          enabled: true,
          path: 'rules.json'
        }
      ]
    };
    const validResourceTypes = [
      'main_frame', 'sub_frame', 'stylesheet', 'script', 'image',
      'font', 'xmlhttprequest', 'ping', 'media', 'websocket', 'other'
    ];
    const rule1Condition = {
      urlFilter: 'https://*/*',
      resourceTypes: validResourceTypes
    };
    if (captchaSafe && !isCrossPlatform) {
      rule1Condition.excludedRequestDomains = captchaExcludedDomains;
    }
    const headerRules = [
      {
        id: 1,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'sec-ch-ua', operation: 'set', value: brandData.brandsHeader },
            { header: 'sec-ch-ua-mobile', operation: 'set', value: '?0' },
            { header: 'sec-ch-ua-platform', operation: 'set', value: `"${osPlatform}"` }
          ]
        },
        condition: rule1Condition
      }
    ];
    if (isCrossPlatform || isWin10) {
      const rule2Condition = {
        urlFilter: 'https://*/*',
        resourceTypes: validResourceTypes
      };
      if (captchaSafe) {
        rule2Condition.excludedRequestDomains = isCrossPlatform
          ? ['challenges.cloudflare.com']
          : captchaExcludedDomains;
      }
      headerRules.push({
        id: 2,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'sec-ch-ua-platform-version', operation: 'set', value: `"${osVersion}"` },
            { header: 'sec-ch-ua-full-version-list', operation: 'set', value: brandData.fullVersionListHeader },
            { header: 'sec-ch-ua-arch', operation: 'set', value: `"${architecture}"` },
            { header: 'sec-ch-ua-bitness', operation: 'set', value: '"64"' },
            { header: 'sec-ch-ua-model', operation: 'set', value: '""' },
            { header: 'sec-ch-ua-wow64', operation: 'set', value: '?0' }
          ]
        },
        condition: rule2Condition
      });
    } else {
      headerRules.push({
        id: 2,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'sec-ch-ua-full-version-list', operation: 'set', value: brandData.fullVersionListHeader }
          ]
        },
        condition: {
          requestDomains: ['google.com', 'youtube.com'],
          resourceTypes: validResourceTypes
        }
      });
    }
    fs.writeFileSync(rulesPath, JSON.stringify(headerRules, null, 2), 'utf8');

    // Stage pending imported cookies for MV3 hydration if present
    const pendingCookiesFile = path.join(dir, 'cookies.pending.json');
    if (isPersistent && fs.existsSync(pendingCookiesFile)) {
      try {
        const pendingCookies = JSON.parse(fs.readFileSync(pendingCookiesFile, 'utf8'));
        if (Array.isArray(pendingCookies) && pendingCookies.length > 0) {
          manifestObj.permissions.push('cookies');
          manifestObj.host_permissions = ['<all_urls>'];
          manifestObj.background = { service_worker: 'background.js' };
          fs.writeFileSync(path.join(extDir, 'staged-cookies.json'), JSON.stringify(pendingCookies), 'utf8');
          const bgJs = `'use strict';
async function applyStagedCookies() {
  try {
    const resp = await fetch(chrome.runtime.getURL('staged-cookies.json'));
    const cookies = await resp.json();
    if (!Array.isArray(cookies)) return;
    for (const c of cookies) {
      try {
        const domain = String(c.domain || '').replace(/^\\./, '');
        if (!domain || !c.name) continue;
        const scheme = c.secure ? 'https://' : 'http://';
        const url = scheme + domain + (c.path || '/');
        const details = {
          url,
          name: String(c.name),
          value: String(c.value || ''),
          path: String(c.path || '/'),
          secure: Boolean(c.secure),
          httpOnly: Boolean(c.httpOnly)
        };
        if (String(c.domain || '').startsWith('.')) details.domain = String(c.domain);
        if (typeof c.expirationDate === 'number' && c.expirationDate > 0) details.expirationDate = c.expirationDate;
        if (c.sameSite && ['no_restriction', 'lax', 'strict'].includes(c.sameSite)) details.sameSite = c.sameSite;
        await chrome.cookies.set(details);
      } catch (_) {}
    }
  } catch (_) {}
}
chrome.runtime.onStartup.addListener(applyStagedCookies);
chrome.runtime.onInstalled.addListener(applyStagedCookies);
`;
          fs.writeFileSync(path.join(extDir, 'background.js'), bgJs, 'utf8');
          try { fs.rmSync(pendingCookiesFile, { force: true }); } catch (_) { }
        }
      } catch (_) { }
    } else {
      try { fs.rmSync(path.join(extDir, 'staged-cookies.json'), { force: true }); } catch (_) { }
      try { fs.rmSync(path.join(extDir, 'background.js'), { force: true }); } catch (_) { }
    }

    fs.writeFileSync(path.join(extDir, 'manifest.json'), JSON.stringify(manifestObj, null, 2), 'utf8');
    fs.writeFileSync(path.join(extDir, 'stealth.js'), buildStealthScript(fp, engineInfo), 'utf8');
  } catch (err) {
    console.error('Failed to prepare stealth extension:', err);
  }

  const hasProxy = !!(profile.proxy && profile.proxy.enabled && profile.proxy.host && profile.proxy.port);
  const useDoH = !hasProxy && fp.dnsProtection !== false;
  const webrtcPolicy = fp.webrtcPolicy || 'disable_non_proxied_udp';

  // Pre-seed Preferences and Local State safely without overriding existing history/cookies
  try {
    const defaultDir = path.join(dir, 'Default');
    fs.mkdirSync(defaultDir, { recursive: true });

    const prefPath = path.join(defaultDir, 'Preferences');
    let existingPref = {};
    if (isPersistent && fs.existsSync(prefPath)) {
      try { existingPref = JSON.parse(fs.readFileSync(prefPath, 'utf8')); } catch { }
    }

    const existingContentSettings = (existingPref.profile && existingPref.profile.content_settings) || {};
    const existingExceptions = existingContentSettings.exceptions || {};
    const mergedExceptions = Object.assign({}, existingExceptions);
    if (fp.captchaSafe !== false) {
      const challengeOrigins = [
        'https://challenges.cloudflare.com:443,*',
        'https://hcaptcha.com:443,*',
        'https://newassets.hcaptcha.com:443,*',
        'https://www.recaptcha.net:443,*',
        'https://www.google.com:443,*'
      ];
      const ensureChallengeException = (category, settingVal) => {
        const cur = Object.assign({}, mergedExceptions[category]);
        for (const orig of challengeOrigins) {
          cur[orig] = Object.assign({}, cur[orig], { setting: settingVal });
        }
        mergedExceptions[category] = cur;
      };
      ensureChallengeException('shieldsCookiesV3', 1);
      ensureChallengeException('braveShields', 2);
      ensureChallengeException('fingerprintingV2', 1);
    }

    const mergedPref = Object.assign({}, existingPref, {
      profile: Object.assign({}, existingPref.profile, {
        name: profile.name,
        avatar_index: 26,
        using_default_avatar: false,
        cookie_controls_mode: 0,
        exit_type: 'Normal',
        exited_cleanly: true,
        password_manager_leak_detection: false,
        content_settings: Object.assign({}, existingContentSettings, { exceptions: mergedExceptions }),
        default_content_setting_values: Object.assign({}, existingPref.profile && existingPref.profile.default_content_setting_values, { geolocation: 2 })
      }),
      intl: Object.assign({}, existingPref.intl, {
        accept_languages: langList.join(',')
      }),
      browser: Object.assign({}, existingPref.browser, {
        has_seen_welcome_page: true,
        check_default_browser: false
      }),
      credentials_enable_service: false,
      autofill: Object.assign({}, existingPref.autofill, {
        profile_enabled: false,
        credit_card_enabled: false
      }),
      brave: Object.assign({}, existingPref.brave, {
        welcome_page: Object.assign({}, existingPref.brave && existingPref.brave.welcome_page, {
          has_seen: true
        }),
        new_tab_page: Object.assign({}, existingPref.brave && existingPref.brave.new_tab_page, {
          shows_background_image: false,
          shows_sponsored_images: false,
          shows_brave_news: false,
          shows_rewards: false,
          shows_brave_talk: false
        }),
        p3a: { enabled: false, notice_acknowledged: true },
        stats: { reporting_enabled: false },
        brave_ads: { enabled: false, opted_in_to_ads: false },
        today: { opted_in: false, should_show_toolbar_button: false },
        rewards: { enabled: false, show_brave_rewards_button_in_location_bar: false },
        wallet: { show_wallet_icon_on_toolbar: false },
        ai_chat: { show_toolbar_button: false },
        brave_vpn: { show_button: false },
        vpn: { show_button: false }
      }),
      extensions: {
        alerts: {
          initialized: true
        }
      },
      dns_prefetching: { enabled: false },
      net: { network_prediction_options: 2 },
      webrtc: { ip_handling_policy: webrtcPolicy === 'default' ? 'default' : 'disable_non_proxied_udp' }
    });
    fs.writeFileSync(prefPath, JSON.stringify(mergedPref), 'utf8');

    const localStatePath = path.join(dir, 'Local State');
    let existingLocalState = {};
    if (isPersistent && fs.existsSync(localStatePath)) {
      try { existingLocalState = JSON.parse(fs.readFileSync(localStatePath, 'utf8')); } catch { }
    }
    const mergedLocalState = Object.assign({}, existingLocalState, {
      dns_over_https: useDoH ? { mode: 'automatic' } : { mode: 'off' },
      user_experience_metrics: Object.assign({}, existingLocalState.user_experience_metrics, {
        stability: Object.assign({}, existingLocalState.user_experience_metrics && existingLocalState.user_experience_metrics.stability, {
          exited_cleanly: true
        })
      }),
      brave: Object.assign({}, existingLocalState.brave, {
        p3a: { enabled: false, notice_acknowledged: true },
        stats: { reporting_enabled: false }
      })
    });
    fs.writeFileSync(localStatePath, JSON.stringify(mergedLocalState), 'utf8');
  } catch { }

  let bridge = null;

  try {
    bridge = await profileBridge(hasProxy ? profile.proxy : null, profile.bandwidth);
  } catch (err) {
    if (!isPersistent) safeRmSessionDirAsync(dir);
    return { ok: false, error: err.message === 'BANDWIDTH_UNAVAILABLE' ? err.message : 'PROXY_BRIDGE_FAILED' };
  }

  const disabledFeatures = [
    'DisableLoadExtensionCommandLineSwitch',
    'msImplicitSignIn',
    'msAccountManagement',
    'msTokenBroker',
    'msSingleSignOn',
    'msEdgePasswordManager',
    'msEdgeFre',
    'msSmartScreenProtection',
    'msHubs',
    'msPersonalizeWebExperience',
    'Translate',
    'OptimizationHints',
    'MediaRouter',
    'ChromeWhatsNewUI',
    'AutofillServerCommunication',
    'InterestFeedContentSuggestions',
    'PasswordLeakDetection',
    'DefaultBrowserSetting',
    'BraveP3A',
    'BraveP3AConstellation',
    'BraveP3ATypicalJSON',
    'BraveStatsUpdater',
    'BraveAds',
    'BraveRewards',
    'BraveNews',
    'BraveWallet',
    'BraveVPN',
    'BraveAIChat'
  ];
  if (webrtcPolicy !== 'default') {
    disabledFeatures.push('WebRtcHideLocalIpsWithMdns');
  }

  const validExtensions = cleanCustomExtensions(profile.customExtensions, true);
  const allExtensionDirs = [extDir, ...validExtensions];

  const args = [
    ...PRIVATE_FLAGS,
    `--disable-features=${disabledFeatures.join(',')}`,
    `--user-data-dir=${dir}`,
    `--load-extension=${allExtensionDirs.join(',')}`,
    `--app-user-model-id=${JOZMOZ_APP_USER_MODEL_ID}`
  ];
  if (chosenEngine.isBrave) {
    args.push('--disable-brave-update');
  }

  if (webrtcPolicy === 'disable') {
    args.push('--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--enforce-webrtc-ip-permission-check');
  } else if (webrtcPolicy === 'disable_non_proxied_udp') {
    args.push('--force-webrtc-ip-handling-policy=disable_non_proxied_udp');
  }

  if (useDoH) {
    args.push('--enable-features=DnsOverHttps', '--dns-over-https-mode=automatic');
  }

  if (bridge) {
    args.push(`--proxy-server=http://127.0.0.1:${bridge.port}`);
    args.push('--proxy-bypass-list=<-loopback>');
    args.push('--disable-quic');
  }

  if (!isPersistent) {
    args.push('--disk-cache-size=1', '--media-cache-size=1');
  }

  if (isCrossPlatform && fp.userAgent) {
    args.push(`--user-agent=${cleanCliArg(fp.userAgent)}`);
  }
  if (fp.screenWidth && fp.screenHeight) {
    args.push(`--window-size=${parseInt(fp.screenWidth, 10) || 1920},${parseInt(fp.screenHeight, 10) || 1080}`);
  }
  if (fp.language) {
    args.push(`--lang=${cleanCliArg(fp.language)}`);
  }

  const startupUrls = cleanStartupUrls(profile.startupUrls, profile.startupUrl);
  if (startupUrls.length > 0) {
    args.push('--', ...startupUrls);
  } else {
    args.push('--', 'chrome://newtab');
  }

  let child;
  try {
    const spawnEnv = Object.assign({}, process.env, {
      TZ: resolvedTz,
      GOOGLE_API_KEY: 'no',
      GOOGLE_DEFAULT_CLIENT_ID: 'no',
      GOOGLE_DEFAULT_CLIENT_SECRET: 'no'
    });
    delete spawnEnv.HTTP_PROXY;
    delete spawnEnv.HTTPS_PROXY;
    delete spawnEnv.ALL_PROXY;
    delete spawnEnv.http_proxy;
    delete spawnEnv.https_proxy;
    delete spawnEnv.all_proxy;
    child = spawn(bin, args, { stdio: 'ignore', env: spawnEnv });
    ensureJozmozTaskbarShortcut(bin, jozmozIcon);
    if (child && child.pid) {
      applyWindowIconForPid(child.pid, jozmozIcon);
    }
  } catch (err) {
    if (bridge && typeof bridge.close === 'function') {
      try { bridge.close(); } catch { }
    }
    if (!isPersistent) safeRmSessionDirAsync(dir);
    return { ok: false, error: String((err && err.message) || err) };
  }

  running.set(token, { profileId: profile.id, child, dir, isEphemeral: !isPersistent, bridge });
  child.on('error', () => cleanupLaunch(token));
  child.on('exit', () => {
    try { child.pid = null; } catch { }
    cleanupLaunch(token);
  });

  broadcastRunning();
  return { ok: true };
}

function killTree(child, cb) {
  if (!child) {
    if (cb) cb();
    return;
  }
  const alreadyExited = child.exitCode !== null || child.signalCode !== null;
  if (alreadyExited) {
    if (cb) cb();
    return;
  }
  try {
    if (process.platform === 'win32' && typeof child.pid === 'number' && Number.isInteger(child.pid) && child.pid > 0) {
      execFile('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { timeout: 8000, windowsHide: true }, () => {
        if (cb) cb();
      });
      return;
    }
    if (!child.killed) child.kill();
  } catch { }
  if (cb) cb();
}

function stopProfile(profileId) {
  if (!isValidProfileId(profileId)) return 0;
  let stopped = 0;
  for (const [token, rec] of running) {
    if (rec.profileId !== profileId) continue;
    killTree(rec.child);
    stopped++;
    setTimeout(() => cleanupLaunch(token), 1500);
  }
  if (stopped > 0) broadcastRunning();
  return stopped;
}

function stopProfileAsync(profileId) {
  if (!isValidProfileId(profileId)) return Promise.resolve(0);
  const waitList = [];
  for (const [token, rec] of running) {
    if (rec.profileId !== profileId) continue;
    waitList.push(new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        cleanupLaunch(token);
        resolve();
      };
      const timer = setTimeout(finish, 4000);
      if (rec.child && rec.child.exitCode === null && rec.child.signalCode === null) {
        rec.child.once('exit', () => { clearTimeout(timer); finish(); });
        killTree(rec.child, () => {
          setTimeout(() => { clearTimeout(timer); finish(); }, 250);
        });
      } else {
        clearTimeout(timer);
        finish();
      }
    }));
  }
  if (waitList.length === 0) return Promise.resolve(0);
  return Promise.all(waitList).then(() => {
    broadcastRunning();
    return waitList.length;
  });
}

function stopAllSync() {
  for (const [, rec] of running) {
    try {
      if (rec.bridge && typeof rec.bridge.close === 'function') {
        try { rec.bridge.close(); } catch { }
      }
      const child = rec.child;
      if (!child) continue;
      if (child.exitCode !== null || child.signalCode !== null) continue;
      if (process.platform === 'win32' && typeof child.pid === 'number' && Number.isInteger(child.pid) && child.pid > 0) {
        spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { timeout: 8000, windowsHide: true });
      } else {
        try { child.kill('SIGKILL'); } catch { try { child.kill(); } catch { } }
      }
    } catch { }
  }
}

function cleanStaleSessions() {
  try {
    ensureDataDir();
    if (!fs.existsSync(SESSIONS_DIR)) return;
    const activeDirs = new Set();
    for (const rec of running.values()) {
      if (rec && rec.dir) activeDirs.add(path.resolve(rec.dir));
    }
    for (const name of fs.readdirSync(SESSIONS_DIR)) {
      const full = path.join(SESSIONS_DIR, name);
      if (!activeDirs.has(path.resolve(full))) {
        safeRmSessionDir(full);
      }
    }
  } catch { }
}

async function wipeProfile(profileId) {
  if (!isValidProfileId(profileId)) return false;
  await stopProfileAsync(profileId);
  const profiles = loadProfiles();
  const p = profiles.find((x) => x.id === profileId);
  if (p) {
    p.lastLaunched = null;
    saveProfiles(profiles);
  }
  try {
    ensureDataDir();
    const persistentDir = path.join(PROFILES_STORAGE_DIR, profileId);
    if (fs.existsSync(persistentDir)) {
      await safeRmSessionDirAsync(persistentDir);
    }
    if (fs.existsSync(SESSIONS_DIR)) {
      const entries = fs.readdirSync(SESSIONS_DIR);
      for (const name of entries) {
        if (name.startsWith(`session-${profileId}-`)) {
          await safeRmSessionDirAsync(path.join(SESSIONS_DIR, name));
        }
      }
    }
  } catch { }
  broadcastRunning();
  return true;
}

async function wipeAllSessions() {
  stopAllSync();
  await new Promise((r) => setTimeout(r, 300));
  try {
    ensureDataDir();
    if (fs.existsSync(SESSIONS_DIR)) {
      const entries = fs.readdirSync(SESSIONS_DIR);
      for (const name of entries) {
        await safeRmSessionDirAsync(path.join(SESSIONS_DIR, name));
      }
    }
    if (fs.existsSync(PROFILES_STORAGE_DIR)) {
      const entries = fs.readdirSync(PROFILES_STORAGE_DIR);
      for (const name of entries) {
        await safeRmSessionDirAsync(path.join(PROFILES_STORAGE_DIR, name));
      }
    }
  } catch { }
  const profiles = loadProfiles();
  profiles.forEach((p) => { p.lastLaunched = null; });
  saveProfiles(profiles);
  broadcastRunning();
  return true;
}

const MAX_HTTP_BODY = 2 * 1024 * 1024; // 2 MB cap for JSON/text API responses

function fetchText(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('تغییر مسیر بیش از حد'));
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      return reject(new Error('درخواست تنها از طریق پروتکل امن HTTPS مجاز است'));
    }
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        'Accept': 'application/vnd.github.v3+json,application/json,text/plain,*/*'
      },
      timeout: 30000
    };
    const req = https.get(options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, url).href;
        const nextParsed = new URL(nextUrl);
        if (nextParsed.protocol !== 'https:') {
          return reject(new Error('تغییر مسیر به پروتکل غیر امن HTTPS مسدود شد'));
        }
        return resolve(fetchText(nextUrl, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('پاسخ نامعتبر سرور: ' + res.statusCode));
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => {
        data += c;
        if (data.length > MAX_HTTP_BODY) {
          req.destroy(new Error('پاسخ سرور بیش از حد بزرگ است'));
        }
      });
      res.on('end', () => resolve(data));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('اتمام مهلت اتصال')));
    req.on('error', reject);
  });
}

const MAX_DOWNLOAD_BYTES = 450 * 1024 * 1024; // 450 MB safety cap

function downloadFile(url, dest, progressCb, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('تغییر مسیر بیش از حد'));
    try { if (fs.existsSync(dest) && redirects === 0) fs.rmSync(dest, { force: true }); } catch { }
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      return reject(new Error('دانلود تنها از طریق پروتکل امن HTTPS مجاز است'));
    }
    const engineInfo = getActiveEngineVersion();
    const options = {
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: parsed.pathname + parsed.search,
      headers: {
        'User-Agent': buildHarmonizedUserAgent('windows', engineInfo),
        'Accept': '*/*'
      },
      timeout: 45000
    };
    const req = https.get(options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, url).href;
        const nextParsed = new URL(nextUrl);
        if (nextParsed.protocol !== 'https:') {
          return reject(new Error('تغییر مسیر به پروتکل غیر امن HTTPS مسدود شد'));
        }
        return resolve(downloadFile(nextUrl, dest, progressCb, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('دانلود ناموفق بود (کد ' + res.statusCode + ')'));
      }
      const total = parseInt(res.headers['content-length'] || '0', 10);
      if (total > MAX_DOWNLOAD_BYTES) {
        res.destroy();
        return reject(new Error('حجم فایل دانلود بیش از حد مجاز است'));
      }
      let done = 0;
      const ws = fs.createWriteStream(dest);
      const fail = (err) => {
        try { res.destroy(); } catch { }
        try { ws.destroy(); } catch { }
        try { if (fs.existsSync(dest)) fs.rmSync(dest, { force: true }); } catch { }
        reject(err);
      };
      res.on('data', (chunk) => {
        done += chunk.length;
        if (done > MAX_DOWNLOAD_BYTES) {
          return fail(new Error('حجم فایل دانلود بیش از حد مجاز است'));
        }
        if (total > 0) {
          progressCb({ status: 'downloading', percent: Math.round((done / total) * 100) });
        } else {
          const mb = Math.min(95, Math.round(done / (1024 * 1024)));
          progressCb({ status: 'downloading', percent: mb });
        }
      });
      res.on('error', fail);
      ws.on('error', fail);
      ws.on('finish', () => resolve());
      res.pipe(ws);
    });
    req.on('timeout', () => req.destroy(new Error('اتمام مهلت اتصال به سرور دانلود')));
    req.on('error', (err) => {
      try { if (fs.existsSync(dest)) fs.rmSync(dest, { force: true }); } catch { }
      reject(err);
    });
  });
}

function extractZip(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    // Try fast native tar.exe (built into Windows 10/11)
    execFile('tar.exe', ['-xf', zipPath, '-C', destDir], { timeout: 300000 }, (tarErr) => {
      if (!tarErr && fs.existsSync(destDir)) {
        return resolve();
      }
      // Fallback to PowerShell Expand-Archive
      execFile('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`
      ], { timeout: 600000 }, (psErr) => {
        if (psErr) return reject(new Error('استخراج فایل‌ها ناموفق بود: ' + (psErr.message || psErr)));
        resolve();
      });
    });
  });
}

let downloadInProgress = false;

async function downloadChromium(progressCb, force = false) {
  ensureDataDir();
  if (!force && fs.existsSync(CHROMIUM_EXE)) return { ok: true, cached: true };
  if (downloadInProgress) return { ok: false, error: 'ALREADY_DOWNLOADING' };
  downloadInProgress = true;

  const tmpZip = path.join(DATA_DIR, '.chromium-download.zip');
  const tmpDir = path.join(DATA_DIR, '.chromium-extract');
  try {
    progressCb({ status: 'resolving', percent: 0 });
    let version = DEFAULT_CHROME_FULL_VERSION;

    const candidateUrls = [
      'https://download-chromium.appspot.com/dl/Win_x64?type=snapshots'
    ];

    try {
      const releaseJson = await fetchText(UGC_RELEASE_API);
      const releaseData = JSON.parse(releaseJson);
      if (releaseData.tag_name) version = String(releaseData.tag_name).replace(/[\r\n]/g, '').slice(0, 64);
      const x64Assets = (releaseData.assets || []).filter((a) =>
        a && a.name && typeof a.browser_download_url === 'string' && a.browser_download_url.startsWith('https://') &&
        (a.name.endsWith('_windows_x64.zip') || (a.name.includes('x64') && a.name.endsWith('.zip')))
      );
      for (let i = x64Assets.length - 1; i >= 0; i--) {
        candidateUrls.unshift(x64Assets[i].browser_download_url);
      }
    } catch (_) { }

    let downloadSuccess = false;
    let lastError = null;

    for (const url of candidateUrls) {
      try {
        await downloadFile(url, tmpZip, progressCb);
        if (fs.existsSync(tmpZip) && fs.statSync(tmpZip).size > 1000000) {
          downloadSuccess = true;
          break;
        }
      } catch (dlErr) {
        lastError = dlErr;
        try { if (fs.existsSync(tmpZip)) fs.rmSync(tmpZip, { force: true }); } catch (_) { }
      }
    }

    if (!downloadSuccess) {
      throw lastError || new Error('امکان برقراری ارتباط با سرورهای دانلود وجود نداشت. لطفاً اتصال اینترنت یا فیلترشکن را بررسی کنید.');
    }

    progressCb({ status: 'extracting', percent: 100 });
    try { if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { }
    fs.mkdirSync(tmpDir, { recursive: true });
    await extractZip(tmpZip, tmpDir);

    function findChromeDir(base) {
      if (!fs.existsSync(base)) return null;
      if (fs.existsSync(path.join(base, 'chrome.exe'))) return base;
      try {
        const entries = fs.readdirSync(base);
        for (const e of entries) {
          const full = path.join(base, e);
          try {
            if (fs.statSync(full).isDirectory()) {
              const found = findChromeDir(full);
              if (found) return found;
            }
          } catch { }
        }
      } catch { }
      return null;
    }

    const inner = findChromeDir(tmpDir);
    if (!inner) throw new Error('فایل اجرایی کرومیوم در بسته دانلودشده پیدا نشد');
    const resolvedInner = path.resolve(inner);
    const resolvedTmpDir = path.resolve(tmpDir);
    if (!resolvedInner.startsWith(resolvedTmpDir + path.sep) && resolvedInner !== resolvedTmpDir) {
      throw new Error('مسیر فایل‌های استخراج‌شده نامعتبر است');
    }

    try { if (fs.existsSync(CHROMIUM_DIR)) fs.rmSync(CHROMIUM_DIR, { recursive: true, force: true }); } catch { }
    try {
      fs.renameSync(inner, CHROMIUM_DIR);
    } catch (_) {
      fs.cpSync(inner, CHROMIUM_DIR, { recursive: true, force: true });
    }
    if (version) {
      try { fs.writeFileSync(CHROMIUM_VERSION_FILE, version, 'utf8'); } catch { }
    }
    if (!fs.existsSync(CHROMIUM_EXE)) throw new Error('نصب کرومیوم ناقص ماند');
    applyIconToChromiumExe(CHROMIUM_EXE);
    _binaryVersionCache.delete(CHROMIUM_EXE);
    return { ok: true, version };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  } finally {
    downloadInProgress = false;
    try { if (fs.existsSync(tmpZip)) fs.rmSync(tmpZip, { force: true }); } catch { }
    try { if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { }
  }
}

function isTrustedAppWebContents(wc) {
  try {
    if (!wc || !mainWindow || mainWindow.isDestroyed()) return false;
    if (wc !== mainWindow.webContents) return false;
    return isWorkspaceUrl(wc.getURL());
  } catch {
    return false;
  }
}

function isAllowedSessionPermission(permission, webContents) {
  return permission === 'clipboard-sanitized-write' && isTrustedAppWebContents(webContents) && !isVaultLocked();
}

function createWindow() {
  const jozmozIcon = resolveJozmozIconPath();
  const assetPngCandidate = path.join(__dirname, 'assets', 'icon.png');
  const pngCandidate = path.join(__dirname, 'build', 'icon.png');
  const rootIconCandidate = path.join(__dirname, 'icon.ico');
  let appIcon = jozmozIcon;
  if (!appIcon) {
    if (fs.existsSync(assetPngCandidate)) appIcon = assetPngCandidate;
    else if (fs.existsSync(pngCandidate)) appIcon = pngCandidate;
    else if (fs.existsSync(rootIconCandidate)) appIcon = rootIconCandidate;
  }

  const isPackagedApp = Boolean(app && app.isPackaged);
  const win = new BrowserWindow({
    width: 1100,
    height: 780,
    minWidth: 700,
    minHeight: 520,
    autoHideMenuBar: true,
    title: 'jozmoz — Private Browser Pro',
    backgroundColor: '#0c0e12',
    ...(appIcon ? { icon: appIcon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      navigateOnDragDrop: false,
      spellcheck: false,
      devTools: !isPackagedApp
    }
  });

  if (isPackagedApp) {
    win.webContents.on('devtools-opened', () => {
      try { win.webContents.closeDevTools(); } catch { }
    });
  }

  // Apply the same local document boundary to navigation and IPC.
  win.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!isWorkspaceUrl(navigationUrl)) event.preventDefault();
  });

  // Intercept new window requests - open safe external URLs with system browser, deny popups
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!isVaultLocked() && isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Block unauthorized webviews
  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => { if (mainWindow === win) mainWindow = null; });
  return win;
}

if (app && typeof app.requestSingleInstanceLock === 'function') {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
  } else {
    app.on('second-instance', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }
    });

    app.whenReady().then(() => {
      // Permission lockdown in manager process
      if (session && session.defaultSession) {
        session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
          callback(isAllowedSessionPermission(permission, webContents));
        });
        session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
          return isAllowedSessionPermission(permission, webContents);
        });

        // Security headers & CSP enforcement
        session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
          callback({
            responseHeaders: {
              ...details.responseHeaders,
              'Content-Security-Policy': [
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self';"
              ],
              'X-Content-Type-Options': ['nosniff'],
              'X-Frame-Options': ['DENY'],
              'Referrer-Policy': ['no-referrer']
            }
          });
        });
      }

      cleanStaleSessions();
      mainWindow = createWindow();
      try {
        const apiCfg = loadApiConfig();
        if (apiCfg.enabled) {
          apiConfigurationQueue = startAutomationApiServer(apiCfg.port).catch(() => { });
        }
      } catch { }
      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
      });
    });

    app.on('before-quit', () => {
      closeStorageWorker();
      try { stopAllSync(); } catch { }
      try { stopAutomationApiServer(); } catch { }
      cleanStaleSessions();
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') app.quit();
    });
  }
}

/* ==================== Audit Log, Vault, Storage, Cookies & Automation API ==================== */

const MAX_AUDIT_ENTRIES = 500;

function loadAuditLogs() {
  ensureDataDir();
  try {
    if (!fs.existsSync(AUDIT_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(AUDIT_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendAuditLog(action, opts = {}) {
  try {
    ensureDataDir();
    const entries = loadAuditLogs();
    const cleanStr = (v, max) => String(v || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, max);
    const level = ['info', 'warn', 'security'].includes(opts.level) ? opts.level : 'info';
    entries.unshift({
      id: 'aud_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'),
      ts: Date.now(),
      action: cleanStr(action, 80) || 'event',
      targetId: opts.targetId ? cleanStr(opts.targetId, 128) : undefined,
      targetName: opts.targetName ? cleanStr(opts.targetName, 80) : undefined,
      details: opts.details ? cleanStr(opts.details, 240) : undefined,
      level
    });
    if (entries.length > MAX_AUDIT_ENTRIES) entries.length = MAX_AUDIT_ENTRIES;
    writeJsonAtomic(AUDIT_FILE, entries);
  } catch { }
}

function listAuditLogsCore(filter = {}) {
  const f = isPlainObject(filter) ? filter : {};
  let list = loadAuditLogs();
  if (typeof f.profileId === 'string' && f.profileId.trim()) {
    const pid = f.profileId.trim();
    list = list.filter((e) => e && e.targetId === pid);
  }
  if (typeof f.action === 'string' && f.action.trim()) {
    const act = f.action.trim().toLowerCase();
    list = list.filter((e) => e && String(e.action || '').toLowerCase().includes(act));
  }
  const limit = Math.min(MAX_AUDIT_ENTRIES, Math.max(1, parseInt(f.limit, 10) || 100));
  return list.slice(0, limit);
}

function clearAuditLogsCore() {
  ensureDataDir();
  writeJsonAtomic(AUDIT_FILE, []);
  return { ok: true };
}

/* -------------------- Master Password App Lock (Vault) -------------------- */

const vaultSessionState = {
  vaultPath: null,
  unlocked: false,
  failedAttempts: 0,
  lastFailedAt: 0,
  lockoutUntil: 0
};

function syncVaultPathState() {
  ensureDataDir();
  if (vaultSessionState.vaultPath !== VAULT_FILE) {
    vaultSessionState.vaultPath = VAULT_FILE;
    vaultSessionState.unlocked = false;
    vaultSessionState.failedAttempts = 0;
    vaultSessionState.lastFailedAt = 0;
    vaultSessionState.lockoutUntil = 0;
  }
}

const UNREADABLE_VAULT = Symbol('unreadable vault');

function validVaultBytes(value, minBytes) {
  if (typeof value !== 'string') return false;
  const bytes = Buffer.from(value, 'base64');
  return bytes.length >= minBytes && bytes.toString('base64') === value;
}

function readVaultRecord() {
  try {
    syncVaultPathState();
    const parsed = JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8'));
    if (!isPlainObject(parsed) || !validVaultBytes(parsed.salt, 16) || !validVaultBytes(parsed.hash, 32)) {
      throw new Error('Invalid vault record');
    }
    vaultSessionState.failedAttempts = Math.max(0, parseInt(parsed.failedAttempts, 10) || 0);
    vaultSessionState.lockoutUntil = Math.max(0, Number(parsed.lockoutUntil) || 0);
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT' && err.path === VAULT_FILE) return null;
    // Only a missing file is unconfigured. Never update a damaged record or
    // reuse a previously unlocked session after a read failure.
    vaultSessionState.unlocked = false;
    return UNREADABLE_VAULT;
  }
}

function persistVaultFailure(rec) {
  const attempts = Math.max(0, parseInt(rec.failedAttempts, 10) || 0) + 1;
  rec.failedAttempts = attempts;
  rec.lastFailedAt = Date.now();
  if (attempts >= 5) {
    const backoffMs = Math.min(300000, 3000 * Math.pow(2, attempts - 5));
    rec.lockoutUntil = Date.now() + backoffMs;
  } else {
    rec.lockoutUntil = 0;
  }
  rec.updatedAt = Date.now();
  writeJsonAtomic(VAULT_FILE, rec);
  vaultSessionState.failedAttempts = rec.failedAttempts;
  vaultSessionState.lastFailedAt = rec.lastFailedAt;
  vaultSessionState.lockoutUntil = rec.lockoutUntil;
}

function clearVaultFailures(rec) {
  const hadFailures = (rec.failedAttempts || 0) > 0 || (rec.lockoutUntil || 0) > 0;
  rec.failedAttempts = 0;
  rec.lastFailedAt = 0;
  rec.lockoutUntil = 0;
  vaultSessionState.failedAttempts = 0;
  vaultSessionState.lastFailedAt = 0;
  vaultSessionState.lockoutUntil = 0;
  if (hadFailures) {
    rec.updatedAt = Date.now();
    writeJsonAtomic(VAULT_FILE, rec);
  }
}

function isVaultConfigured() {
  return !!readVaultRecord();
}

function isVaultLocked() {
  if (!isVaultConfigured()) return false;
  return !vaultSessionState.unlocked;
}

function verifyScryptPassword(password, record) {
  if (typeof password !== 'string' || !password || !record || !record.salt || !record.hash) return false;
  try {
    const salt = Buffer.from(record.salt, 'base64');
    const expected = Buffer.from(record.hash, 'base64');
    if (salt.length < 16 || expected.length < 32) return false;
    const params = isPlainObject(record.scryptParams) ? record.scryptParams : {};
    const N = Number(params.N) || 16384;
    const r = Number(params.r) || 8;
    const p = Number(params.p) || 1;
    const derived = crypto.scryptSync(password, salt, expected.length, { N, r, p });
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getVaultStatusCore() {
  const rec = readVaultRecord();
  if (rec === UNREADABLE_VAULT) {
    return { configured: true, locked: true, error: 'VAULT_UNREADABLE', failedAttempts: 0, lockoutUntil: 0 };
  }
  const configured = !!rec;
  const lockoutUntil = rec ? Math.max(0, Number(rec.lockoutUntil) || 0) : 0;
  return {
    configured,
    locked: configured ? !vaultSessionState.unlocked : false,
    failedAttempts: rec ? (parseInt(rec.failedAttempts, 10) || 0) : 0,
    lockoutUntil: lockoutUntil > Date.now() ? lockoutUntil : 0
  };
}

function setVaultPasswordCore(password, currentPassword) {
  if (typeof password !== 'string' || password.length < 4 || password.length > 256) {
    return { ok: false, error: 'PASSWORD_TOO_SHORT' };
  }
  const existing = readVaultRecord();
  if (existing === UNREADABLE_VAULT) return { ok: false, error: 'VAULT_UNREADABLE' };
  if (existing) {
    const lockUntil = Number(existing.lockoutUntil) || 0;
    if (lockUntil > Date.now()) {
      return { ok: false, error: 'LOCKED_OUT', retryAfterMs: lockUntil - Date.now() };
    }
    if (!verifyScryptPassword(currentPassword, existing)) {
      persistVaultFailure(existing);
      appendAuditLog('vault.password_change_denied', { level: 'security', details: 'Invalid current password' });
      return { ok: false, error: 'INVALID_CURRENT_PASSWORD' };
    }
  }
  const salt = crypto.randomBytes(32);
  const scryptParams = { N: 16384, r: 8, p: 1 };
  const hash = crypto.scryptSync(password, salt, 64, scryptParams);
  const rec = {
    version: 1,
    salt: salt.toString('base64'),
    hash: hash.toString('base64'),
    scryptParams,
    failedAttempts: 0,
    lastFailedAt: 0,
    lockoutUntil: 0,
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now()
  };
  writeJsonAtomic(VAULT_FILE, rec);
  vaultSessionState.unlocked = true;
  vaultSessionState.failedAttempts = 0;
  vaultSessionState.lastFailedAt = 0;
  vaultSessionState.lockoutUntil = 0;
  appendAuditLog('vault.password_set', { level: 'security' });
  return { ok: true };
}

function unlockVaultCore(password) {
  const rec = readVaultRecord();
  if (rec === UNREADABLE_VAULT) return { ok: false, locked: true, error: 'VAULT_UNREADABLE' };
  if (!rec) {
    vaultSessionState.unlocked = true;
    return { ok: true, locked: false };
  }
  const lockUntil = Number(rec.lockoutUntil) || 0;
  if (lockUntil > Date.now()) {
    return { ok: false, locked: true, error: 'LOCKED_OUT', retryAfterMs: lockUntil - Date.now() };
  }
  if (!verifyScryptPassword(password, rec)) {
    persistVaultFailure(rec);
    appendAuditLog('vault.unlock_failed', { level: 'security', details: `Attempt #${rec.failedAttempts}` });
    if (rec.lockoutUntil > Date.now()) {
      return { ok: false, locked: true, error: 'LOCKED_OUT', retryAfterMs: rec.lockoutUntil - Date.now() };
    }
    return { ok: false, locked: true, error: 'INVALID_PASSWORD' };
  }
  clearVaultFailures(rec);
  vaultSessionState.unlocked = true;
  appendAuditLog('vault.unlocked', { level: 'security' });
  return { ok: true, locked: false };
}

function lockVaultCore() {
  closeStorageWorker();
  if (!isVaultConfigured()) {
    return { ok: false, locked: false, error: 'VAULT_NOT_CONFIGURED' };
  }
  vaultSessionState.unlocked = false;
  appendAuditLog('vault.locked', { level: 'security' });
  return { ok: true, locked: true };
}

function disableVaultCore(currentPassword) {
  const rec = readVaultRecord();
  if (rec === UNREADABLE_VAULT) return { ok: false, error: 'VAULT_UNREADABLE' };
  if (!rec) return { ok: true };
  const lockUntil = Number(rec.lockoutUntil) || 0;
  if (lockUntil > Date.now()) {
    return { ok: false, error: 'LOCKED_OUT', retryAfterMs: lockUntil - Date.now() };
  }
  if (!verifyScryptPassword(currentPassword, rec)) {
    persistVaultFailure(rec);
    appendAuditLog('vault.disable_denied', { level: 'security' });
    return { ok: false, error: 'INVALID_PASSWORD' };
  }
  try {
    fs.rmSync(VAULT_FILE, { force: true });
    if (fs.lstatSync(VAULT_FILE, { throwIfNoEntry: false })) {
      return { ok: false, error: 'VAULT_DISABLE_FAILED' };
    }
  } catch {
    return { ok: false, error: 'VAULT_DISABLE_FAILED' };
  }
  vaultSessionState.unlocked = true;
  vaultSessionState.failedAttempts = 0;
  vaultSessionState.lastFailedAt = 0;
  vaultSessionState.lockoutUntil = 0;
  appendAuditLog('vault.disabled', { level: 'security' });
  return { ok: true };
}

/* -------------------- Encrypted .jozmoz Bundle Export/Import -------------------- */

const BUNDLE_MAGIC = 'JOZMOZ_VAULT_BUNDLE';
const BUNDLE_PBKDF2_ITERATIONS = 210000;

function exportVaultBundleCore(password, options = {}) {
  if (typeof password !== 'string' || password.length < 4 || password.length > 256) {
    return { ok: false, profileCount: 0, proxyCount: 0, error: 'PASSWORD_TOO_SHORT' };
  }
  const opts = isPlainObject(options) ? options : {};
  let profiles = loadProfiles();
  if (Array.isArray(opts.profileIds) && opts.profileIds.length > 0) {
    const idSet = new Set(opts.profileIds.filter((id) => isValidProfileId(id)));
    profiles = profiles.filter((p) => idSet.has(p.id));
  }
  const includeProxies = opts.includeProxies !== false;
  const proxies = includeProxies ? loadProxies() : [];

  const payload = JSON.stringify({
    exportedAt: Date.now(),
    app: 'jozmoz',
    profiles,
    proxies
  });
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(password, salt, BUNDLE_PBKDF2_ITERATIONS, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(payload, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const tag = cipher.getAuthTag();

  const envelope = {
    magic: BUNDLE_MAGIC,
    version: 1,
    kdf: 'pbkdf2-sha256',
    iterations: BUNDLE_PBKDF2_ITERATIONS,
    cipher: 'aes-256-gcm',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted,
    createdAt: Date.now()
  };
  const envelopeStr = JSON.stringify(envelope, null, 2);
  const bundleBase64 = Buffer.from(envelopeStr, 'utf8').toString('base64');

  appendAuditLog('vault.bundle_exported', {
    level: 'security',
    details: `${profiles.length} profiles, ${proxies.length} proxies`
  });

  return {
    ok: true,
    bundleBase64,
    envelopeJson: envelopeStr,
    profileCount: profiles.length,
    proxyCount: proxies.length
  };
}

function validBundleParameters(envelope, saltLength, ivLength, tagLength) {
  if (rust) {
    const n = envelope.iterations;
    return rustText(envelope.kdf) && [n,saltLength,ivLength,tagLength].every(v=>Number.isInteger(v) && v>=0 && v<=0xffffffff) &&
      rust.bundle(envelope.kdf,n,saltLength,ivLength,tagLength);
  }
  return saltLength === 16 && ivLength === 12 && tagLength === 16 &&
    envelope.kdf === 'pbkdf2-sha256' && Number.isInteger(envelope.iterations) &&
    envelope.iterations >= 10000 && envelope.iterations <= 1000000;
}

function importVaultBundleCore(password, bundleInput = {}) {
  if (typeof password !== 'string' || password.length < 4 || password.length > 256) {
    return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'PASSWORD_TOO_SHORT' };
  }
  const inp = isPlainObject(bundleInput) ? bundleInput : {};
  let rawEnvelopeStr = '';
  if (typeof inp.envelopeJson === 'string' && inp.envelopeJson.trim()) {
    rawEnvelopeStr = inp.envelopeJson.trim();
  } else if (typeof inp.bundleBase64 === 'string' && inp.bundleBase64.trim()) {
    const trimmed = inp.bundleBase64.trim();
    if (trimmed.startsWith('{')) {
      rawEnvelopeStr = trimmed;
    } else {
      rawEnvelopeStr = Buffer.from(trimmed, 'base64').toString('utf8');
    }
  } else if (typeof inp.filePath === 'string' && inp.filePath.trim()) {
    const fp = path.resolve(inp.filePath.trim());
    if (!fs.existsSync(fp)) return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'FILE_NOT_FOUND' };
    rawEnvelopeStr = fs.readFileSync(fp, 'utf8');
  } else {
    return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'MISSING_BUNDLE' };
  }

  let envelope;
  try {
    envelope = JSON.parse(rawEnvelopeStr);
  } catch {
    return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'CORRUPT_BUNDLE' };
  }
  if (!isPlainObject(envelope) || envelope.magic !== BUNDLE_MAGIC || envelope.version !== 1 || envelope.cipher !== 'aes-256-gcm') {
    return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'INVALID_BUNDLE_FORMAT' };
  }

  let decryptedJson;
  try {
    const salt = Buffer.from(String(envelope.salt || ''), 'base64');
    const iv = Buffer.from(String(envelope.iv || ''), 'base64');
    const tag = Buffer.from(String(envelope.tag || ''), 'base64');
    if (!validBundleParameters(envelope, salt.length, iv.length, tag.length)) {
      return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'INVALID_BUNDLE_FORMAT' };
    }
    const iterations = envelope.iterations;
    const key = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    let dec = decipher.update(String(envelope.ciphertext || ''), 'base64', 'utf8');
    dec += decipher.final('utf8');
    decryptedJson = JSON.parse(dec);
  } catch {
    appendAuditLog('vault.bundle_import_failed', { level: 'security', details: 'Wrong password or tampered bundle' });
    return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'INVALID_PASSWORD_OR_CORRUPT_BUNDLE' };
  }

  if (!isPlainObject(decryptedJson) || hasProtoKeys(decryptedJson)) {
    return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'CORRUPT_BUNDLE_PAYLOAD' };
  }

  const merge = inp.merge !== false;
  // Check both destinations before writing either, including in replace mode.
  const hasProfiles = Array.isArray(decryptedJson.profiles);
  const hasProxies = Array.isArray(decryptedJson.proxies);
  const currentProfiles = hasProfiles ? loadProfiles() : [];
  const currentProxies = hasProxies ? loadProxies() : [];
  const corruptData = { ok: false, importedProfiles: 0, importedProxies: 0, error: 'DATA_FILE_CORRUPT' };
  if ((hasProfiles && profilesCorrupt) || (hasProxies && proxiesCorrupt)) return corruptData;

  const existingProfiles = merge ? currentProfiles : [];
  const existingIds = new Set(existingProfiles.map((x) => x.id));
  let importedProfiles = 0;

  if (hasProfiles) {
    for (const rawP of decryptedJson.profiles) {
      if (existingProfiles.length >= 200) break;
      if (!isPlainObject(rawP)) continue;
      const cleanP = stripProtoKeys(rawP);
      let pid = isValidProfileId(cleanP.id) ? cleanP.id : ('p' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'));
      if (existingIds.has(pid)) {
        pid = 'p' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
      }
      existingIds.add(pid);
      const startupUrls = cleanStartupUrls(cleanP.startupUrls, cleanP.startupUrl);
      existingProfiles.push({
        id: pid,
        name: cleanName(cleanP.name),
        color: cleanColor(cleanP.color),
        group: cleanGroup(cleanP.group),
        status: cleanStatus(cleanP.status),
        pinned: Boolean(cleanP.pinned),
        startupUrl: startupUrls[0] || '',
        startupUrls,
        customExtensions: cleanCustomExtensions(cleanP.customExtensions, true),
        proxy: cleanProxy(cleanP.proxy),
        fingerprint: cleanFingerprint(cleanP.fingerprint),
        saveData: cleanP.saveData !== false,
        bandwidth: cleanBandwidth(cleanP.bandwidth),
        tags: cleanTags(cleanP.tags),
        notes: cleanNotes(cleanP.notes),
        createdAt: Number(cleanP.createdAt) || Date.now(),
        lastLaunched: null
      });
      importedProfiles++;
    }
  }

  const existingProxies = merge ? currentProxies : [];
  const proxyKeys = new Set(existingProxies.map((pr) => `${pr.type}:${pr.host}:${pr.port}:${pr.username || ''}`));
  let importedProxies = 0;

  if (hasProxies) {
    for (const rawPrx of decryptedJson.proxies) {
      if (existingProxies.length >= 1000) break;
      if (!isPlainObject(rawPrx)) continue;
      const item = cleanSavedProxyItem(stripProtoKeys(rawPrx));
      if (!item) continue;
      const key = `${item.type}:${item.host}:${item.port}:${item.username || ''}`;
      if (proxyKeys.has(key)) continue;
      proxyKeys.add(key);
      existingProxies.push(item);
      importedProxies++;
    }
  }

  // Preserve the original on-disk bytes, including encrypted proxy secrets.
  // A rollback must not replace the backup with the partially imported data.
  let originalProfiles = null;
  let profilesSaved = false;
  try {
    if (hasProfiles) {
      if (hasProxies && fs.lstatSync(PROFILES_FILE, { throwIfNoEntry: false })) {
        originalProfiles = fs.readFileSync(PROFILES_FILE);
      }
      if (!saveProfiles(existingProfiles)) return corruptData;
      profilesSaved = true;
    }
    if (hasProxies && !saveProxies(existingProxies)) throw new Error('DATA_FILE_CORRUPT');
  } catch (err) {
    let error = err.message === 'DATA_FILE_CORRUPT' ? 'DATA_FILE_CORRUPT' : 'IMPORT_WRITE_FAILED';
    if (profilesSaved) {
      try {
        if (originalProfiles === null) fs.unlinkSync(PROFILES_FILE);
        else writeFileAtomic(PROFILES_FILE, originalProfiles);
      } catch {
        error = 'IMPORT_PARTIAL';
      }
    }
    appendAuditLog('vault.bundle_import_failed', { level: 'security', details: error });
    return { ok: false, error, importedProfiles: error === 'IMPORT_PARTIAL' ? importedProfiles : 0, importedProxies: 0 };
  }

  appendAuditLog('vault.bundle_imported', {
    level: 'security',
    details: `Imported ${importedProfiles} profiles, ${importedProxies} proxies`
  });

  return { ok: true, importedProfiles, importedProxies };
}

/* -------------------- Storage, Cache & Cookies Manager -------------------- */

function getDirSizeBytes(targetPath) {
  let total = 0;
  try {
    if (!targetPath || !fs.existsSync(targetPath)) return 0;
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink()) return 0;
    if (stat.isFile()) return stat.size;
    if (!stat.isDirectory()) return 0;
    const entries = fs.readdirSync(targetPath);
    for (const name of entries) {
      total += getDirSizeBytes(path.join(targetPath, name));
    }
  } catch { }
  return total;
}

let storageWorker;
function closeStorageWorker() {
  storageWorker?.close();
  storageWorker = undefined;
}

async function profileStorageInfo(e, id) {
  if (process.env.JOZMOZ_RUST_STORAGE === '0' || process.platform !== 'win32') {
    return getProfileStorageInfoCore(id);
  }
  if (!isValidProfileId(id)) return { ok: false, error: 'INVALID_ID' };
  ensureDataDir();
  const root = PROFILES_STORAGE_DIR;
  const authorized = () => isTrustedSender(e) && !isVaultLocked() && root === PROFILES_STORAGE_DIR;
  if (!storageWorker || storageWorker.closed) {
    storageWorker = require('./storage-worker').createWorker(root);
  }
  const current = storageWorker;
  try {
    const report = await current.info(id);
    if (!authorized() || current !== storageWorker) return { ok: false, error: 'VAULT_LOCKED' };
    return report;
  } catch (err) {
    if (!authorized() || current !== storageWorker) return { ok: false, error: 'VAULT_LOCKED' };
    if (err.message === 'WORKER_UNAVAILABLE' &&
        !fs.lstatSync(root).isSymbolicLink() &&
        isPathContainedInRealRoot(path.join(root, id, 'Default'), root)) {
      return getProfileStorageInfoCore(id);
    }
    return { ok: false, error: 'STORAGE_READ_FAILED' };
  }
}

function getProfileStorageInfoCore(profileId) {
  if (!isValidProfileId(profileId)) return { ok: false, error: 'INVALID_ID' };
  ensureDataDir();
  const profileDir = path.join(PROFILES_STORAGE_DIR, profileId);
  if (!fs.existsSync(profileDir)) {
    return {
      ok: true,
      profileId,
      exists: false,
      totalBytes: 0,
      cacheBytes: 0,
      cookiesBytes: 0,
      extensionsBytes: 0,
      otherBytes: 0
    };
  }
  const cacheDirs = [
    path.join(profileDir, 'Default', 'Cache'),
    path.join(profileDir, 'Default', 'Code Cache'),
    path.join(profileDir, 'Default', 'GPUCache'),
    path.join(profileDir, 'Default', 'Media Cache'),
    path.join(profileDir, 'Default', 'DawnGraphiteCache'),
    path.join(profileDir, 'Default', 'DawnWebGPUCache'),
    path.join(profileDir, 'Default', 'Service Worker', 'CacheStorage'),
    path.join(profileDir, 'GrShaderCache'),
    path.join(profileDir, 'ShaderCache'),
    path.join(profileDir, 'GraphiteDawnCache')
  ];
  const cookieTargets = [
    path.join(profileDir, 'Default', 'Network', 'Cookies'),
    path.join(profileDir, 'Default', 'Network', 'Cookies-journal'),
    path.join(profileDir, 'Default', 'Cookies'),
    path.join(profileDir, 'Default', 'Cookies-journal'),
    path.join(profileDir, 'cookies.staged.json')
  ];
  const extTargets = [
    path.join(profileDir, 'stealth-ext'),
    path.join(profileDir, 'Default', 'Extensions')
  ];

  const totalBytes = getDirSizeBytes(profileDir);
  const cacheBytes = cacheDirs.reduce((acc, d) => acc + getDirSizeBytes(d), 0);
  const cookiesBytes = cookieTargets.reduce((acc, d) => acc + getDirSizeBytes(d), 0);
  const extensionsBytes = extTargets.reduce((acc, d) => acc + getDirSizeBytes(d), 0);
  const otherBytes = Math.max(0, totalBytes - cacheBytes - cookiesBytes - extensionsBytes);

  return {
    ok: true,
    profileId,
    exists: true,
    totalBytes,
    cacheBytes,
    cookiesBytes,
    extensionsBytes,
    otherBytes
  };
}

function clearProfileCacheCore(profileId) {
  if (!isValidProfileId(profileId)) return { ok: false, clearedBytes: 0, error: 'INVALID_ID' };
  if (runningSnapshot().counts[profileId] > 0) {
    return { ok: false, clearedBytes: 0, error: 'PROFILE_RUNNING' };
  }
  ensureDataDir();
  const base = path.join(PROFILES_STORAGE_DIR, profileId, 'Default');
  const blocked = { ok: false, clearedBytes: 0, error: 'SYMLINK_CONTAINMENT_BLOCKED' };
  const targets = [];
  let clearedBytes = 0;
  try {
    // Validate the storage root too. A junction there redirects every child.
    if (fs.lstatSync(PROFILES_STORAGE_DIR).isSymbolicLink()) return blocked;
    for (const name of ['Cache', 'Code Cache', 'GPUCache']) {
      const target = path.join(base, name);
      if (!isPathContainedInRealRoot(target, PROFILES_STORAGE_DIR)) return blocked;
      const stat = fs.lstatSync(target, { throwIfNoEntry: false });
      if (!stat) continue;
      if (!stat.isDirectory() || stat.isSymbolicLink()) return blocked;
      targets.push(target);
    }
    for (const target of targets) {
      const bytes = getDirSizeBytes(target);
      if (!isPathContainedInRealRoot(target, PROFILES_STORAGE_DIR)) {
        return { ...blocked, clearedBytes };
      }
      fs.rmSync(target, { recursive: true, maxRetries: 3, retryDelay: 200 });
      if (fs.lstatSync(target, { throwIfNoEntry: false })) throw new Error('CACHE_REMAINS');
      clearedBytes += bytes;
    }
  } catch {
    return { ok: false, clearedBytes, error: 'CACHE_CLEAR_FAILED' };
  }
  appendAuditLog('profile.clear_cache', { targetId: profileId, details: `Cleared ${clearedBytes} bytes` });
  return { ok: true, clearedBytes };
}

function normalizeCookieRecord(raw) {
  if (!isPlainObject(raw)) return null;
  const name = String(raw.name || '').replace(/[\r\n\x00-\x1f\x7f]/g, '').trim().slice(0, 256);
  const domain = String(raw.domain || raw.host || '').replace(/[\r\n\x00-\x1f\x7f\s]/g, '').trim().slice(0, 255);
  if (!name || !domain || !/^[A-Za-z0-9._-]+$/.test(domain)) return null;
  const value = String(raw.value != null ? raw.value : '').replace(/[\r\n\x00]/g, '').slice(0, 8192);
  let cookiePath = String(raw.path || '/').replace(/[\r\n\x00-\x1f\x7f]/g, '').trim().slice(0, 512) || '/';
  if (!cookiePath.startsWith('/')) cookiePath = '/' + cookiePath;
  const secure = Boolean(raw.secure);
  const httpOnly = Boolean(raw.httpOnly);
  const rawSameSite = String(raw.sameSite || 'lax').toLowerCase();
  const sameSite = ['no_restriction', 'none'].includes(rawSameSite)
    ? 'no_restriction'
    : (rawSameSite === 'strict' ? 'strict' : 'lax');
  let expirationDate = null;
  const rawExp = raw.expirationDate != null ? raw.expirationDate : raw.expires;
  if (typeof rawExp === 'number' && Number.isFinite(rawExp) && rawExp > 0) {
    expirationDate = Math.floor(rawExp);
  } else if (typeof rawExp === 'string' && /^\d+(\.\d+)?$/.test(rawExp.trim()) && Number(rawExp) > 0) {
    expirationDate = Math.floor(Number(rawExp));
  }
  return { domain, name, value, path: cookiePath, secure, httpOnly, sameSite, expirationDate };
}

function parseCookiesInput(rawContent, format = 'auto') {
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    return { ok: false, cookies: [], format: 'unknown', error: 'EMPTY_CONTENT' };
  }
  const trimmed = rawContent.trim();
  const useJson = format === 'json' || (format === 'auto' && (trimmed.startsWith('[') || trimmed.startsWith('{')));

  if (useJson) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : (isPlainObject(parsed) && Array.isArray(parsed.cookies) ? parsed.cookies : null);
      if (!list) return { ok: false, cookies: [], format: 'json', error: 'INVALID_JSON_COOKIES' };
      const cookies = list.slice(0, 5000).map(normalizeCookieRecord).filter(Boolean);
      return { ok: true, cookies, format: 'json' };
    } catch {
      if (format === 'json') return { ok: false, cookies: [], format: 'json', error: 'INVALID_JSON_SYNTAX' };
    }
  }

  // Netscape HTTP Cookie File format
  const cookies = [];
  const lines = trimmed.split(/\r?\n/);
  for (const rawLine of lines) {
    if (cookies.length >= 5000) break;
    const line = rawLine.trim();
    if (!line) continue;
    let httpOnly = false;
    let work = line;
    if (work.startsWith('#HttpOnly_')) {
      httpOnly = true;
      work = work.slice('#HttpOnly_'.length);
    } else if (work.startsWith('#')) {
      continue;
    }
    const cols = work.split('\t');
    if (cols.length < 7) continue;
    const domain = cols[0].trim();
    const cookiePath = cols[2].trim() || '/';
    const secure = cols[3].trim().toUpperCase() === 'TRUE';
    const expiresNum = parseInt(cols[4].trim(), 10);
    const name = cols[5].trim();
    const value = cols.slice(6).join('\t');
    const norm = normalizeCookieRecord({
      domain,
      path: cookiePath,
      secure,
      httpOnly,
      expirationDate: Number.isFinite(expiresNum) && expiresNum > 0 ? expiresNum : null,
      name,
      value
    });
    if (norm) cookies.push(norm);
  }
  if (cookies.length === 0) {
    return { ok: false, cookies: [], format: 'netscape', error: 'NO_VALID_COOKIES_FOUND' };
  }
  return { ok: true, cookies, format: 'netscape' };
}

function serializeCookiesOutput(cookies, format = 'json') {
  const list = Array.isArray(cookies) ? cookies : [];
  const outFormat = format === 'netscape' ? 'netscape' : 'json';
  if (outFormat === 'netscape') {
    const lines = [
      '# Netscape HTTP Cookie File',
      '# Generated by jozmoz Private Browser Pro',
      ''
    ];
    for (const c of list) {
      const domain = (c.httpOnly ? '#HttpOnly_' : '') + c.domain;
      const includeSub = c.domain.startsWith('.') ? 'TRUE' : 'FALSE';
      const sec = c.secure ? 'TRUE' : 'FALSE';
      const exp = (typeof c.expirationDate === 'number' && c.expirationDate > 0) ? Math.floor(c.expirationDate) : 0;
      lines.push([domain, includeSub, c.path || '/', sec, exp, c.name, c.value || ''].join('\t'));
    }
    return lines.join('\n') + '\n';
  }
  return JSON.stringify(list, null, 2);
}

function importProfileCookiesCore(profileId, content, format = 'auto') {
  if (!isValidProfileId(profileId)) return { ok: false, count: 0, error: 'INVALID_ID' };
  const profiles = loadProfiles();
  if (!profiles.some((x) => x.id === profileId)) return { ok: false, count: 0, error: 'NOT_FOUND' };

  const parsed = parseCookiesInput(content, format);
  if (!parsed.ok) return { ok: false, count: 0, format: parsed.format, error: parsed.error };

  ensureDataDir();
  const profileDir = path.join(PROFILES_STORAGE_DIR, profileId);
  fs.mkdirSync(profileDir, { recursive: true });
  writeJsonAtomic(path.join(profileDir, 'cookies.staged.json'), parsed.cookies);
  writeJsonAtomic(path.join(profileDir, 'cookies.pending.json'), parsed.cookies);
  appendAuditLog('profile.import_cookies', {
    targetId: profileId,
    details: `Imported ${parsed.cookies.length} cookies (${parsed.format})`
  });
  return { ok: true, count: parsed.cookies.length, format: parsed.format };
}

function exportProfileCookiesCore(profileId, format = 'json') {
  if (!isValidProfileId(profileId)) return { ok: false, count: 0, content: '', error: 'INVALID_ID' };
  ensureDataDir();
  const profileDir = path.join(PROFILES_STORAGE_DIR, profileId);
  const stagedFile = path.join(profileDir, 'cookies.staged.json');
  let cookies = [];
  let source = 'empty';
  try {
    if (fs.existsSync(stagedFile)) {
      const parsed = JSON.parse(fs.readFileSync(stagedFile, 'utf8'));
      if (Array.isArray(parsed)) {
        cookies = parsed.map(normalizeCookieRecord).filter(Boolean);
        source = 'staged';
      }
    }
  } catch { }
  const outFormat = format === 'netscape' ? 'netscape' : 'json';
  const content = serializeCookiesOutput(cookies, outFormat);
  appendAuditLog('profile.export_cookies', {
    targetId: profileId,
    details: `Exported ${cookies.length} cookies (${outFormat})`
  });
  return { ok: true, format: outFormat, count: cookies.length, content, source };
}

/* -------------------- Bulk Profile Operations -------------------- */

function bulkUpdateProfilesCore(ids, updates) {
  if (!Array.isArray(ids)) return { ok: false, updated: 0, error: 'INVALID_IDS' };
  if (hasProtoKeys(updates)) return { ok: false, updated: 0, error: 'INVALID_PAYLOAD' };
  const idSet = new Set(ids.filter((id) => isValidProfileId(id)));
  if (idSet.size === 0) return { ok: false, updated: 0, error: 'NO_VALID_IDS' };
  const src = isPlainObject(updates) ? stripProtoKeys(updates) : {};
  const profiles = loadProfiles();
  let updated = 0;
  for (const p of profiles) {
    if (!idSet.has(p.id)) continue;
    if (typeof src.group === 'string') p.group = cleanGroup(src.group);
    if (typeof src.status === 'string') p.status = cleanStatus(src.status);
    if ('pinned' in src) p.pinned = Boolean(src.pinned);
    if ('saveData' in src) p.saveData = src.saveData !== false;
    if ('tags' in src) p.tags = cleanTags(src.tags);
    if ('proxy' in src) p.proxy = cleanProxy(src.proxy);
    updated++;
  }
  if (updated > 0) {
    saveProfiles(profiles);
    appendAuditLog('profiles.bulk_update', { details: `Updated ${updated} profiles` });
  }
  return { ok: true, updated, profiles };
}

async function bulkDeleteProfilesCore(ids) {
  if (!Array.isArray(ids)) return { ok: false, deleted: 0, error: 'INVALID_IDS' };
  const validIds = Array.from(new Set(ids.filter((id) => isValidProfileId(id))));
  if (validIds.length === 0) return { ok: false, deleted: 0, error: 'NO_VALID_IDS' };
  const idSet = new Set(validIds);
  for (const pid of validIds) {
    await stopProfileAsync(pid);
  }
  const existing = loadProfiles();
  const remaining = existing.filter((x) => !idSet.has(x.id));
  const deleted = existing.length - remaining.length;
  saveProfiles(remaining);
  for (const pid of validIds) {
    try {
      ensureDataDir();
      const persistent = path.join(PROFILES_STORAGE_DIR, pid);
      if (fs.existsSync(persistent)) await safeRmSessionDirAsync(persistent);
      if (fs.existsSync(SESSIONS_DIR)) {
        for (const name of fs.readdirSync(SESSIONS_DIR)) {
          if (name.startsWith(`session-${pid}-`)) await safeRmSessionDirAsync(path.join(SESSIONS_DIR, name));
        }
      }
      const legacy = path.join(LEGACY_PROFILES_DIR, pid);
      if (fs.existsSync(legacy)) safeRmSessionDir(legacy);
    } catch { }
  }
  appendAuditLog('profiles.bulk_delete', { details: `Deleted ${deleted} profiles` });
  return { ok: true, deleted };
}

async function bulkLaunchProfilesCore(ids) {
  if (!Array.isArray(ids)) return { ok: false, launched: [], failed: [], error: 'INVALID_IDS' };
  const validIds = Array.from(new Set(ids.filter((id) => isValidProfileId(id)))).slice(0, 20);
  const profiles = loadProfiles();
  const launched = [];
  const failed = [];
  let changed = false;

  for (const pid of validIds) {
    const p = profiles.find((x) => x.id === pid);
    if (!p) {
      failed.push({ id: pid, error: 'NOT_FOUND' });
      continue;
    }
    const res = await launchProfile(p);
    if (res && res.ok) {
      p.lastLaunched = Date.now();
      changed = true;
      launched.push(pid);
    } else {
      failed.push({ id: pid, error: (res && res.error) || 'LAUNCH_FAILED' });
    }
  }
  if (changed) saveProfiles(profiles);
  appendAuditLog('profiles.bulk_launch', { details: `Launched ${launched.length}, failed ${failed.length}` });
  return { ok: true, launched, failed };
}

async function bulkStopProfilesCore(ids) {
  if (!Array.isArray(ids)) return { ok: false, stopped: 0, error: 'INVALID_IDS' };
  const validIds = Array.from(new Set(ids.filter((id) => isValidProfileId(id))));
  let stopped = 0;
  for (const pid of validIds) {
    stopped += await stopProfileAsync(pid);
  }
  appendAuditLog('profiles.bulk_stop', { details: `Stopped ${stopped} instances` });
  return { ok: true, stopped };
}

/* -------------------- Proxy Manager Pro -------------------- */

function parseSingleProxySpec(spec, defaultType = 'http') {
  const defType = defaultType === 'socks5' ? 'socks5' : 'http';
  const line = String(spec || '').trim();
  if (!line || line.startsWith('#')) return null;

  const isValidPortStr = (s) => {
    const str = String(s || '').trim();
    if (!/^\d{1,5}$/.test(str)) return false;
    const p = parseInt(str, 10);
    return p >= 1 && p <= 65535;
  };
  const tryDecode = (s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  };
  const tryParseHostPort = (raw) => {
    const cleaned = String(raw || '').replace(/\/.*$/, '').trim();
    if (!cleaned || /\s/.test(cleaned)) return null;
    if (cleaned.startsWith('[')) {
      const endB = cleaned.indexOf(']:');
      if (endB === -1) return null;
      const h = cleaned.slice(1, endB);
      const pStr = cleaned.slice(endB + 2);
      if (!h || !isValidPortStr(pStr)) return null;
      return { host: `[${h}]`, port: parseInt(pStr, 10) };
    }
    const cIdx = cleaned.indexOf(':');
    if (cIdx <= 0 || cleaned.indexOf(':', cIdx + 1) !== -1) return null;
    const h = cleaned.slice(0, cIdx);
    const pStr = cleaned.slice(cIdx + 1);
    if (!isValidPortStr(pStr)) return null;
    return { host: h, port: parseInt(pStr, 10) };
  };

  let item = null;
  try {
    let type = defType;
    let explicitProto = '';
    let body = line;
    const slashProto = body.match(/^(https?|socks5h?|socks4a?|socks):\/\/(.+)$/i);
    if (slashProto) {
      explicitProto = slashProto[1].toLowerCase();
      type = explicitProto.startsWith('socks') ? 'socks5' : 'http';
      body = slashProto[2].trim();
    } else {
      const colonProto = body.match(/^(https?|socks5h?|socks):(?=\S+:\d+)/i);
      if (colonProto) {
        explicitProto = colonProto[1].toLowerCase();
        type = explicitProto.startsWith('socks') ? 'socks5' : 'http';
        body = body.slice(colonProto[0].length).trim();
      }
    }

    // 1. user:pass@host:port OR host:port@user:pass
    if (!item && body.includes('@')) {
      const atIdx = body.lastIndexOf('@');
      const left = body.slice(0, atIdx);
      const right = body.slice(atIdx + 1);
      const rightTarget = tryParseHostPort(right);
      const leftTarget = rightTarget ? null : tryParseHostPort(left);
      if (rightTarget) {
        const colonIdx = left.indexOf(':');
        const username = tryDecode(colonIdx >= 0 ? left.slice(0, colonIdx) : left);
        const password = tryDecode(colonIdx >= 0 ? left.slice(colonIdx + 1) : '');
        item = cleanSavedProxyItem({ type, host: rightTarget.host, port: rightTarget.port, username, password });
      } else if (leftTarget) {
        const colonIdx = right.indexOf(':');
        const username = tryDecode(colonIdx >= 0 ? right.slice(0, colonIdx) : right);
        const password = tryDecode(colonIdx >= 0 ? right.slice(colonIdx + 1) : '');
        item = cleanSavedProxyItem({ type, host: leftTarget.host, port: leftTarget.port, username, password });
      } else if (explicitProto && !right.includes(':') && !/\s/.test(right.replace(/\/.*$/, ''))) {
        const colonIdx = left.indexOf(':');
        const hostOnly = right.replace(/\/.*$/, '');
        const defPort = explicitProto === 'https' ? 443 : (type === 'socks5' ? 1080 : 80);
        item = cleanSavedProxyItem({
          type,
          host: hostOnly,
          port: defPort,
          username: tryDecode(colonIdx >= 0 ? left.slice(0, colonIdx) : left),
          password: tryDecode(colonIdx >= 0 ? left.slice(colonIdx + 1) : '')
        });
      }
    }

    // 2. Bracketed IPv6: [2001:db8::1]:8080[:user:pass]
    if (!item && body.startsWith('[')) {
      const m6 = body.match(/^(\[[^\]]+\]):(\d{1,5})(?::([^:]*):(.*))?\/?$/);
      if (m6 && isValidPortStr(m6[2])) {
        item = cleanSavedProxyItem({
          type,
          host: m6[1],
          port: m6[2],
          username: m6[3] ? tryDecode(m6[3]) : '',
          password: m6[4] ? tryDecode(m6[4]) : ''
        });
      }
    }

    // 3. Colon-separated: host:port, host:port:user, host:port:user:pass, or user:pass:host:port
    if (!item && body.includes(':') && !/\s/.test(body)) {
      const parts = body.split(':');
      if (parts.length === 2) {
        const pClean = parts[1].replace(/\/.*$/, '');
        if (isValidPortStr(pClean)) {
          item = cleanSavedProxyItem({ type, host: parts[0], port: pClean });
        }
      } else if (parts.length === 3 && isValidPortStr(parts[1])) {
        item = cleanSavedProxyItem({
          type,
          host: parts[0],
          port: parts[1],
          username: tryDecode(parts[2]),
          password: ''
        });
      } else if (parts.length >= 4) {
        if (isValidPortStr(parts[1])) {
          item = cleanSavedProxyItem({
            type,
            host: parts[0],
            port: parts[1],
            username: tryDecode(parts[2]),
            password: tryDecode(parts.slice(3).join(':'))
          });
        } else {
          const lastClean = parts[parts.length - 1].replace(/\/.*$/, '');
          if (isValidPortStr(lastClean)) {
            item = cleanSavedProxyItem({
              type,
              host: parts[parts.length - 2],
              port: lastClean,
              username: tryDecode(parts[0]),
              password: tryDecode(parts.slice(1, -2).join(':'))
            });
          }
        }
      }
    }

    // 4. Whitespace/semicolon/comma delimited: host port [user pass]
    if (!item) {
      const tokens = body.replace(/\/.*$/, '').split(/[\s,;]+/).filter(Boolean);
      if (tokens.length === 2 && isValidPortStr(tokens[1])) {
        item = cleanSavedProxyItem({ type, host: tokens[0], port: tokens[1] });
      } else if (tokens.length === 4 && isValidPortStr(tokens[1])) {
        item = cleanSavedProxyItem({ type, host: tokens[0], port: tokens[1], username: tokens[2], password: tokens[3] });
      }
    }

    // 5. Explicit protocol with host only (http://example.com[/])
    if (!item && explicitProto && !body.includes(':')) {
      const hostOnly = body.replace(/\/.*$/, '');
      if (hostOnly && !/\s/.test(hostOnly)) {
        const defPort = explicitProto === 'https' ? 443 : (type === 'socks5' ? 1080 : 80);
        item = cleanSavedProxyItem({ type, host: hostOnly, port: defPort });
      }
    }
  } catch {
    item = null;
  }
  return item;
}

function parseProxyLines(rawText, defaultType = 'http', namePrefix = '') {
  const cleanPrefix = String(namePrefix || '').replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 72);
  const lines = String(rawText || '').split(/\r?\n/);
  const parsed = [];
  let invalid = 0;

  for (const rawLine of lines) {
    if (parsed.length >= 1000) break;
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    let item = null;
    if (line.includes('|')) {
      const pipeIdx = line.indexOf('|');
      const left = line.slice(0, pipeIdx).trim();
      const right = line.slice(pipeIdx + 1).trim();
      const asRightProxy = parseSingleProxySpec(right, defaultType);
      if (asRightProxy) {
        asRightProxy.name = left.replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 80);
        item = asRightProxy;
      } else {
        const asLeftProxy = parseSingleProxySpec(left, defaultType);
        if (asLeftProxy) {
          asLeftProxy.name = right.replace(/[\x00-\x1f\x7f\r\n]/g, '').trim().slice(0, 80);
          item = asLeftProxy;
        }
      }
    } else {
      item = parseSingleProxySpec(line, defaultType);
    }

    if (item) parsed.push(item);
    else invalid++;
  }

  if (cleanPrefix && parsed.length > 0) {
    const unnamed = parsed.filter((x) => !x.name);
    if (unnamed.length === 1) {
      unnamed[0].name = cleanPrefix;
    } else {
      unnamed.forEach((x, idx) => {
        x.name = `${cleanPrefix} #${idx + 1}`.slice(0, 80);
      });
    }
  }
  return { parsed, invalid };
}

function bulkImportProxiesCore(rawText, defaultType = 'http', namePrefix = '') {
  const { parsed, invalid } = parseProxyLines(rawText, defaultType, namePrefix);
  const existing = loadProxies();
  const seen = new Set(existing.map((pr) => `${pr.type}:${pr.host}:${pr.port}:${pr.username || ''}`));
  let added = 0;
  let duplicates = 0;

  for (const item of parsed) {
    if (existing.length >= 1000) break;
    const key = `${item.type}:${item.host}:${item.port}:${item.username || ''}`;
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    existing.push(item);
    added++;
  }
  saveProxies(existing);
  appendAuditLog('proxies.bulk_import', { details: `Added ${added}, duplicates ${duplicates}, invalid ${invalid}` });
  return { ok: true, added, duplicates, invalid, proxies: existing };
}

function cleanupDeadProxiesCore() {
  const existing = loadProxies();
  const aliveOrUntested = existing.filter((pr) => pr && pr.status !== 'dead');
  const removed = existing.length - aliveOrUntested.length;
  saveProxies(aliveOrUntested);
  appendAuditLog('proxies.cleanup_dead', { details: `Removed ${removed} dead proxies` });
  return { ok: true, removed, remaining: aliveOrUntested.length, proxies: aliveOrUntested };
}

function assignProxiesBulkCore(profileIds, proxyRef, mode = 'single') {
  if (!Array.isArray(profileIds)) return { ok: false, updated: 0, error: 'INVALID_IDS' };
  const idSet = new Set(profileIds.filter((id) => isValidProfileId(id)));
  if (idSet.size === 0) return { ok: false, updated: 0, error: 'NO_VALID_IDS' };

  const savedProxies = loadProxies();
  const byId = new Map(savedProxies.map((pr) => [pr.id, pr]));
  const profiles = loadProfiles();

  const resolveProxyObj = (ref) => {
    if (!ref || ref === 'clear') return null;
    if (typeof ref === 'string') {
      const found = byId.get(ref);
      return found ? cleanProxy({ ...found, enabled: true }) : null;
    }
    if (isPlainObject(ref)) {
      return cleanProxy({ ...stripProtoKeys(ref), enabled: true });
    }
    return null;
  };

  let pool = [];
  if (mode === 'clear' || proxyRef === null || proxyRef === 'clear') {
    pool = [null];
  } else if (Array.isArray(proxyRef)) {
    pool = proxyRef.map(resolveProxyObj).filter(Boolean);
    if (pool.length === 0) return { ok: false, updated: 0, error: 'NO_VALID_PROXIES' };
  } else {
    const single = resolveProxyObj(proxyRef);
    if (!single) return { ok: false, updated: 0, error: 'INVALID_PROXY' };
    pool = [single];
  }

  let updated = 0;
  let rrIdx = 0;
  for (const p of profiles) {
    if (!idSet.has(p.id)) continue;
    const assigned = pool[rrIdx % pool.length];
    p.proxy = assigned ? { ...assigned } : null;
    rrIdx++;
    updated++;
  }
  saveProfiles(profiles);
  appendAuditLog('proxies.assign_bulk', { details: `Assigned proxy (${mode}) to ${updated} profiles` });
  return { ok: true, updated };
}

/* -------------------- Optional Local Automation API (Loopback Only) -------------------- */

const DEFAULT_API_PORT = 39145;
const MAX_API_BODY_BYTES = 64 * 1024;
let automationApiServer = null;
let automationApiPort = DEFAULT_API_PORT;
let automationApiTokenHash = null;
let apiConfigurationQueue = Promise.resolve();

function loadApiConfig() {
  const defaultCfg = { enabled: false, port: DEFAULT_API_PORT, token: '' };
  try {
    ensureDataDir();
    if (!fs.existsSync(API_CONFIG_FILE)) return defaultCfg;
    const parsed = JSON.parse(fs.readFileSync(API_CONFIG_FILE, 'utf8'));
    if (!isPlainObject(parsed)) return defaultCfg;
    const port = parseInt(parsed.port, 10);
    const validPort = (Number.isInteger(port) && port >= 1024 && port <= 65535) ? port : DEFAULT_API_PORT;
    const stored = typeof parsed.token === 'string' ? parsed.token : '';
    const token = decryptSecret(stored);
    if (stored && token.length < 32) throw new Error('SECURE_STORAGE_UNAVAILABLE');
    const cfg = { enabled: parsed.enabled === true, port: validPort, token };
    // Rewrap legacy API tokens without changing the bearer token used by clients.
    if (stored && !stored.startsWith(ENC_PREFIX)) {
      try { saveApiConfig(cfg); } catch { throw new Error('SECURE_STORAGE_UNAVAILABLE'); }
    }
    return cfg;
  } catch (err) {
    if (err.message === 'SECURE_STORAGE_UNAVAILABLE') throw err;
    return defaultCfg;
  }
}

function saveApiConfig(cfg) {
  ensureDataDir();
  if (!cfg.token) cfg.token = crypto.randomBytes(32).toString('hex');
  const toSave = {
    enabled: Boolean(cfg.enabled),
    port: cfg.port || DEFAULT_API_PORT,
    token: encryptSecret(cfg.token)
  };
  if (!toSave.token) throw new Error('API_TOKEN_ENCRYPTION_FAILED');
  writeJsonAtomic(API_CONFIG_FILE, toSave);
}

function hashApiToken(token) {
  return crypto.createHash('sha256').update(token, 'utf8').digest();
}

function verifyBearerToken(authHeader) {
  if (typeof authHeader !== 'string' || !automationApiTokenHash) return false;
  const m = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!m) return false;
  return crypto.timingSafeEqual(hashApiToken(m[1].trim()), automationApiTokenHash);
}

function redactProfileForApi(p) {
  if (!p || typeof p !== 'object') return p;
  const copy = { ...p };
  if (copy.proxy && typeof copy.proxy === 'object') {
    copy.proxy = {
      ...copy.proxy,
      password: '',
      hasAuth: Boolean(copy.proxy.username || copy.proxy.password)
    };
  }
  return copy;
}

function isAllowedApiHostHeader(hostHeader, port) {
  if (rustText(hostHeader) && Number.isInteger(port) && port>0 && port<=65535) return rust.api_host(hostHeader,port);
  if (typeof hostHeader !== 'string' || !hostHeader.trim()) return false;
  const h = hostHeader.trim().toLowerCase();
  return h === `127.0.0.1:${port}` || h === `localhost:${port}`;
}

function stopAutomationApiServer() {
  automationApiTokenHash = null;
  if (!automationApiServer) return Promise.resolve();
  const srv = automationApiServer;
  automationApiServer = null;
  return new Promise((resolve) => {
    try {
      srv.close(() => resolve());
    } catch {
      resolve();
    }
  });
}

async function startAutomationApiServer(port = DEFAULT_API_PORT) {
  await stopAutomationApiServer();
  const cfg = loadApiConfig();
  if (!cfg.token) saveApiConfig(cfg);
  automationApiTokenHash = hashApiToken(cfg.token);
  const validPort = (Number.isInteger(port) && port >= 1024 && port <= 65535) ? port : DEFAULT_API_PORT;

  return new Promise((resolve, reject) => {
    const srv = http.createServer(async (req, res) => {
      if (!req.socket || !isLocalAddress(req.socket.remoteAddress)) {
        if (req.socket) req.socket.destroy();
        return;
      }
      const sendJson = (code, obj) => {
        if (res.writableEnded) return;
        res.writeHead(code, {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store'
        });
        res.end(JSON.stringify(obj));
      };

      // DNS-rebinding & CSRF defense: reject Origin headers and non-loopback Host headers
      if (req.headers.origin !== undefined) {
        return sendJson(403, { ok: false, error: 'ORIGIN_NOT_ALLOWED' });
      }
      const listenPort = (srv.address() && srv.address().port) || validPort;
      if (!isAllowedApiHostHeader(req.headers.host, listenPort)) {
        return sendJson(403, { ok: false, error: 'INVALID_HOST' });
      }

      // Enforce strict request body cap (64 KB)
      const contentLen = parseInt(req.headers['content-length'] || '0', 10);
      if (contentLen > MAX_API_BODY_BYTES) {
        res.shouldKeepAlive = false;
        return sendJson(413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
      }
      // Drain without buffering before authorizing or running any profile action.
      try {
        let bodyBytes = 0;
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          bodyBytes += chunk.length;
          if (bodyBytes > MAX_API_BODY_BYTES) {
            res.shouldKeepAlive = false;
            return sendJson(413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
          }
        }
      } catch {
        return; // Client disconnected before completing the request.
      }

      if (!verifyBearerToken(req.headers.authorization)) {
        return sendJson(401, { ok: false, error: 'UNAUTHORIZED' });
      }
      if (isVaultLocked()) {
        return sendJson(423, { ok: false, error: 'VAULT_LOCKED' });
      }

      let pathname = '/';
      try {
        pathname = new URL(req.url, 'http://127.0.0.1').pathname;
      } catch {
        return sendJson(400, { ok: false, error: 'BAD_REQUEST' });
      }

      try {
        if (req.method === 'GET' && pathname === '/api/v1/profiles') {
          const profiles = loadProfiles().map(redactProfileForApi);
          return sendJson(200, { ok: true, profiles });
        }
        if (req.method === 'GET' && pathname === '/api/v1/status') {
          return sendJson(200, {
            ok: true,
            running: runningSnapshot(),
            engine: getActiveEngineVersion().name
          });
        }

        const launchMatch = pathname.match(/^\/api\/v1\/profiles\/([a-zA-Z0-9_-]{1,128})\/launch$/);
        if (req.method === 'POST' && launchMatch) {
          const pid = launchMatch[1];
          const profiles = loadProfiles();
          const p = profiles.find((x) => x.id === pid);
          if (!p) return sendJson(404, { ok: false, error: 'NOT_FOUND' });
          const result = await launchProfile(p);
          if (result && result.ok) {
            p.lastLaunched = Date.now();
            saveProfiles(profiles);
            appendAuditLog('api.profile_launch', { targetId: pid, targetName: p.name });
            return sendJson(200, { ok: true, profileId: pid });
          }
          return sendJson(409, { ok: false, error: (result && result.error) || 'LAUNCH_FAILED' });
        }

        const stopMatch = pathname.match(/^\/api\/v1\/profiles\/([a-zA-Z0-9_-]{1,128})\/stop$/);
        if (req.method === 'POST' && stopMatch) {
          const pid = stopMatch[1];
          const stopped = await stopProfileAsync(pid);
          appendAuditLog('api.profile_stop', { targetId: pid, details: `Stopped ${stopped}` });
          return sendJson(200, { ok: true, stopped });
        }

        return sendJson(404, { ok: false, error: 'NOT_FOUND' });
      } catch (err) {
        const error = err.message === 'SECURE_STORAGE_UNAVAILABLE' ? err.message : 'REQUEST_FAILED';
        return sendJson(500, { ok: false, error });
      }
    });

    srv.once('error', (err) => {
      if (automationApiServer === srv) automationApiServer = null;
      reject(err);
    });
    srv.listen(validPort, '127.0.0.1', () => {
      const addr = srv.address();
      automationApiServer = srv;
      automationApiPort = (addr && addr.port) || validPort;
      resolve({ port: automationApiPort });
    });
  });
}

function getApiStatusCore() {
  const cfg = loadApiConfig();
  const runningSrv = !!(automationApiServer && automationApiServer.listening);
  const actualPort = runningSrv && automationApiServer.address() ? automationApiServer.address().port : cfg.port;
  return {
    enabled: cfg.enabled,
    running: runningSrv,
    host: '127.0.0.1',
    port: actualPort,
    token: cfg.token,
    url: `http://127.0.0.1:${actualPort}`
  };
}

function configureApiCore(config = {}) {
  // Wait for the previous listen/close cycle before replacing the active server.
  const result = apiConfigurationQueue.then(() => applyApiConfiguration(config));
  // Keep only a completion signal. The caller's result includes the bearer token.
  apiConfigurationQueue = result.then(() => {}, () => {});
  return result;
}

async function applyApiConfiguration(config) {
  const inp = isPlainObject(config) ? config : {};
  const cfg = loadApiConfig();
  if ('enabled' in inp) cfg.enabled = inp.enabled === true;
  if ('port' in inp) {
    const p = parseInt(inp.port, 10);
    if (!Number.isInteger(p) || p < 1024 || p > 65535) {
      return { ok: false, ...getApiStatusCore(), error: 'INVALID_PORT' };
    }
    cfg.port = p;
  }
  try {
    saveApiConfig(cfg);
    if (cfg.enabled) {
      await startAutomationApiServer(cfg.port);
    } else {
      await stopAutomationApiServer();
    }
    appendAuditLog('api.configured', { level: 'security', details: `enabled=${cfg.enabled}, port=${cfg.port}` });
    return { ok: true, ...getApiStatusCore() };
  } catch (err) {
    return { ok: false, ...getApiStatusCore(), error: String((err && err.message) || err) };
  }
}

function rotateApiTokenCore() {
  const cfg = loadApiConfig();
  cfg.token = crypto.randomBytes(32).toString('hex');
  saveApiConfig(cfg);
  if (automationApiTokenHash) automationApiTokenHash = hashApiToken(cfg.token);
  appendAuditLog('api.token_rotated', { level: 'security' });
  return { ok: true, token: cfg.token };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    downloadChromium,
    findChromiumBinary,
    discoverBrowsers,
    detectBrowserBinaryInfo,
    detectVersionFromDirectory, compareDottedVersionsDesc, snapshotRecords,
    getActiveEngineVersion,
    loadProfiles,
    saveProfiles,
    loadProxies,
    saveProxies,
    generateSmartFingerprint,
    cleanFingerprint,
    cleanProxy,
    cleanSavedProxyItem,
    buildStealthScript,
    createProxyBridge, profileBridge, directAddress,
    writeJsonAtomic,
    restoreLatestBackup,
    isBlockedDestinationHost,
    isAllowedBridgeTarget,
    validateBridgeTargetAsync,
    validateExtensionDir,
    getProfileStorageInfoCore,
    isValidProfileId, cleanName, cleanGroup, cleanTags, cleanNotes, cleanStatus, cleanColor, isAllowedBridgePort,
    clearProfileCacheCore,
    parseCookiesInput,
    serializeCookiesOutput,
    importProfileCookiesCore,
    exportProfileCookiesCore,
    getVaultStatusCore,
    setVaultPasswordCore,
    unlockVaultCore,
    lockVaultCore,
    disableVaultCore,
    isVaultLocked,
    exportVaultBundleCore,
    importVaultBundleCore,
    appendAuditLog,
    listAuditLogsCore,
    clearAuditLogsCore,
    parseProxyLines,
    bulkImportProxiesCore,
    cleanupDeadProxiesCore,
    assignProxiesBulkCore,
    bulkUpdateProfilesCore,
    bulkDeleteProfilesCore,
    bulkLaunchProfilesCore,
    bulkStopProfilesCore,
    isAllowedApiHostHeader, isLocalAddress, validBundleParameters,
    getApiStatusCore,
    configureApiCore,
    rotateApiTokenCore,
    stopAutomationApiServer,
    isAllowedSessionPermission,
    isSafeDirToDelete,
    isPathContainedInRealRoot
  };
}

/* ==================== IPC Handlers ==================== */

if (ipcMain && typeof ipcMain.handle === 'function') {
  ipcMain.handle('profiles:list', (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return [];
    return loadProfiles();
  });

  ipcMain.handle('profiles:create', (e, p) => {
    if (!isTrustedSender(e) || isVaultLocked()) return null;
    if (hasProtoKeys(p)) return null;
    const src = isPlainObject(p) ? stripProtoKeys(p) : {};
    const profiles = loadProfiles();
    // Cap the number of profiles to prevent resource exhaustion of disk/CPU
    if (profiles.length >= 200) return null;
    const startupUrls = cleanStartupUrls(src.startupUrls, src.startupUrl);
    const profile = {
      id: 'p' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
      name: cleanName(src.name),
      color: cleanColor(src.color),
      group: cleanGroup(src.group),
      status: cleanStatus(src.status),
      pinned: Boolean(src.pinned),
      startupUrl: startupUrls[0] || '',
      startupUrls,
      customExtensions: cleanCustomExtensions(src.customExtensions, true),
      proxy: cleanProxy(src.proxy),
      fingerprint: cleanFingerprint(src.fingerprint),
      saveData: src.saveData !== false,
      bandwidth: cleanBandwidth(src.bandwidth),
      tags: cleanTags(src.tags),
      notes: cleanNotes(src.notes),
      createdAt: Date.now(),
      lastLaunched: null
    };
    profiles.push(profile);
    saveProfiles(profiles);
    appendAuditLog('profile.created', { targetId: profile.id, targetName: profile.name });
    return profile;
  });

  ipcMain.handle('profiles:update', (e, id, updates) => {
    if (!isTrustedSender(e) || isVaultLocked()) return null;
    const pid = String(id || '');
    if (!isValidProfileId(pid) || hasProtoKeys(updates)) return null;
    const src = isPlainObject(updates) ? stripProtoKeys(updates) : {};
    const profiles = loadProfiles();
    const idx = profiles.findIndex((x) => x.id === pid);
    if (idx === -1) return null;
    if (typeof src.name === 'string') profiles[idx].name = cleanName(src.name);
    if (typeof src.color === 'string') profiles[idx].color = cleanColor(src.color);
    if (typeof src.group === 'string') profiles[idx].group = cleanGroup(src.group);
    if (typeof src.status === 'string') profiles[idx].status = cleanStatus(src.status);
    if ('pinned' in src) profiles[idx].pinned = Boolean(src.pinned);
    if ('startupUrls' in src || typeof src.startupUrl === 'string') {
      const mergedUrls = cleanStartupUrls(
        'startupUrls' in src ? src.startupUrls : null,
        typeof src.startupUrl === 'string' ? src.startupUrl : profiles[idx].startupUrl
      );
      profiles[idx].startupUrls = mergedUrls;
      profiles[idx].startupUrl = mergedUrls[0] || '';
    }
    if ('customExtensions' in src) {
      profiles[idx].customExtensions = cleanCustomExtensions(src.customExtensions, true);
    }
    if ('proxy' in src) profiles[idx].proxy = cleanProxy(src.proxy);
    if ('fingerprint' in src) profiles[idx].fingerprint = cleanFingerprint(src.fingerprint);
    if ('bandwidth' in src) profiles[idx].bandwidth = cleanBandwidth(src.bandwidth);
    if ('saveData' in src) profiles[idx].saveData = src.saveData !== false;
    if ('tags' in src) profiles[idx].tags = cleanTags(src.tags);
    if ('notes' in src) profiles[idx].notes = cleanNotes(src.notes);
    saveProfiles(profiles);
    appendAuditLog('profile.updated', { targetId: pid, targetName: profiles[idx].name });
    return profiles[idx];
  });

  ipcMain.handle('profiles:delete', async (e, id) => {
    if (!isTrustedSender(e) || isVaultLocked()) return false;
    const pid = String(id || '');
    if (!isValidProfileId(pid)) return false;
    await stopProfileAsync(pid);
    const all = loadProfiles();
    const removed = all.find((x) => x.id === pid);
    saveProfiles(all.filter((x) => x.id !== pid));
    try {
      ensureDataDir();
      const persistent = path.join(PROFILES_STORAGE_DIR, pid);
      if (fs.existsSync(persistent)) await safeRmSessionDirAsync(persistent);
      if (fs.existsSync(SESSIONS_DIR)) {
        const entries = fs.readdirSync(SESSIONS_DIR);
        for (const name of entries) {
          if (name.startsWith(`session-${pid}-`)) await safeRmSessionDirAsync(path.join(SESSIONS_DIR, name));
        }
      }
      const legacy = path.join(LEGACY_PROFILES_DIR, pid);
      if (fs.existsSync(legacy)) safeRmSessionDir(legacy);
    } catch { }
    appendAuditLog('profile.deleted', { targetId: pid, targetName: removed ? removed.name : undefined });
    return true;
  });

  ipcMain.handle('profiles:clone', (e, id) => {
    if (!isTrustedSender(e) || isVaultLocked()) return null;
    const pid = String(id || '');
    if (!isValidProfileId(pid)) return null;
    const profiles = loadProfiles();
    if (profiles.length >= 200) return null;
    const p = profiles.find((x) => x.id === pid);
    if (!p) return null;
    const cloneUrls = cleanStartupUrls(p.startupUrls, p.startupUrl);
    const clone = {
      id: 'p' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
      name: cleanName(p.name + ' (Copy)'),
      color: cleanColor(p.color),
      group: cleanGroup(p.group),
      status: 'ready',
      pinned: false,
      startupUrl: cloneUrls[0] || '',
      startupUrls: cloneUrls,
      customExtensions: cleanCustomExtensions(p.customExtensions, true),
      proxy: p.proxy ? JSON.parse(JSON.stringify(p.proxy)) : null,
      fingerprint: generateSmartFingerprint(p.fingerprint ? {
        os: p.fingerprint.os,
        timezone: p.fingerprint.timezone,
        language: p.fingerprint.language,
        captchaSafe: p.fingerprint.captchaSafe !== false,
        webrtcPolicy: p.fingerprint.webrtcPolicy,
        dnsProtection: p.fingerprint.dnsProtection !== false
      } : {}),
      saveData: p.saveData !== false,
      bandwidth: cleanBandwidth(p.bandwidth),
      tags: Array.isArray(p.tags) ? [...p.tags] : [],
      notes: cleanNotes(p.notes),
      createdAt: Date.now(),
      lastLaunched: null
    };
    profiles.unshift(clone);
    saveProfiles(profiles);
    appendAuditLog('profile.cloned', { targetId: clone.id, targetName: clone.name, details: `From ${pid}` });
    return clone;
  });

  ipcMain.handle('profiles:bulkUpdate', (e, ids, updates) => {
    if (!isTrustedSender(e)) return { ok: false, updated: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, updated: 0, error: 'VAULT_LOCKED' };
    return bulkUpdateProfilesCore(ids, updates);
  });

  ipcMain.handle('profiles:bulkDelete', async (e, ids) => {
    if (!isTrustedSender(e)) return { ok: false, deleted: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, deleted: 0, error: 'VAULT_LOCKED' };
    return await bulkDeleteProfilesCore(ids);
  });

  ipcMain.handle('profiles:bulkLaunch', async (e, ids) => {
    if (!isTrustedSender(e)) return { ok: false, launched: [], failed: [], error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, launched: [], failed: [], error: 'VAULT_LOCKED' };
    return await bulkLaunchProfilesCore(ids);
  });

  ipcMain.handle('profiles:bulkStop', async (e, ids) => {
    if (!isTrustedSender(e)) return { ok: false, stopped: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, stopped: 0, error: 'VAULT_LOCKED' };
    return await bulkStopProfilesCore(ids);
  });

  ipcMain.handle('dialog:selectExtensionDir', async (e) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    if (!dialog || typeof dialog.showOpenDialog !== 'function') {
      return { ok: false, error: 'DIALOG_UNAVAILABLE' };
    }
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Unpacked Chromium Extension Folder',
      properties: ['openDirectory']
    });
    if (!res || res.canceled || !Array.isArray(res.filePaths) || !res.filePaths[0]) {
      return { ok: false, canceled: true };
    }
    if (!isTrustedSender(e) || isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return validateExtensionDir(res.filePaths[0]);
  });

  ipcMain.handle('profile:storageInfo', (e, id) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return profileStorageInfo(e, String(id || ''));
  });

  ipcMain.handle('profile:clearCache', (e, id) => {
    if (!isTrustedSender(e)) return { ok: false, clearedBytes: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, clearedBytes: 0, error: 'VAULT_LOCKED' };
    return clearProfileCacheCore(String(id || ''));
  });

  ipcMain.handle('profile:exportCookies', (e, id, format) => {
    if (!isTrustedSender(e)) return { ok: false, count: 0, content: '', error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, count: 0, content: '', error: 'VAULT_LOCKED' };
    return exportProfileCookiesCore(String(id || ''), format);
  });

  ipcMain.handle('profile:importCookies', (e, id, content, format) => {
    if (!isTrustedSender(e)) return { ok: false, count: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, count: 0, error: 'VAULT_LOCKED' };
    return importProfileCookiesCore(String(id || ''), content, format);
  });

  ipcMain.handle('vault:status', (e) => {
    if (!isTrustedSender(e)) return { configured: false, locked: false };
    return getVaultStatusCore();
  });

  ipcMain.handle('vault:setPassword', (e, password, currentPassword) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return setVaultPasswordCore(password, currentPassword);
  });

  ipcMain.handle('vault:unlock', (e, password) => {
    if (!isTrustedSender(e)) return { ok: false, locked: true, error: 'UNAUTHORIZED' };
    return unlockVaultCore(password);
  });

  ipcMain.handle('vault:lock', (e) => {
    if (!isTrustedSender(e)) return { ok: false, locked: false };
    return lockVaultCore();
  });

  ipcMain.handle('vault:disable', (e, currentPassword) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return disableVaultCore(currentPassword);
  });

  ipcMain.handle('vault:exportBundle', async (e, password, options) => {
    if (!isTrustedSender(e)) return { ok: false, profileCount: 0, proxyCount: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, profileCount: 0, proxyCount: 0, error: 'VAULT_LOCKED' };
    const opts = isPlainObject(options) ? stripProtoKeys(options) : {};
    const res = exportVaultBundleCore(password, opts);
    if (!res.ok) return res;
    if (opts.saveViaDialog && dialog && typeof dialog.showSaveDialog === 'function') {
      const dlg = await dialog.showSaveDialog(mainWindow, {
        title: 'Export Encrypted jozmoz Bundle',
        defaultPath: `jozmoz-vault-${new Date().toISOString().slice(0, 10)}.jozmoz`,
        filters: [{ name: 'jozmoz Encrypted Bundle', extensions: ['jozmoz'] }]
      });
      if (!dlg || dlg.canceled || !dlg.filePath) {
        return { ok: false, canceled: true, profileCount: 0, proxyCount: 0 };
      }
      if (!isTrustedSender(e) || isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
      fs.writeFileSync(dlg.filePath, res.envelopeJson, 'utf8');
      return {
        ok: true,
        filePath: dlg.filePath,
        profileCount: res.profileCount,
        proxyCount: res.proxyCount
      };
    }
    return {
      ok: true,
      bundleBase64: res.bundleBase64,
      profileCount: res.profileCount,
      proxyCount: res.proxyCount
    };
  });

  ipcMain.handle('vault:importBundle', async (e, password, bundleInput) => {
    if (!isTrustedSender(e)) return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, importedProfiles: 0, importedProxies: 0, error: 'VAULT_LOCKED' };
    const inp = isPlainObject(bundleInput) ? stripProtoKeys(bundleInput) : {};
    if (inp.openViaDialog && dialog && typeof dialog.showOpenDialog === 'function') {
      const dlg = await dialog.showOpenDialog(mainWindow, {
        title: 'Import Encrypted jozmoz Bundle',
        properties: ['openFile'],
        filters: [{ name: 'jozmoz Encrypted Bundle', extensions: ['jozmoz', 'json'] }]
      });
      if (!dlg || dlg.canceled || !Array.isArray(dlg.filePaths) || !dlg.filePaths[0]) {
        return { ok: false, canceled: true, importedProfiles: 0, importedProxies: 0 };
      }
      if (!isTrustedSender(e) || isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
      inp.filePath = dlg.filePaths[0];
    }
    return importVaultBundleCore(password, inp);
  });

  ipcMain.handle('audit:list', (e, filter) => {
    if (!isTrustedSender(e) || isVaultLocked()) return [];
    return listAuditLogsCore(filter);
  });

  ipcMain.handle('audit:clear', (e) => {
    if (!isTrustedSender(e)) return { ok: false };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return clearAuditLogsCore();
  });

  ipcMain.handle('api:status', (e, includeToken) => {
    if (!isTrustedSender(e)) return { enabled: false, running: false, host: '127.0.0.1', port: DEFAULT_API_PORT, token: '', url: '' };
    if (isVaultLocked()) return { enabled: false, running: false, host: '127.0.0.1', port: DEFAULT_API_PORT, token: '', url: '' };
    const result = getApiStatusCore();
    if (includeToken !== true) result.token = '';
    return result;
  });

  ipcMain.handle('api:configure', async (e, config) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    const result = await configureApiCore(config);
    if (!isTrustedSender(e) || isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return result;
  });

  ipcMain.handle('api:rotateToken', (e) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    return rotateApiTokenCore();
  });

  function countryCodeToFlag(code) {
    if (!code || typeof code !== 'string' || code.length !== 2) return '🌐';
    const c = code.toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) return '🌐';
    const first = 127397 + c.charCodeAt(0);
    const second = 127397 + c.charCodeAt(1);
    return String.fromCodePoint(first, second);
  }

  function isPrivateIp(ip) {
    if (!ip || typeof ip !== 'string') return false;
    const s = ip.trim();
    if (s === '127.0.0.1' || s === 'localhost' || s === '::1') return true;
    if (s.startsWith('10.') || s.startsWith('192.168.')) return true;
    if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(s)) return true;
    return false;
  }

  const ipGeoCache = new Map();

  function resolveFallbackIpCountry(ip) {
    // HTTPS-only fallback (CWE-319): the legacy cleartext geo endpoint was
    // removed. The fallback below uses a TLS-capable free-tier geo API.
    return new Promise((resolve) => {
      const done = (res) => resolve(res || { country: 'Unknown', countryCode: '', flag: '🌐' });
      const timer = setTimeout(() => {
        done({ country: 'Unknown', countryCode: '', flag: '🌐' });
      }, 3000);

      let req;
      try {
        req = https.get(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
          timeout: 2500,
          headers: { 'User-Agent': 'PrivateBrowserPro/1.0' }
        }, (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            clearTimeout(timer);
            return done({ country: 'Unknown', countryCode: '', flag: '🌐' });
          }
          let body = '';
          res.on('data', chunk => {
            body += chunk;
            if (body.length > MAX_HTTP_BODY) req.destroy();
          });
          res.on('end', () => {
            clearTimeout(timer);
            try {
              const data = JSON.parse(body);
              if (data && data.country_name && !data.error) {
                const country = data.country_name || 'Unknown';
                const countryCode = (data.country_code || '').toUpperCase();
                const flag = countryCodeToFlag(countryCode) || '🌐';
                const isp = data.org || '';
                return done({ country, countryCode, flag, isp });
              }
            } catch { }
            done({ country: 'Unknown', countryCode: '', flag: '🌐' });
          });
        });
      } catch {
        clearTimeout(timer);
        return done({ country: 'Unknown', countryCode: '', flag: '🌐' });
      }

      req.on('error', () => {
        clearTimeout(timer);
        done({ country: 'Unknown', countryCode: '', flag: '🌐' });
      });

      req.on('timeout', () => {
        req.destroy();
        clearTimeout(timer);
        done({ country: 'Unknown', countryCode: '', flag: '🌐' });
      });
    });
  }

  function resolveIpCountry(ip) {
    if (!ip || typeof ip !== 'string') return Promise.resolve({ country: 'Unknown', countryCode: '', flag: '🌐' });
    const clean = ip.trim();
    if (isPrivateIp(clean)) {
      return Promise.resolve({ country: 'Local Network', countryCode: 'LAN', flag: '🏠' });
    }
    const cached = ipGeoCache.get(clean);
    if (cached && (Date.now() - cached.ts < 3600000)) {
      return Promise.resolve({
        country: cached.country,
        countryCode: cached.countryCode,
        flag: cached.flag,
        timezone: cached.timezone || null,
        city: cached.city || '',
        isp: cached.isp || ''
      });
    }

    return new Promise((resolve) => {
      let finished = false;
      const finish = (res) => {
        if (finished) return;
        finished = true;
        ipGeoCache.set(clean, { ...res, ts: Date.now() });
        resolve(res);
      };

      const timer = setTimeout(() => {
        resolveFallbackIpCountry(clean).then(finish);
      }, 4000);

      const req = https.get(`https://ipwho.is/${encodeURIComponent(clean)}`, {
        timeout: 3500,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
      }, (res) => {
        let body = '';
        res.on('data', chunk => {
          body += chunk;
          if (body.length > MAX_HTTP_BODY) req.destroy();
        });
        res.on('end', () => {
          clearTimeout(timer);
          try {
            const data = JSON.parse(body);
            if (data && data.success) {
              const country = data.country || 'Unknown';
              const countryCode = (data.country_code || '').toUpperCase();
              const flag = (data.flag && data.flag.emoji) ? data.flag.emoji : (countryCodeToFlag(countryCode) || '🌐');
              const timezone = (data.timezone && data.timezone.id) ? data.timezone.id : null;
              const city = data.city || '';
              const isp = (data.connection && data.connection.isp) ? data.connection.isp : '';
              return finish({ country, countryCode, flag, timezone, city, isp });
            }
          } catch { }
          resolveFallbackIpCountry(clean).then(finish);
        });
      });

      req.on('error', () => {
        clearTimeout(timer);
        resolveFallbackIpCountry(clean).then(finish);
      });

      req.on('timeout', () => {
        req.destroy();
        clearTimeout(timer);
        resolveFallbackIpCountry(clean).then(finish);
      });
    });
  }

  function httpsGetOverSocket(socket, targetHost, pathStr, userAgent, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const tlsSock = tls.connect({ socket, servername: targetHost }, () => {
        tlsSock.write(
          `GET ${pathStr} HTTP/1.1\r\n` +
          `Host: ${targetHost}\r\n` +
          `User-Agent: ${userAgent}\r\n` +
          `Accept: application/json\r\n` +
          `Connection: close\r\n\r\n`
        );
      });
      tlsSock.setTimeout(timeoutMs);
      let raw = '';
      tlsSock.on('data', (c) => {
        raw += c.toString('utf8');
        if (raw.length > 65536) {
          tlsSock.destroy();
          if (!settled) { settled = true; reject(new Error('پاسخ پروکسی بیش از حد بزرگ است.')); }
        }
      });
      tlsSock.on('end', () => {
        if (settled) return;
        settled = true;
        const idx = raw.indexOf('{');
        const endIdx = raw.lastIndexOf('}');
        if (idx !== -1 && endIdx > idx) {
          try {
            const parsed = JSON.parse(raw.slice(idx, endIdx + 1));
            if (parsed && parsed.ip) return resolve(parsed.ip);
          } catch { }
        }
        reject(new Error('پاسخ معتبر IP دریافت نشد.'));
      });
      tlsSock.on('timeout', () => {
        tlsSock.destroy();
        if (!settled) { settled = true; reject(new Error('عدم پاسخگویی اینترنت از طریق پروکسی در ۸ ثانیه (Timeout)')); }
      });
      tlsSock.on('error', (err) => {
        try { tlsSock.destroy(); } catch { }
        if (!settled) { settled = true; reject(err); }
      });
    });
  }

  function connectHttpProxyTunnel(p, targetHost, targetPort, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err, sock) => {
        if (settled) return;
        settled = true;
        try { if (sock) sock.destroy(); } catch { }
        reject(err);
      };
      const sock = net.createConnection({ host: p.host, port: p.port }, () => {
        let req = `CONNECT ${targetHost}:${targetPort} HTTP/1.1\r\nHost: ${targetHost}:${targetPort}\r\n`;
        if (p.username || p.password) {
          const auth = Buffer.from(`${p.username || ''}:${p.password || ''}`).toString('base64');
          req += `Proxy-Authorization: Basic ${auth}\r\n`;
        }
        req += 'Proxy-Connection: Keep-Alive\r\n\r\n';
        sock.write(req);
      });
      sock.setTimeout(timeoutMs);
      sock.on('timeout', () => fail(new Error('عدم دریافت پاسخ اینترنت از طریق پروکسی در ۸ ثانیه (Timeout)'), sock));
      let buf = Buffer.alloc(0);
      function onData(chunk) {
        buf = Buffer.concat([buf, chunk]);
        const end = buf.indexOf('\r\n\r\n');
        if (end === -1) {
          if (buf.length > 16384) fail(new Error('پاسخ پروکسی بیش از حد بزرگ است.'), sock);
          return;
        }
        sock.removeListener('data', onData);
        const statusLine = buf.subarray(0, end).toString('utf8').split('\r\n')[0] || '';
        const extra = buf.subarray(end + 4);
        if (/^HTTP\/\d(?:\.\d)? 407(?: |$)/.test(statusLine)) {
          return fail(new Error('نام کاربری یا کلمه عبور پروکسی اشتباه است (Error 407)'), sock);
        }
        if (/^HTTP\/\d(?:\.\d)? 2\d\d(?: |$)/.test(statusLine)) {
          if (extra.length > 0) sock.unshift(extra);
          settled = true;
          return resolve(sock);
        }
        return fail(new Error('خطای سرور پروکسی در تونل HTTPS: ' + statusLine), sock);
      }
      sock.on('data', onData);
      sock.on('error', (err) => fail(err, sock));
    });
  }

  async function testProxyConnection(p) {
    const start = Date.now();
    const host = p.host;
    const port = p.port;
    const ua = buildHarmonizedUserAgent('windows', getActiveEngineVersion());

    if (p.type === 'socks5') {
      try {
        const sock = await connectBridgeSocks5Tunnel(p, 'api.ipify.org', 443);
        const extIp = await httpsGetOverSocket(sock, 'api.ipify.org', '/?format=json', ua, 8000);
        const latency = Date.now() - start;
        const geo = await resolveIpCountry(extIp);
        return { ok: true, latencyMs: latency, type: 'socks5', ip: extIp, country: geo.country, countryCode: geo.countryCode, flag: geo.flag, timezone: geo.timezone || null, city: geo.city || '', isp: geo.isp || '', likelyLinuxExit: isLikelyLinuxExitIsp(geo.isp) };
      } catch (tlsErr) {
        // Fallback to plain HTTP over SOCKS5 if TLS endpoint is unreachable
        try {
          const sock = await connectBridgeSocks5Tunnel(p, 'api.ipify.org', 80);
          const extIp = await new Promise((resolve, reject) => {
            let raw = '';
            sock.setTimeout(8000);
            sock.write(`GET /?format=json HTTP/1.1\r\nHost: api.ipify.org\r\nUser-Agent: ${ua}\r\nConnection: close\r\n\r\n`);
            sock.on('data', (c) => {
              raw += c.toString('utf8');
              if (raw.length > 65536) { sock.destroy(); reject(new Error('پاسخ پروکسی بیش از حد بزرگ است.')); }
            });
            sock.on('end', () => {
              const idx = raw.indexOf('{');
              const endIdx = raw.lastIndexOf('}');
              if (idx !== -1 && endIdx > idx) {
                try {
                  const parsed = JSON.parse(raw.slice(idx, endIdx + 1));
                  if (parsed && parsed.ip) return resolve(parsed.ip);
                } catch { }
              }
              reject(tlsErr);
            });
            sock.on('timeout', () => { sock.destroy(); reject(tlsErr); });
            sock.on('error', () => reject(tlsErr));
          });
          const latency = Date.now() - start;
          const geo = await resolveIpCountry(extIp);
          return { ok: true, latencyMs: latency, type: 'socks5', ip: extIp, country: geo.country, countryCode: geo.countryCode, flag: geo.flag, timezone: geo.timezone || null, city: geo.city || '', isp: geo.isp || '', likelyLinuxExit: isLikelyLinuxExitIsp(geo.isp) };
        } catch (err) {
          const msg = (err && err.code === 'ECONNREFUSED')
            ? 'پورت پروکسی بسته است یا برنامه VPN/V2Ray فعال نیست.'
            : ((err && err.message) || 'خطا در اتصال به پروکسی');
          return { ok: false, error: msg };
        }
      }
    }

    // HTTP / HTTPS Proxy test: try HTTPS CONNECT first, then plain HTTP proxy GET
    try {
      const sock = await connectHttpProxyTunnel(p, 'api.ipify.org', 443, 8000);
      const extIp = await httpsGetOverSocket(sock, 'api.ipify.org', '/?format=json', ua, 8000);
      const latency = Date.now() - start;
      const geo = await resolveIpCountry(extIp);
      return { ok: true, latencyMs: latency, type: 'http', ip: extIp, country: geo.country, countryCode: geo.countryCode, flag: geo.flag, timezone: geo.timezone || null, city: geo.city || '', isp: geo.isp || '', likelyLinuxExit: isLikelyLinuxExitIsp(geo.isp) };
    } catch (connectErr) {
      if (connectErr && /407/.test(connectErr.message || '')) {
        return { ok: false, error: connectErr.message };
      }
      return new Promise((resolve) => {
        let resolved = false;
        const finish = (res) => { if (!resolved) { resolved = true; resolve(res); } };
        const headers = { 'Host': 'api.ipify.org', 'User-Agent': ua };
        if (p.username || p.password) {
          headers['Proxy-Authorization'] = 'Basic ' + Buffer.from(`${p.username || ''}:${p.password || ''}`).toString('base64');
        }
        const req = http.request({ host, port, path: 'http://api.ipify.org/?format=json', method: 'GET', headers, timeout: 8000 }, (res) => {
          if (res.statusCode === 407) {
            return finish({ ok: false, error: 'نام کاربری یا کلمه عبور پروکسی اشتباه است (Error 407: Proxy Authentication Required)' });
          }
          if (res.statusCode >= 500) {
            return finish({ ok: false, error: 'خطای سرور پروکسی در دسترسی به اینترنت (کد ' + res.statusCode + ')' });
          }
          let body = '';
          res.on('data', chunk => { body += chunk; if (body.length > 65536) req.destroy(); });
          res.on('end', async () => {
            const latency = Date.now() - start;
            let extIp = null;
            try {
              const data = JSON.parse(body);
              if (data && data.ip) extIp = data.ip;
            } catch { }
            if (!extIp) return finish({ ok: false, error: connectErr.message || 'پاسخ معتبر از پروکسی دریافت نشد.' });
            const geo = await resolveIpCountry(extIp);
            finish({ ok: true, latencyMs: latency, type: 'http', ip: extIp, country: geo.country, countryCode: geo.countryCode, flag: geo.flag, timezone: geo.timezone || null, city: geo.city || '', isp: geo.isp || '', likelyLinuxExit: isLikelyLinuxExitIsp(geo.isp) });
          });
        });
        req.on('timeout', () => { req.destroy(); finish({ ok: false, error: 'عدم دریافت پاسخ اینترنت از طریق پروکسی در ۸ ثانیه (Timeout)' }); });
        req.on('error', (err) => finish({ ok: false, error: 'خطا در اتصال به پروکسی: ' + (err.code === 'ECONNREFUSED' ? 'پورت پروکسی بسته است.' : (err.message || err)) }));
        req.end();
      });
    }
  }

  // Concurrency + rolling-minute limiter for proxy testing
  const proxyTestTimestamps = [];
  const PROXY_TEST_LIMIT = 200;
  let activeProxyTests = 0;
  const MAX_CONCURRENT_PROXY_TESTS = 8;

  function proxyTestRateLimited() {
    const now = Date.now();
    while (proxyTestTimestamps.length && now - proxyTestTimestamps[0] > 60000) proxyTestTimestamps.shift();
    if (proxyTestTimestamps.length >= PROXY_TEST_LIMIT) return true;
    proxyTestTimestamps.push(now);
    return false;
  }

  async function runRateLimitedProxyTest(p) {
    if (proxyTestRateLimited()) {
      return { ok: false, rateLimited: true, error: 'تعداد تست‌های متوالی بیش از حد مجاز است. کمی صبر کنید.' };
    }
    while (activeProxyTests >= MAX_CONCURRENT_PROXY_TESTS) {
      await new Promise((r) => setTimeout(r, 80));
    }
    activeProxyTests++;
    try {
      return await testProxyConnection(p);
    } finally {
      activeProxyTests--;
    }
  }

  ipcMain.handle('proxy:test', async (e, proxyConfig) => {
    if (!isTrustedSender(e) || isVaultLocked()) return { ok: false, error: 'UNAUTHORIZED' };
    const p = cleanProxy(proxyConfig);
    if (!p) return { ok: false, error: 'مشخصات پروکسی ناقص است (آدرس یا پورت خالی است).' };
    return runRateLimitedProxyTest(p);
  });

  ipcMain.handle('proxies:list', (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return [];
    return loadProxies();
  });

  ipcMain.handle('proxies:save', (e, list) => {
    if (!isTrustedSender(e) || isVaultLocked()) return false;
    if (!Array.isArray(list)) return false;
    const sanitized = list.slice(0, 1000).map((item) => cleanSavedProxyItem(stripProtoKeys(item))).filter(Boolean);
    return saveProxies(sanitized);
  });

  ipcMain.handle('proxies:test', async (e, proxyConfig) => {
    if (!isTrustedSender(e) || isVaultLocked()) return { ok: false, error: 'UNAUTHORIZED' };
    const p = cleanProxy(proxyConfig);
    if (!p) return { ok: false, error: 'مشخصات پروکسی ناقص است (آدرس یا پورت خالی است).' };
    return runRateLimitedProxyTest(p);
  });

  ipcMain.handle('proxies:bulkImport', (e, rawText, defaultType, namePrefix) => {
    if (!isTrustedSender(e)) return { ok: false, added: 0, duplicates: 0, invalid: 0, proxies: [], error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, added: 0, duplicates: 0, invalid: 0, proxies: [], error: 'VAULT_LOCKED' };
    return bulkImportProxiesCore(rawText, defaultType, namePrefix);
  });

  ipcMain.handle('proxies:cleanupDead', (e) => {
    if (!isTrustedSender(e)) return { ok: false, removed: 0, remaining: 0, proxies: [] };
    if (isVaultLocked()) return { ok: false, removed: 0, remaining: 0, proxies: [], error: 'VAULT_LOCKED' };
    return cleanupDeadProxiesCore();
  });

  ipcMain.handle('proxies:assignBulk', (e, profileIds, proxyRef, mode) => {
    if (!isTrustedSender(e)) return { ok: false, updated: 0, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, updated: 0, error: 'VAULT_LOCKED' };
    return assignProxiesBulkCore(profileIds, proxyRef, mode);
  });

  ipcMain.handle('profiles:wipe', async (e, id) => {
    if (!isTrustedSender(e) || isVaultLocked()) return false;
    const pid = String(id || '');
    if (!isValidProfileId(pid)) return false;
    const res = await wipeProfile(pid);
    if (res) appendAuditLog('profile.wiped', { targetId: pid });
    return res;
  });

  ipcMain.handle('profiles:wipeAll', async (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return false;
    const res = await wipeAllSessions();
    if (res) appendAuditLog('profiles.wiped_all', { level: 'warn' });
    return res;
  });

  ipcMain.handle('profiles:randomizeFingerprint', (e, id) => {
    if (!isTrustedSender(e) || isVaultLocked()) return null;
    const pid = String(id || '');
    if (!isValidProfileId(pid)) return null;
    const profiles = loadProfiles();
    const idx = profiles.findIndex((x) => x.id === pid);
    if (idx === -1) return null;
    profiles[idx].fingerprint = generateSmartFingerprint();
    saveProfiles(profiles);
    appendAuditLog('profile.fingerprint_randomized', { targetId: pid, targetName: profiles[idx].name });
    return profiles[idx];
  });

  ipcMain.handle('profiles:launch', async (e, id) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    const pid = String(id || '');
    if (!isValidProfileId(pid)) return { ok: false, error: 'INVALID_ID' };
    const profiles = loadProfiles();
    const p = profiles.find((x) => x.id === pid);
    if (!p) return { ok: false, error: 'NOT_FOUND' };
    const result = await launchProfile(p);
    if (result.ok) {
      p.lastLaunched = Date.now();
      try { saveProfiles(profiles); } catch { }
      appendAuditLog('profile.launched', { targetId: pid, targetName: p.name });
    }
    return result;
  });

  ipcMain.handle('profiles:stop', async (e, id) => {
    if (!isTrustedSender(e) || isVaultLocked()) return { stopped: 0 };
    const pid = String(id || '');
    if (!isValidProfileId(pid)) return { stopped: 0 };
    const stopped = await stopProfileAsync(pid);
    if (stopped > 0) appendAuditLog('profile.stopped', { targetId: pid });
    return { stopped };
  });

  ipcMain.handle('status:running', (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return { running: [], counts: {} };
    return runningSnapshot();
  });

  ipcMain.handle('status:chromium', (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return { found: false };
    const browsers = discoverBrowsers();
    const hasDownloaded = fs.existsSync(CHROMIUM_EXE);
    const engine = browsers[0] || null;
    return {
      found: !!engine,
      path: engine ? engine.path : null,
      name: engine ? `jozmoz (v${engine.majorVersion})` : null,
      kind: engine ? engine.kind : null,
      majorVersion: engine ? engine.majorVersion : null,
      fullVersion: engine ? engine.fullVersion : null,
      isDownloadedChromium: !!(engine && engine.isDownloadedChromium) || hasDownloaded,
      isBrave: !!(engine && engine.isBrave),
      isEdge: false
    };
  });

  ipcMain.handle('status:dataFolder', (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return '';
    return DATA_DIR;
  });

  ipcMain.handle('status:openDataFolder', (e) => {
    if (!isTrustedSender(e) || isVaultLocked()) return;
    shell.openPath(DATA_DIR);
  });

  ipcMain.handle('shell:openExternal', async (e, url) => {
    if (!isTrustedSender(e) || isVaultLocked()) return;
    if (isSafeExternalUrl(url)) {
      return shell.openExternal(url);
    }
  });

  ipcMain.handle('chromium:download', async (e) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    const progress = (p) => {
      try {
        if (!e.sender.isDestroyed()) e.sender.send('chromium:progress', p);
      } catch { }
    };
    try {
      return await downloadChromium(progress, true);
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('ip:detect', async (e, proxyConfig) => {
    if (!isTrustedSender(e)) return { ok: false, error: 'UNAUTHORIZED' };
    if (isVaultLocked()) return { ok: false, error: 'VAULT_LOCKED' };
    const p = cleanProxy(proxyConfig);
    if (p) {
      const res = await runRateLimitedProxyTest(p);
      if (res && res.ok) {
        return {
          ok: true,
          viaProxy: true,
          ip: res.ip,
          country: res.country,
          countryCode: res.countryCode,
          city: res.city,
          isp: res.isp || '',
          likelyLinuxExit: !!(res.likelyLinuxExit || isLikelyLinuxExitIsp(res.isp) || res.ip),
          timezone: res.timezone || null
        };
      }
      return { ok: false, error: (res && res.error) || 'PROXY_DETECT_FAILED' };
    }
    return new Promise((resolve) => {
      const fetchHttps = (url, parseFn, onFail) => {
        const req = https.get(url, { headers: { 'User-Agent': 'PrivateBrowserPro/1.0' }, timeout: 6000 }, (res) => {
          if (res.statusCode !== 200) {
            return onFail(new Error(`HTTP ${res.statusCode}`));
          }
          let d = '';
          res.on('data', (c) => {
            d += c;
            if (d.length > MAX_HTTP_BODY) req.destroy();
          });
          res.on('end', () => {
            try {
              const info = JSON.parse(d);
              const parsed = parseFn(info);
              if (parsed) {
                return resolve({
                  ok: true,
                  ...parsed,
                  likelyLinuxExit: isLikelyLinuxExitIsp(parsed.isp)
                });
              }
              onFail(new Error('Invalid response data'));
            } catch (err) {
              onFail(err);
            }
          });
        });
        req.on('error', onFail);
        req.on('timeout', () => { req.destroy(); onFail(new Error('TIMEOUT')); });
      };

      fetchHttps(
        'https://ipwho.is/',
        (info) => {
          if (info && info.success) {
            return {
              ip: info.ip,
              country: info.country,
              countryCode: info.country_code,
              city: info.city,
              timezone: info.timezone ? info.timezone.id : null,
              isp: info.connection ? info.connection.isp : null
            };
          }
          return null;
        },
        () => {
          fetchHttps(
            'https://ipapi.co/json/',
            (info) => {
              if (info && info.ip && !info.error) {
                return {
                  ip: info.ip,
                  country: info.country_name,
                  countryCode: info.country_code,
                  city: info.city,
                  timezone: info.timezone,
                  isp: info.org
                };
              }
              return null;
            },
            (err) => {
              resolve({ ok: false, error: (err && err.message) || 'FAILED' });
            }
          );
        }
      );
    });
  });
}


