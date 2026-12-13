const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Core Profiles
  listProfiles: () => ipcRenderer.invoke('profiles:list'),
  createProfile: (p) => ipcRenderer.invoke('profiles:create', p),
  updateProfile: (id, updates) => ipcRenderer.invoke('profiles:update', id, updates),
  deleteProfile: (id) => ipcRenderer.invoke('profiles:delete', id),
  wipeProfile: (id) => ipcRenderer.invoke('profiles:wipe', id),
  wipeAllSessions: () => ipcRenderer.invoke('profiles:wipeAll'),
  cloneProfile: (id) => ipcRenderer.invoke('profiles:clone', id),
  randomizeFingerprint: (id) => ipcRenderer.invoke('profiles:randomizeFingerprint', id),
  launchProfile: (id) => ipcRenderer.invoke('profiles:launch', id),
  stopProfile: (id) => ipcRenderer.invoke('profiles:stop', id),

  // Profile Organization & Bulk Actions
  bulkUpdateProfiles: (ids, updates) => ipcRenderer.invoke('profiles:bulkUpdate', ids, updates),
  bulkDeleteProfiles: (ids) => ipcRenderer.invoke('profiles:bulkDelete', ids),
  bulkLaunchProfiles: (ids) => ipcRenderer.invoke('profiles:bulkLaunch', ids),
  bulkStopProfiles: (ids) => ipcRenderer.invoke('profiles:bulkStop', ids),
  selectExtensionDir: () => ipcRenderer.invoke('dialog:selectExtensionDir'),

  // Storage, Cache & Cookies Manager
  getProfileStorageInfo: (id) => ipcRenderer.invoke('profile:storageInfo', id),
  clearProfileCache: (id) => ipcRenderer.invoke('profile:clearCache', id),
  exportProfileCookies: (id, format) => ipcRenderer.invoke('profile:exportCookies', id, format),
  importProfileCookies: (id, content, format) => ipcRenderer.invoke('profile:importCookies', id, content, format),

  // Proxies & Network
  testProxy: (proxy) => ipcRenderer.invoke('proxy:test', proxy),
  listProxies: () => ipcRenderer.invoke('proxies:list'),
  saveProxies: (list) => ipcRenderer.invoke('proxies:save', list),
  testProxyItem: (proxy) => ipcRenderer.invoke('proxies:test', proxy),
  bulkImportProxies: (rawText, defaultType, namePrefix) => ipcRenderer.invoke('proxies:bulkImport', rawText, defaultType, namePrefix),
  cleanupDeadProxies: () => ipcRenderer.invoke('proxies:cleanupDead'),
  assignProxiesBulk: (profileIds, proxyRef, mode) => ipcRenderer.invoke('proxies:assignBulk', profileIds, proxyRef, mode),
  detectIpInfo: (proxy) => ipcRenderer.invoke('ip:detect', proxy),

  // Security Center, Encrypted Vault & Audit Log
  getVaultStatus: () => ipcRenderer.invoke('vault:status'),
  setVaultPassword: (password, currentPassword) => ipcRenderer.invoke('vault:setPassword', password, currentPassword),
  unlockVault: (password) => ipcRenderer.invoke('vault:unlock', password),
  lockVault: () => ipcRenderer.invoke('vault:lock'),
  disableVault: (currentPassword) => ipcRenderer.invoke('vault:disable', currentPassword),
  exportVaultBundle: (password, options) => ipcRenderer.invoke('vault:exportBundle', password, options),
  importVaultBundle: (password, bundleInput) => ipcRenderer.invoke('vault:importBundle', password, bundleInput),
  listAuditLogs: (filter) => ipcRenderer.invoke('audit:list', filter),
  clearAuditLogs: () => ipcRenderer.invoke('audit:clear'),

  // Optional Local Automation API
  getApiStatus: (includeToken = false) => ipcRenderer.invoke('api:status', includeToken === true),
  configureApi: (config) => ipcRenderer.invoke('api:configure', config),
  rotateApiToken: () => ipcRenderer.invoke('api:rotateToken'),

  // Engine Status, Paths & Events
  getRunning: () => ipcRenderer.invoke('status:running'),
  getActiveWindows: () => ipcRenderer.invoke('status:running').then((res) => (res && Array.isArray(res.running) ? res.running : [])),
  getChromiumStatus: () => ipcRenderer.invoke('status:chromium'),
  getDataFolder: () => ipcRenderer.invoke('status:dataFolder'),
  openDataFolder: () => ipcRenderer.invoke('status:openDataFolder'),
  downloadChromium: () => ipcRenderer.invoke('chromium:download'),
  onChromiumProgress: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const handler = (e, progress) => cb(progress);
    ipcRenderer.on('chromium:progress', handler);
    return () => ipcRenderer.removeListener('chromium:progress', handler);
  },
  onBrowserStatus: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const handler = (e, snapshot) => cb(snapshot);
    ipcRenderer.on('browser:status', handler);
    return () => ipcRenderer.removeListener('browser:status', handler);
  },
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url)
});
