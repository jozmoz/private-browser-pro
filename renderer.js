(function () {
  'use strict';

  var COLORS = ['#4f8cff', '#22c55e', '#f59e0b', '#ef4444', '#a78bfa', '#ec4899', '#14b8a6', '#eab308'];

  var GPU_MAP = {
    'nvidia-rtx4090': {
      name: 'NVIDIA GeForce RTX 4090',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx4080': {
      name: 'NVIDIA GeForce RTX 4080',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx4070': {
      name: 'NVIDIA GeForce RTX 4070',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx4060ti': {
      name: 'NVIDIA GeForce RTX 4060 Ti',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx3080': {
      name: 'NVIDIA GeForce RTX 3080',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx3070': {
      name: 'NVIDIA GeForce RTX 3070',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx3060': {
      name: 'NVIDIA GeForce RTX 3060',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-rtx3050-lap': {
      name: 'NVIDIA GeForce RTX 3050 Laptop GPU',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'nvidia-gtx1660s': {
      name: 'NVIDIA GeForce GTX 1660 SUPER',
      vendor: 'Google Inc. (NVIDIA)',
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'amd-rx7900xtx': {
      name: 'AMD Radeon RX 7900 XTX',
      vendor: 'Google Inc. (AMD)',
      renderer: 'ANGLE (AMD, AMD Radeon RX 7900 XTX Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'amd-rx7800': {
      name: 'AMD Radeon RX 7800 XT',
      vendor: 'Google Inc. (AMD)',
      renderer: 'ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'amd-rx6700xt': {
      name: 'AMD Radeon RX 6700 XT',
      vendor: 'Google Inc. (AMD)',
      renderer: 'ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'amd-rx6600': {
      name: 'AMD Radeon RX 6600',
      vendor: 'Google Inc. (AMD)',
      renderer: 'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'intel-arc-a770': {
      name: 'Intel(R) Arc(TM) A770 Graphics',
      vendor: 'Google Inc. (Intel)',
      renderer: 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'intel-arc-a750': {
      name: 'Intel(R) Arc(TM) A750 Graphics',
      vendor: 'Google Inc. (Intel)',
      renderer: 'ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'intel-iris-xe': {
      name: 'Intel(R) Iris(R) Xe Graphics',
      vendor: 'Google Inc. (Intel)',
      renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A8) Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'intel-uhd-770': {
      name: 'Intel(R) UHD Graphics 770',
      vendor: 'Google Inc. (Intel)',
      renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 770 Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    'apple-m3-max': {
      name: 'Apple M3 Max',
      vendor: 'Apple Inc.',
      renderer: 'ANGLE (Apple, Apple M3 Max, OpenGL 4.1)'
    },
    'apple-m3': {
      name: 'Apple M3 Pro',
      vendor: 'Apple Inc.',
      renderer: 'ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)'
    },
    'apple-m2-pro': {
      name: 'Apple M2 Pro',
      vendor: 'Apple Inc.',
      renderer: 'ANGLE (Apple, Apple M2 Pro, OpenGL 4.1)'
    },
    'apple-m1': {
      name: 'Apple M1',
      vendor: 'Apple Inc.',
      renderer: 'ANGLE (Apple, Apple M1, OpenGL 4.1)'
    }
  };

  var currentLang = localStorage.getItem('app_lang') || 'en';

  var I18N = {
    en: {
      appTitle: 'jozmoz',
      appSubtitle: 'Browser profile manager',
      langToggle: 'فارسی',
      browserEngine: 'Engine:',
      execMode: 'Isolation:',
      execZeroData: 'Per-Profile Sandboxed',
      runningCount: 'Active:',
      securityCenterBtn: 'Security Center',
      btnLockNow: 'Lock',
      menuBundleExportImport: 'Export / Import .jozmoz',
      menuAuditLog: 'Activity Audit Log',
      wipeAllBtn: 'Clean All Sessions',
      dataFolderBtn: 'Data Folder',
      contactAdminBtn: 'Contact Admin',
      contactAdminLink: 'Support & Admin: @jozm0z',
      downloadChromiumBtn: 'Download Browser Engine',
      profilesTitle: 'Profiles',
      findProfile: 'Find a profile',
      profileDetails: 'Details',
      searchPlaceholder: 'Search profiles, groups, tags, proxies or GPUs…',
      sidebarQuickFilters: 'Quick Views',
      allProfiles: 'All Profiles',
      pinnedProfiles: 'Pinned / Favorites',
      sidebarGroups: 'Groups & Folders',
      allGroups: 'All Groups',
      ungrouped: 'Ungrouped',
      sidebarStatuses: 'Profile Status',
      statusAll: 'All',
      statusReady: 'Ready',
      statusRunning: 'Running',
      statusReview: 'Review',
      statusArchived: 'Archived',
      selectAll: 'Select All',
      clearSelection: 'Clear',
      bulkLaunch: 'Launch',
      bulkStop: 'Stop',
      bulkAssignProxyOpt: 'Assign Proxy…',
      bulkProxyRoundRobin: '↻ Round-Robin (Alive Proxies)',
      bulkProxyClear: '✕ Clear Proxy',
      bulkSetStatusOpt: 'Set Status…',
      bulkGroupPlaceholder: 'Group name...',
      bulkSetGroupBtn: 'Set Group',
      bulkDelete: 'Delete',
      applyBtn: 'Apply',
      filterByTag: 'Tags',
      all: 'All',
      emptyTitle: 'No browser profiles yet',
      emptyDesc: 'Create your first private profile. Each browser has a dedicated digital identity and preserves your logins & history.',
      emptyBtn: 'Create First Profile',
      newCardTitle: 'New Profile',
      newCardDesc: 'Create an isolated browser identity',
      noResTitle: 'No profiles found',
      noResDesc: 'Try clearing filters or searching for another name, group, tag, or GPU spec.',
      resetFiltersBtn: 'Reset Filters',
      footerCredit: 'jozmoz Pro | Multi-Profile Anti-Detect & Privacy Engine',
      confirm: 'Confirm',
      cancel: 'Cancel',
      close: 'Close',
      createTitle: 'Create New Profile',
      editTitle: 'Edit Profile',
      saveCreate: 'Create Profile',
      saveEdit: 'Save Changes',
      deleteProfileBtn: 'Delete Profile',
      neverLaunched: 'Never launched',
      lastLaunched: 'Last launched',
      deleteTitle: 'Delete Profile',
      deleteMsg: 'Are you sure you want to delete profile "{name}" and its identity?',
      bulkDeleteTitle: 'Delete Selected Profiles',
      bulkDeleteMsg: 'Are you sure you want to permanently delete {count} selected profile(s)?',
      wipeTitle: 'Wipe Profile Data',
      wipeMsg: 'Wipe all saved cookies, sessions, and temporary files for "{name}"?',
      wipeAllTitle: 'Wipe All Sessions and Data',
      wipeAllMsg: 'Are you sure? All running browsers will stop and all cache, cookies, and session folders will be purged.',
      activeBadge: '● Active',
      launchBtn: 'Launch',
      stopBtn: 'Stop Browser',
      launching: 'Launching…',
      stopping: 'Stopping…',
      cloneBtn: 'Clone',
      editBtn: 'Edit',
      randomizeBtn: 'New Identity',
      wipeBtn: 'Wipe',
      deleteBtn: 'Delete',
      cleanCacheShort: 'Clean Cache',
      clearDataShort: 'Clear Data',
      btnClearProfileData: 'Clear All Data',
      persistentChip: 'Persistent',
      ephemeralChip: 'Ephemeral',
      engineReady: 'Engine Ready',
      engineNotFound: 'Engine Needed',
      noBrowserBanner: 'Dedicated jozmoz browser engine is required. Please download or configure it to launch profiles.',
      dismiss: 'Dismiss',
      downloadPreparing: 'Preparing download…',
      secGeneral: '1. General Information',
      lblProfileName: 'Profile Name',
      placeholderName: 'e.g.: Main Account, Trading, Telegram, Work',
      maxChars: 'max 60 characters',
      lblProfileStatus: 'Status',
      lblProfileGroup: 'Group / Folder',
      placeholderGroup: 'e.g.: Clients, E-Commerce, Crypto',
      chkPinned: '★ Pin profile to top / favorites',
      lblColorTag: 'Color Tag',
      lblStartupUrls: 'Startup Tabs & URLs',
      btnAddStartupUrl: '＋ Add Tab URL',
      hintStartupUrl: 'If left empty, the secure private start page will open. Add multiple URLs to launch several tabs at once.',
      lblSaveData: 'Persistent Storage (History, cookies, and logins remain saved)',
      hintSaveData: 'When enabled, accounts and cookies persist across sessions. When unchecked, session is 100% ephemeral and destroyed on close.',
      lblDiskUsage: 'Disk Storage:',
      btnSafeCleanCache: 'Safe Cache Clean (Keep Logins)',
      lblTags: 'Tags',
      lblTagsOptional: '(Comma separated - e.g.: Crypto, Work, Social)',
      placeholderTags: 'Crypto, Social, Main',
      lblNotes: 'Notes & Reminders',
      lblOptional: '(Optional)',
      placeholderNotes: 'Account notes, recovery email, credentials reminder...',
      secFingerprint: '2. Digital Identity & Anti-Detect Fingerprint',
      btnAutoDetectIp: 'Auto-Detect with IP',
      btnSmartRandomize: 'Smart Randomize',
      btnGoogleSafePersona: 'Google & Gmail Safe',
      btnWhoerVpnSafe: 'Whoer & VPN 100%',
      osNoticeTitle: 'OS & Network Consistency Notice:',
      osNoticeDesc: 'Font metrics and network latency depend on host OS fonts and physical proxy/VPN distance. For highest trust on Windows hosts, match the profile OS to Windows or run on a native environment.',
      lblOs: 'Operating System',
      lblResolution: 'Monitor Resolution',
      lblTimezone: 'Timezone (Sync with IP / Proxy)',
      lblLanguage: 'Browser Language',
      lblGpu: 'Graphics Card & WebGL Renderer',
      lblCores: 'CPU Cores',
      lblMemory: 'Device Memory (RAM)',
      chkCaptchaSafe: 'Cloudflare Turnstile & Captcha Safe Compatibility',
      chkCanvasNoise: 'Canvas Noise Protection',
      chkAudioNoise: 'AudioContext Noise Protection',
      chkWebglNoise: 'WebGL Buffer Emulation',
      chkWebrtcProtection: 'WebRTC IP Leak Protection',
      chkDnsProtection: 'DNS Leak Protection & Secure DoH',
      secProxy: '3. Proxy Settings (Optional)',
      chkProxyEnabled: 'Use dedicated proxy for this browser',
      lblProxyType: 'Proxy Type',
      lblProxyHost: 'Host / Server IP',
      lblProxyPort: 'Port',
      lblProxyUser: 'Username',
      lblProxyPass: 'Password',
      lblProxyName: 'Proxy Name / Label',
      placeholderProxyName: 'e.g. USA AWS Residential',
      placeholderBulkProxyName: 'Optional proxy name / prefix (e.g. USA AWS)',
      proxyUnnamed: 'Unnamed',
      proxyRenamed: 'Proxy name updated.',
      btnTestProxy: 'Test Proxy Connection',
      secExtensions: '4. Custom Unpacked Extensions',
      btnBrowseExtFolder: 'Browse Folder',
      hintExtensions: 'Load unpacked Chromium MV3/MV2 extension folders specifically for this profile (loaded alongside jozmoz anti-detect stealth engine).',
      placeholderExtPath: 'C:\\path\\to\\unpacked-extension',
      btnAddExt: '＋ Add',
      secCookies: '5. Cookie Manager (JSON & Netscape)',
      btnOpenCookiesModal: 'Import / Export Cookies',
      hintCookiesModal: 'Import or export cookies in JSON or Netscape HTTP Cookie File format for this profile. Save the profile first before managing cookies on a brand new profile.',
      secProfileActivity: 'Profile Activity Timeline',
      btnRefresh: '↻ Refresh',
      noteTitle: 'jozmoz Profile Isolation & Storage:',
      noteDesc: 'In persistent mode, logins and cookies are isolated in dedicated profile storage. In ephemeral mode, all session data is permanently destroyed upon browser exit.',
      toolsMenu: 'Tools',
      tabGeneral: 'General & Storage',
      tabFingerprint: 'Identity & Hardware',
      tabProxy: 'Network',
      bandwidthTitle: 'Web speed limits',
      downloadLimit: 'Download (KiB/s)',
      uploadLimit: 'Upload (KiB/s)',
      bandwidthHint: 'Shared across tabs from the next launch, with or without a proxy. Blank or 0 means unlimited. 1024 KiB/s = 1 MiB/s.',
      invalidBandwidth: 'Enter a whole number from 0 to 1,048,576 KiB/s.',
      tabExtensions: 'Extensions & Cookies',
      tabActivity: 'Activity Timeline',
      menuCookies: 'Cookies (Import/Export)',
      menuCleanCache: 'Safe Cache Clean',
      menuClone: 'Clone Profile',
      menuRandomize: 'New Digital Identity',
      menuWipe: 'Wipe Session Data',
      menuDelete: 'Delete Profile',
      proxyManagerBtn: 'Proxy Manager',
      proxyManagerTitle: 'Proxy Manager & Speed Test',
      btnTestAllProxies: 'Test All',
      btnSortProxiesByPing: 'Sort by Ping',
      btnAddProxies: '＋ Add Proxies',
      btnClearDead: 'Remove Dead',
      btnRoundRobinAssign: '↻ Assign Alive to Selected',
      proxyFilterPlaceholder: 'Filter IP, host, country, ISP...',
      bulkImportTitle: 'Bulk Import Proxies',
      bulkImportHint: 'Supported formats: http://host:port:user:pass, socks5://user:pass@host:port, Name | host:port:user:pass, host:port (one per line)',
      lblDefaultProtocol: 'Default Protocol:',
      btnImportProxies: 'Import Proxies',
      thStatus: 'Status / Ping',
      thProtocol: 'Protocol',
      thHostPort: 'Host & Port',
      thCountry: 'Country / ISP',
      thAuth: 'Auth',
      thActions: 'Actions',
      proxyEmptyTitle: 'No Proxies Added Yet',
      proxyEmptyDesc: 'Click "Add Proxies" to paste your proxy list in bulk. You can test latency, detect countries & ISPs, and bulk-assign them to browser profiles.',
      btnClearAll: 'Clear All',
      lblSelectFromManager: 'Select Saved Proxy:',
      btnManageProxies: 'Open Proxy Manager',
      optCustomProxy: '-- Manual Configuration --',
      testingProgress: 'Testing {current} of {total} proxies...',
      testCompleted: 'Batch test completed: {alive} alive, {dead} dead.',
      noDeadProxies: 'No dead proxies found to remove.',
      deadProxiesRemoved: 'Removed {count} dead proxies.',
      allProxiesCleared: 'All proxies have been cleared.',
      confirmClearProxiesTitle: 'Clear All Proxies',
      confirmClearProxiesMsg: 'Are you sure you want to remove all saved proxies?',
      proxiesImported: 'Imported {added} new proxies ({dups} duplicates, {invalid} invalid).',
      noValidProxiesFound: 'No valid proxies found in the text.',
      proxyCopied: 'Proxy copied to clipboard.',
      proxyDeleted: 'Proxy deleted.',
      proxyAutoFilled: 'Proxy auto-filled from manager!',
      cookieModalTitle: 'Cookie Import & Export',
      cookieTabImport: 'Import Cookies',
      cookieTabExport: 'Export Cookies',
      lblCookieFormat: 'Format',
      optCookieAuto: 'Auto-Detect (JSON / Netscape)',
      btnLoadCookieFile: 'Load from File (.json / .txt)',
      lblCookiePaste: 'Paste Cookies',
      btnDoImportCookies: 'Import Cookies to Profile',
      lblCookieExportFormat: 'Export Format',
      btnFetchCookies: '↻ Read Profile Cookies',
      lblCookieOutput: 'Exported Output',
      btnCopy: 'Copy',
      btnDownloadFile: 'Save File',
      lockScreenTitle: 'Workspace locked',
      lockScreenDesc: 'Enter your master password to access your profiles.',
      retryVaultStatus: 'Try again',
      showMasterPassword: 'Show',
      hideMasterPassword: 'Hide',
      lblMasterPassword: 'Master Password',
      placeholderMasterPass: 'Enter Master Password',
      btnUnlockApp: 'Unlock workspace',
      lockNotConfigured: 'App Lock: Off',
      lockEnabledPill: 'App Lock: On',
      apiDisabledShort: 'Local API: Off',
      apiEnabledShort: 'Local API: :{port}',
      securityCenterTitle: 'Security Center & Automation',
      securityCenterSubtitle: 'Manage workspace access, backups and local automation.',
      secTabLock: 'App lock',
      secTabBundle: 'Encrypted bundles',
      secTabAudit: 'Activity log',
      secTabApi: 'Local API',
      secLockHeading: 'Workspace access',
      secLockDesc: 'Require a master password to view profiles, manage proxies or launch a browser.',
      btnLockWorkspaceNow: 'Lock now',
      secSetPassTitle: 'Set a master password',
      lblCurrentPassword: 'Current Password',
      lblNewPassword: 'New Master Password',
      lblConfirmPassword: 'Confirm Master Password',
      btnSaveMasterPass: 'Save Master Password',
      secDisablePassTitle: 'Disable App Lock',
      secDisablePassDesc: 'Enter your current Master Password to remove the workspace lock.',
      btnDisableMasterPass: 'Disable App Lock',
      bundleExportTitle: 'Export Encrypted .jozmoz Bundle',
      bundleExportDesc: 'Package selected or all profiles (and optional saved proxies) into an AES-256 encrypted .jozmoz archive.',
      lblBundleScope: 'Profiles to Export',
      optBundleAll: 'All Profiles',
      optBundleSelected: 'Currently Selected Profiles',
      chkIncludeProxies: 'Include saved proxies in encrypted bundle',
      lblBundlePassphrase: 'Passphrase',
      lblConfirmPassphrase: 'Confirm Passphrase',
      btnExportBundle: 'Export .jozmoz Bundle',
      bundleImportTitle: 'Import Encrypted .jozmoz Bundle',
      bundleImportDesc: 'Restore profiles, identities, and proxies from an encrypted .jozmoz bundle file.',
      chkBundleMerge: 'Merge with existing profiles (uncheck to replace)',
      btnChooseBundleFile: 'Optional: Pick .jozmoz File (or use Native Dialog below)',
      btnImportBundle: 'Choose & Import .jozmoz Bundle',
      auditLogTitle: 'Security & Activity Audit Log',
      auditFilterPlaceholder: 'Filter events or profiles...',
      btnClearLog: 'Clear Log',
      thTime: 'Time',
      thEvent: 'Event',
      thProfile: 'Profile',
      thDetails: 'Details',
      auditEmptyTitle: 'No audit events recorded yet',
      apiTitle: 'Optional Local Loopback Automation API',
      apiLoopbackBadge: 'Strictly 127.0.0.1 Only',
      apiDesc: 'Allow local scripts, Playwright/Puppeteer, or automation tools on this machine to list, launch, and stop profiles over HTTP using Bearer Token authentication.',
      chkApiEnabled: 'Enable Local Automation HTTP Server (127.0.0.1)',
      lblApiPort: 'Port (1024–65535)',
      lblApiToken: 'Bearer Token',
      btnRotateToken: '↻ Rotate',
      btnSaveApi: 'Save API Settings',
      apiQuickRef: 'Quick Endpoint Reference'
    },
    fa: {
      appTitle: 'jozmoz',
      appSubtitle: 'مدیریت پروفایل‌های مرورگر',
      langToggle: 'English',
      browserEngine: 'موتور:',
      execMode: 'ایزولاسیون:',
      execZeroData: 'سندباکس اختصاصی هر پروفایل',
      runningCount: 'در حال اجرا:',
      securityCenterBtn: 'مرکز امنیت',
      btnLockNow: 'قفل',
      menuBundleExportImport: 'خروجی / ورود فایل .jozmoz',
      menuAuditLog: 'گزارش رویدادهای امنیتی',
      wipeAllBtn: 'پاک‌سازی همه نشست‌ها',
      dataFolderBtn: 'پوشه داده‌ها',
      contactAdminBtn: 'ارتباط با ادمین',
      contactAdminLink: 'پشتیبانی و ارتباط با ادمین: jozm0z@',
      downloadChromiumBtn: 'دانلود موتور مرورگر',
      profilesTitle: 'پروفایل‌ها',
      findProfile: 'یافتن پروفایل',
      profileDetails: 'جزئیات',
      searchPlaceholder: 'جست‌وجو در نام پروفایل، گروه، تگ‌ها، پروکسی یا گرافیک…',
      sidebarQuickFilters: 'نمایش سریع',
      allProfiles: 'همه پروفایل‌ها',
      pinnedProfiles: 'پین‌شده‌ها / برگزیده',
      sidebarGroups: 'گروه‌ها و پوشه‌ها',
      allGroups: 'همه گروه‌ها',
      ungrouped: 'بدون گروه',
      sidebarStatuses: 'وضعیت پروفایل',
      statusAll: 'همه',
      statusReady: 'آماده',
      statusRunning: 'در حال اجرا',
      statusReview: 'نیاز به بررسی',
      statusArchived: 'بایگانی‌شده',
      selectAll: 'انتخاب همه',
      clearSelection: 'لغو انتخاب',
      bulkLaunch: 'اجرای گروهی',
      bulkStop: 'توقف گروهی',
      bulkAssignProxyOpt: 'تخصیص پروکسی…',
      bulkProxyRoundRobin: '↻ چرخشی (پروکسی‌های فعال)',
      bulkProxyClear: '✕ حذف پروکسی',
      bulkSetStatusOpt: 'تغییر وضعیت…',
      bulkGroupPlaceholder: 'نام گروه...',
      bulkSetGroupBtn: 'ثبت گروه',
      bulkDelete: 'حذف گروهی',
      applyBtn: 'اعمال',
      filterByTag: 'برچسب‌ها',
      all: 'همه',
      emptyTitle: 'هنوز هیچ مرورگری نساخته‌اید',
      emptyDesc: 'اولین پروفایل خصوصی خود را بسازید؛ هر مرورگر دارای اثرانگشت دیجیتال اختصاصی بوده و تاریخچه و کوکی‌های شما به صورت امن ذخیره می‌ماند.',
      emptyBtn: 'ساخت اولین مرورگر',
      newCardTitle: 'مرورگر جدید',
      newCardDesc: 'ساخت پروفایل با هویت مجزا و تفکیک کامل',
      noResTitle: 'نتیجه‌ای پیدا نشد',
      noResDesc: 'فیلترها را پاک کنید یا نام، گروه، تگ یا مشخصه دیگری را جست‌وجو کنید.',
      resetFiltersBtn: 'پاک‌سازی فیلترها',
      footerCredit: 'مرورگر امن jozmoz Pro | ضدتشخیص و مدیریت چندپروفایلی',
      confirm: 'تأیید',
      cancel: 'انصراف',
      close: 'بستن',
      createTitle: 'ساخت مرورگر جدید',
      editTitle: 'ویرایش مرورگر',
      saveCreate: 'ساخت مرورگر',
      saveEdit: 'ذخیره تغییرات',
      deleteProfileBtn: 'حذف این مرورگر',
      neverLaunched: 'هرگز اجرا نشده',
      lastLaunched: 'آخرین اجرا',
      deleteTitle: 'حذف مرورگر',
      deleteMsg: 'مرورگر «{name}» به همراه هویت اختصاصی آن حذف شود؟',
      bulkDeleteTitle: 'حذف گروهی پروفایل‌ها',
      bulkDeleteMsg: 'آیا از حذف دائمی {count} پروفایل انتخاب‌شده اطمینان دارید؟',
      wipeTitle: 'پاک‌سازی داده‌های مرورگر',
      wipeMsg: 'تمامی کوکی‌ها، نشست‌ها و فایل‌های ذخیره‌شده مرورگر «{name}» پاک‌سازی شوند؟',
      wipeAllTitle: 'پاک‌سازی کامل همه نشست‌ها و داده‌ها',
      wipeAllMsg: 'آیا اطمینان دارید؟ تمامی مرورگرهای در حال اجرا متوقف شده و کلیه پوشه‌های نشست به طور قطعی منهدم خواهند شد.',
      activeBadge: '● فعال',
      launchBtn: 'اجرا',
      stopBtn: 'توقف مرورگر',
      launching: 'در حال آماده‌سازی…',
      stopping: 'در حال توقف…',
      cloneBtn: 'تکثیر',
      editBtn: 'ویرایش',
      randomizeBtn: 'هویت جدید',
      wipeBtn: 'پاک‌سازی',
      deleteBtn: 'حذف',
      cleanCacheShort: 'پاک‌سازی کش',
      clearDataShort: 'پاک کردن دیتا',
      btnClearProfileData: 'پاک کردن کل دیتا',
      persistentChip: 'داده پایدار',
      ephemeralChip: 'یک‌بار مصرف',
      engineReady: 'موتور آماده است',
      engineNotFound: 'نیازمند دانلود موتور',
      noBrowserBanner: 'استفاده از پروفایل‌ها نیازمند موتور اختصاصی jozmoz است. لطفاً موتور مرورگر را دانلود یا تنظیم نمایید.',
      dismiss: 'بستن',
      downloadPreparing: 'در حال آماده‌سازی دانلود…',
      secGeneral: '۱. اطلاعات عمومی مرورگر',
      lblProfileName: 'نام مرورگر',
      placeholderName: 'مثلاً: اکانت شماره ۱، ترید، تلگرام، اینستاگرام',
      maxChars: 'حداکثر ۶۰ نویسه',
      lblProfileStatus: 'وضعیت',
      lblProfileGroup: 'گروه / پوشه',
      placeholderGroup: 'مثلاً: مشتریان، فروشگاه، کریپتو',
      chkPinned: '★ پین کردن پروفایل در بالای فهرست',
      lblColorTag: 'رنگ نشانگر',
      lblStartupUrls: 'تب‌ها و آدرس‌های شروع',
      btnAddStartupUrl: '＋ افزودن تب جدید',
      hintStartupUrl: 'در صورت خالی بودن، صفحه شروع امن و اختصاصی باز می‌شود. می‌توانید چند آدرس برای باز شدن هم‌زمان چند تب اضافه کنید.',
      lblSaveData: 'ذخیره‌سازی دائمی تاریخچه، کوکی‌ها و لاگین‌های مرورگر (Persistent Data)',
      hintSaveData: 'در صورت فعال بودن، حساب‌ها، تاریخچه و کوکی‌ها بعد از بستن مرورگر ذخیره می‌مانند. اگر خاموش باشد، مرورگر یک‌بار مصرف خواهد بود.',
      lblDiskUsage: 'فضای دیسک:',
      btnSafeCleanCache: 'پاک‌سازی امن کش (حفظ لاگین‌ها)',
      lblTags: 'برچسب‌ها (Tags)',
      lblTagsOptional: '(با کاما جدا کنید - مثلاً: اینستاگرام، ترید، گوگل)',
      placeholderTags: 'اینستاگرام، کریپتو، اکانت اصلی',
      lblNotes: 'یادداشت‌ها و نکات کاربری (Notes)',
      lblOptional: '(اختیاری)',
      placeholderNotes: 'یادداشت‌های اختصاصی، ایمیل بازیابی، نکات اکانت...',
      secFingerprint: '۲. هویت دیجیتال و اثر انگشت (Anti-Detect Fingerprint)',
      btnAutoDetectIp: 'تنظیم خودکار با آی‌پی',
      btnSmartRandomize: 'تولید هویت هوشمند',
      btnGoogleSafePersona: 'پرسونای امن گوگل/جیمیل',
      btnWhoerVpnSafe: 'Whoer و VPN ۱۰۰٪',
      osNoticeTitle: 'هشدار سازگاری سیستم‌عامل و شبکه:',
      osNoticeDesc: 'متریک فونت‌ها به فونت‌های سیستم‌عامل میزبان و تأخیر شبکه به فاصله فیزیکی پروکسی/VPN وابسته است. برای بالاترین اعتماد روی ویندوز، سیستم‌عامل پروفایل را روی ویندوز بگذارید یا در محیط بومی اجرا کنید.',
      lblOs: 'سیستم‌عامل فرضی',
      lblResolution: 'وضوح مانیتور (Resolution)',
      lblTimezone: 'منطقه زمانی (Timezone - مطابق با آی‌پی/پروکسی)',
      lblLanguage: 'زبان مرورگر (Language)',
      lblGpu: 'کارت گرافیک و WebGL (Renderer)',
      lblCores: 'تعداد هسته‌های پردازنده (CPU Cores)',
      lblMemory: 'میزان حافظه رم (RAM)',
      chkCaptchaSafe: 'سازگاری کامل با کلودفلر و حل تضمینی کپچا (Cloudflare Turnstile & Captcha Safe)',
      chkCanvasNoise: 'محافظت از بوم (Canvas Noise Protection)',
      chkAudioNoise: 'محافظت از اثرانگشت صوتی (AudioContext Noise)',
      chkWebglNoise: 'شبیه‌سازی بافر WebGL',
      chkWebrtcProtection: 'جلوگیری از افشای IP در WebRTC',
      chkDnsProtection: 'جلوگیری قطعی از نشت DNS (DNS Leak Protection & Secure DoH)',
      secProxy: '۳. تنظیمات پروکسی (اختیاری)',
      chkProxyEnabled: 'استفاده از پروکسی اختصاصی برای این مرورگر',
      lblProxyType: 'نوع پروکسی',
      lblProxyHost: 'آدرس سرور (Host / IP)',
      lblProxyPort: 'پورت (Port)',
      lblProxyUser: 'نام کاربری',
      lblProxyPass: 'کلمه عبور',
      lblProxyName: 'نام / برچسب پروکسی',
      placeholderProxyName: 'مثلاً: پروکسی آمریکا AWS',
      placeholderBulkProxyName: 'نام دلخواه پروکسی / پیشوند (اختیاری، مثلاً USA AWS)',
      proxyUnnamed: 'بدون نام',
      proxyRenamed: 'نام پروکسی ذخیره شد.',
      btnTestProxy: 'تست زنده پینگ و اتصال پروکسی',
      secExtensions: '۴. افزونه‌های اختصاصی (Unpacked Extensions)',
      btnBrowseExtFolder: 'انتخاب پوشه',
      hintExtensions: 'پوشه افزونه‌های اکسترکت‌شده (MV3/MV2) را مخصوص همین پروفایل اضافه کنید تا همراه موتور ضدتشخیص jozmoz بارگذاری شوند.',
      placeholderExtPath: 'C:\\path\\to\\unpacked-extension',
      btnAddExt: '＋ افزودن',
      secCookies: '۵. مدیریت کوکی‌ها (JSON و Netscape)',
      btnOpenCookiesModal: 'ورود / خروجی کوکی‌ها',
      hintCookiesModal: 'کوکی‌های این پروفایل را با فرمت JSON یا Netscape وارد یا خروجی بگیرید. برای پروفایل جدید ابتدا آن را ذخیره کنید.',
      secProfileActivity: 'تاریخچه فعالیت پروفایل',
      btnRefresh: '↻ بروزرسانی',
      noteTitle: 'ایزولاسیون کامل و ماندگاری هوشمند jozmoz:',
      noteDesc: 'در حالت ذخیره‌سازی پایدار، تمامی لاگین‌ها، کوکی‌ها و تاریخچه‌های شما در پوشه امن اختصاصی ذخیره می‌مانند تا هر زمان مایل بودید با «🧹 پاک‌سازی» ریست شوند.',
      toolsMenu: 'ابزارها',
      tabGeneral: 'عمومی و ذخیره‌سازی',
      tabFingerprint: 'هویت و سخت‌افزار',
      tabProxy: 'شبکه',
      bandwidthTitle: 'محدودیت سرعت وب',
      downloadLimit: 'دانلود (KiB/s)',
      uploadLimit: 'آپلود (KiB/s)',
      bandwidthHint: 'از اجرای بعدی بین همهٔ تب‌ها مشترک است، با پروکسی یا بدون آن. صفر یا کادر خالی یعنی نامحدود. ۱۰۲۴ کیبی‌بایت برابر یک مبی‌بایت است.',
      invalidBandwidth: 'عدد صحیح بین ۰ و ۱٬۰۴۸٬۵۷۶ وارد کنید.',
      tabExtensions: 'افزونه‌ها و کوکی',
      tabActivity: 'تاریخچه فعالیت',
      menuCookies: 'مدیریت کوکی‌ها (JSON/Netscape)',
      menuCleanCache: 'پاک‌سازی امن کش',
      menuClone: 'تکثیر مرورگر',
      menuRandomize: 'تولید هویت جدید',
      menuWipe: 'پاک‌سازی داده‌های نشست',
      menuDelete: 'حذف این مرورگر',
      proxyManagerBtn: 'مدیریت پروکسی',
      proxyManagerTitle: 'مدیریت و تست سرعت پروکسی‌ها',
      btnTestAllProxies: 'تست همگانی',
      btnSortProxiesByPing: 'مرتب‌سازی بر اساس کمترین پینگ',
      btnAddProxies: '＋ افزودن پروکسی‌ها',
      btnClearDead: 'پاک‌سازی غیرفعال‌ها',
      btnRoundRobinAssign: '↻ تخصیص چرخشی به انتخاب‌شده‌ها',
      proxyFilterPlaceholder: 'فیلتر آی‌پی، هاست، کشور، ISP…',
      bulkImportTitle: 'افزودن دسته‌جمعی پروکسی‌ها',
      bulkImportHint: 'فرمت‌های پشتیبانی‌شده: http://host:port:user:pass، socks5://user:pass@host:port، نام | host:port:user:pass (هر خط یک پروکسی)',
      lblDefaultProtocol: 'پروتکل پیش‌فرض:',
      btnImportProxies: 'افزودن و ذخیره‌سازی',
      thStatus: 'وضعیت / پینگ',
      thProtocol: 'پروتکل',
      thHostPort: 'هاست و پورت',
      thCountry: 'کشور / سرویس‌دهنده',
      thAuth: 'احراز هویت',
      thActions: 'عملیات',
      proxyEmptyTitle: 'هنوز هیچ پروکسی افزوده‌ای ثبت نشده است',
      proxyEmptyDesc: 'روی «افزودن پروکسی‌ها» کلیک کنید و لیست خود را به صورت دسته‌جمعی وارد نمایید تا تست سرعت، کشور و ISP انجام شود.',
      btnClearAll: 'حذف همه پروکسی‌ها',
      lblSelectFromManager: 'انتخاب از پروکسی‌های ذخیره‌شده:',
      btnManageProxies: 'باز کردن مدیریت پروکسی',
      optCustomProxy: '-- تنظیم دستی مشخصات --',
      testingProgress: 'در حال تست {current} از {total} پروکسی…',
      testCompleted: 'تست همگانی به پایان رسید: {alive} فعال، {dead} ناموفق.',
      noDeadProxies: 'هیچ پروکسی ناموفقی برای پاک‌سازی وجود ندارد.',
      deadProxiesRemoved: '{count} پروکسی قطع و ناموفق حذف شدند.',
      allProxiesCleared: 'تمامی پروکسی‌های ذخیره‌شده حذف شدند.',
      confirmClearProxiesTitle: 'حذف تمامی پروکسی‌ها',
      confirmClearProxiesMsg: 'آیا از حذف کامل تمامی پروکسی‌های ذخیره‌شده اطمینان دارید؟',
      proxiesImported: '{added} پروکسی جدید اضافه شد ({dups} تکراری، {invalid} نامعتبر).',
      noValidProxiesFound: 'هیچ پروکسی معتبری در متن ورودی یافت نشد.',
      proxyCopied: 'مشخصات پروکسی کپی شد.',
      proxyDeleted: 'پروکسی حذف شد.',
      proxyAutoFilled: 'مشخصات پروکسی انتخاب‌شده جایگذاری شد!',
      cookieModalTitle: 'ورود و خروجی کوکی‌ها',
      cookieTabImport: 'ورود کوکی (Import)',
      cookieTabExport: 'خروجی کوکی (Export)',
      lblCookieFormat: 'فرمت',
      optCookieAuto: 'تشخیص خودکار (JSON / Netscape)',
      btnLoadCookieFile: 'انتخاب از فایل (.json / .txt)',
      lblCookiePaste: 'متن کوکی‌ها را جایگذاری کنید',
      btnDoImportCookies: 'ورود کوکی‌ها به پروفایل',
      lblCookieExportFormat: 'فرمت خروجی',
      btnFetchCookies: '↻ خواندن کوکی‌های پروفایل',
      lblCookieOutput: 'خروجی کوکی‌ها',
      btnCopy: 'کپی',
      btnDownloadFile: 'ذخیره فایل',
      lockScreenTitle: 'فضای کاری قفل است',
      lockScreenDesc: 'برای دسترسی به پروفایل‌ها، گذرواژه اصلی را وارد کنید.',
      retryVaultStatus: 'تلاش دوباره',
      showMasterPassword: 'نمایش',
      hideMasterPassword: 'پنهان',
      lblMasterPassword: 'گذرواژه اصلی',
      placeholderMasterPass: 'گذرواژه اصلی را وارد کنید',
      btnUnlockApp: 'باز کردن قفل',
      lockNotConfigured: 'قفل برنامه: غیرفعال',
      lockEnabledPill: 'قفل برنامه: فعال',
      apiDisabledShort: 'API محلی: خاموش',
      apiEnabledShort: 'API محلی: :{port}',
      securityCenterTitle: 'مرکز امنیت و اتوماسیون',
      securityCenterSubtitle: 'مدیریت دسترسی، نسخه‌های پشتیبان و اتوماسیون محلی',
      secTabLock: 'قفل برنامه',
      secTabBundle: 'بسته‌های رمزگذاری‌شده',
      secTabAudit: 'گزارش رویدادها',
      secTabApi: 'API محلی',
      secLockHeading: 'دسترسی به فضای کاری',
      secLockDesc: 'برای مشاهده پروفایل‌ها، مدیریت پروکسی‌ها و اجرای مرورگر، گذرواژه اصلی تعیین کنید.',
      btnLockWorkspaceNow: 'قفل کردن',
      secSetPassTitle: 'تنظیم گذرواژه اصلی',
      lblCurrentPassword: 'گذرواژه فعلی',
      lblNewPassword: 'گذرواژه اصلی جدید',
      lblConfirmPassword: 'تکرار گذرواژه اصلی',
      btnSaveMasterPass: 'ذخیره گذرواژه اصلی',
      secDisablePassTitle: 'غیرفعال‌سازی قفل برنامه',
      secDisablePassDesc: 'برای حذف قفل برنامه، گذرواژه اصلی فعلی را وارد کنید.',
      btnDisableMasterPass: 'غیرفعال‌سازی قفل',
      bundleExportTitle: 'خروجی بسته رمزنگاری‌شده .jozmoz',
      bundleExportDesc: 'از پروفایل‌های انتخاب‌شده یا همه پروفایل‌ها (و پروکسی‌ها) خروجی رمزنگاری‌شده AES-256 بگیرید.',
      lblBundleScope: 'محدوده پروفایل‌ها',
      optBundleAll: 'همه پروفایل‌ها',
      optBundleSelected: 'پروفایل‌های انتخاب‌شده فعلی',
      chkIncludeProxies: 'شامل کردن پروکسی‌های ذخیره‌شده در بسته رمزنگاری‌شده',
      lblBundlePassphrase: 'عبارت عبور (Passphrase)',
      lblConfirmPassphrase: 'تکرار عبارت عبور',
      btnExportBundle: 'ساخت و ذخیره فایل .jozmoz',
      bundleImportTitle: 'بازیابی از بسته رمزنگاری‌شده .jozmoz',
      bundleImportDesc: 'پروفایل‌ها، هویت‌ها و پروکسی‌ها را از یک فایل رمزنگاری‌شده .jozmoz بازگردانی کنید.',
      chkBundleMerge: 'ادغام با پروفایل‌های فعلی (در صورت برداشتن تیک، جایگزین می‌شود)',
      btnChooseBundleFile: 'اختیاری: انتخاب فایل .jozmoz (یا استفاده از پنجره انتخاب)',
      btnImportBundle: 'انتخاب و ورود بسته .jozmoz',
      auditLogTitle: 'گزارش فعالیت‌ها و امنیت',
      auditFilterPlaceholder: 'فیلتر رویداد یا نام پروفایل...',
      btnClearLog: 'پاک‌سازی گزارش',
      thTime: 'زمان',
      thEvent: 'رویداد',
      thProfile: 'پروفایل',
      thDetails: 'جزئیات',
      auditEmptyTitle: 'هنوز هیچ رویدادی ثبت نشده است',
      apiTitle: 'سرور اختیاری اتوماسیون محلی (Loopback API)',
      apiLoopbackBadge: 'محدود به 127.0.0.1',
      apiDesc: 'به اسکریپت‌های محلی، Playwright یا ابزارهای اتوماسیون روی همین سیستم اجازه دهید با احراز هویت Bearer Token پروفایل‌ها را اجرا و کنترل کنند.',
      chkApiEnabled: 'فعال‌سازی سرور HTTP اتوماسیون محلی (127.0.0.1)',
      lblApiPort: 'پورت (۱۰۲۴ تا ۶۵۵۳۵)',
      lblApiToken: 'توکن احراز هویت (Bearer Token)',
      btnRotateToken: '↻ چرخش توکن',
      btnSaveApi: 'ذخیره تنظیمات API',
      apiQuickRef: 'راهنمای سریع اندپوینت‌ها'
    }
  };

  function t(k, vars) {
    var dict = I18N[currentLang] || I18N.en;
    var str = dict[k] || I18N.en[k] || k;
    if (vars && typeof vars === 'object') {
      for (var p in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, p)) {
          str = str.split('{' + p + '}').join(String(vars[p]));
        }
      }
    }
    return str;
  }

  var state = {
    profiles: [],
    chromium: { found: false, path: null, isDownloadedChromium: false, isEdge: false },
    activeIds: [],
    activeCounts: {},
    query: '',
    quickFilter: 'all', // 'all' | 'pinned'
    selectedGroup: null, // null = all, '__ungrouped__' = ungrouped, or group name
    selectedStatus: 'all', // 'all' | 'ready' | 'running' | 'review' | 'archived'
    selectedTag: null,
    viewMode: localStorage.getItem('jozmoz_view_mode') === 'list' ? 'list' : 'grid',
    selectedIds: [],
    storageMap: {},
    editingId: null,
    editingSeed: null,
    editingStartupUrls: [],
    editingExtensions: [],
    cookieProfileId: null,
    _lastTestedProxyTz: null,
    _detectedLinuxExit: false,
    downloading: false,
    launching: {},
    stopping: {},
    proxies: [],
    proxyFilterQuery: '',
    isTestingProxies: false,
    vault: { pending: true, configured: false, locked: false },
    unlockError: null,
    apiStatus: { enabled: false, running: false, host: '127.0.0.1', port: 39145, token: '', url: '' },
    auditLogs: [],
    auditFilterQuery: '',
    _bundleBase64: null,
    _statusPollTimer: null,
    _unsubBrowserStatus: null
  };

  function $(id) { return document.getElementById(id); }

  function clearEl(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (typeof text === 'string') n.textContent = text;
    return n;
  }

  function api() {
    if (!window.api) {
      toast(currentLang === 'en' ? 'Running outside Electron environment.' : 'خارج از محیط Electron اجرا شده است.', 'error');
      return null;
    }
    return window.api;
  }

  var ERROR_MESSAGES = {
    VAULT_LOCKED: {
      en: 'Workspace is locked. Please unlock with your Master Password.',
      fa: 'فضای کاری قفل است. لطفاً ابتدا قفل را با گذرواژه اصلی باز کنید.'
    },
    UNAUTHORIZED: {
      en: 'Action not authorized.',
      fa: 'دسترسی برای انجام این عملیات مجاز نیست.'
    },
    NO_BROWSER: {
      en: 'Dedicated jozmoz browser engine is not installed yet. Please download it first.',
      fa: 'موتور اختصاصی مرورگر jozmoz نصب نشده است. لطفاً ابتدا آن را دانلود کنید.'
    },
    BANDWIDTH_UNAVAILABLE: {
      en: 'Could not start the speed limiter. The profile was not launched.',
      fa: 'محدودکنندهٔ سرعت در دسترس نیست. پروفایل اجرا نشد.'
    },
    ALREADY_RUNNING: {
      en: 'This profile is already running.',
      fa: 'این پروفایل هم‌اکنون در حال اجرا است.'
    },
    ALREADY_DOWNLOADING: {
      en: 'Browser engine download is already in progress.',
      fa: 'دانلود موتور مرورگر هم‌اکنون در حال انجام است.'
    },
    PROFILE_RUNNING: {
      en: 'Please stop the running profile before performing this action.',
      fa: 'لطفاً پیش از انجام این عملیات، مرورگر در حال اجرا را متوقف کنید.'
    },
    INVALID_PROXY: {
      en: 'Proxy host, port, or protocol is invalid.',
      fa: 'آدرس، پورت یا پروتکل پروکسی نامعتبر است.'
    },
    INVALID_ID: {
      en: 'Invalid profile identifier.',
      fa: 'شناسه پروفایل نامعتبر است.'
    },
    INVALID_IDS: {
      en: 'No valid profiles were selected.',
      fa: 'هیچ پروفایل معتبری انتخاب نشده است.'
    },
    NO_VALID_IDS: {
      en: 'No valid profiles were selected.',
      fa: 'هیچ پروفایل معتبری انتخاب نشده است.'
    },
    NOT_FOUND: {
      en: 'Requested item was not found.',
      fa: 'مورد درخواستی پیدا نشد.'
    },
    FILE_NOT_FOUND: {
      en: 'The selected file could not be found.',
      fa: 'فایل انتخاب‌شده پیدا نشد.'
    },
    NOT_A_DIRECTORY: {
      en: 'The selected path is not a folder.',
      fa: 'مسیر انتخاب‌شده یک پوشه معتبر نیست.'
    },
    RATE_LIMITED: {
      en: 'Too many requests in a short time. Please wait a moment and try again.',
      fa: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی صبر کرده و دوباره تلاش کنید.'
    },
    LOCKED_OUT: {
      en: 'Too many failed password attempts. Please wait before trying again.',
      fa: 'تعداد تلاش‌های ناموفق زیاد است. لطفاً چند لحظه صبر کنید و دوباره امتحان کنید.'
    },
    BAD_PASSWORD: {
      en: 'Incorrect password. Please check and try again.',
      fa: 'گذرواژه نادرست است. لطفاً بررسی کرده و دوباره تلاش کنید.'
    },
    MASTER_PASSWORD_REQUIRED: {
      en: 'Please enter your Master Password.',
      fa: 'لطفاً گذرواژه اصلی را وارد کنید.'
    },
    UNLOCK_FAILED: {
      en: 'Could not unlock the workspace. Please try again.',
      fa: 'باز کردن قفل فضای کاری ممکن نشد. لطفاً دوباره تلاش کنید.'
    },
    INVALID_PASSWORD: {
      en: 'Incorrect password. Please check and try again.',
      fa: 'گذرواژه نادرست است. لطفاً بررسی کرده و دوباره تلاش کنید.'
    },
    INVALID_CURRENT_PASSWORD: {
      en: 'Current Master Password is incorrect.',
      fa: 'گذرواژه اصلی فعلی نادرست است.'
    },
    PASSWORD_TOO_SHORT: {
      en: 'Password is too short.',
      fa: 'گذرواژه واردشده بیش از حد کوتاه است.'
    },
    VAULT_NOT_CONFIGURED: {
      en: 'Master Password lock is not enabled.',
      fa: 'قفل گذرواژه اصلی فعال نشده است.'
    },
    VAULT_DISABLE_FAILED: {
      en: 'Could not disable the Master Password. Check file permissions and try again.',
      fa: 'غیرفعال کردن گذرواژه اصلی ممکن نشد. مجوزهای فایل را بررسی کنید و دوباره تلاش کنید.'
    },
    VAULT_STATUS_UNAVAILABLE: {
      en: 'Could not check the workspace lock. Try again to reconnect.',
      fa: 'بررسی وضعیت قفل فضای کاری ممکن نشد. برای اتصال دوباره تلاش کنید.'
    },
    SECURE_STORAGE_UNAVAILABLE: {
      en: 'The operating system could not protect or read these credentials. Check your signed-in account and unlock the system key store, then retry.',
      fa: 'سیستم‌عامل نتوانست اطلاعات ورود را محافظت کند یا بخواند. حساب کاربری و قفل مخزن کلید سیستم را بررسی و دوباره تلاش کنید.'
    },
    VAULT_UNREADABLE: {
      en: 'The workspace is locked because vault.json could not be read. Check file permissions or restore a valid backup.',
      fa: 'فضای کاری قفل است چون فایل vault.json خوانده نشد. مجوزهای فایل را بررسی کنید یا نسخه پشتیبان سالم را بازیابی کنید.'
    },
    DATA_FILE_CORRUPT: {
      en: 'Import stopped. Restore the damaged profile or proxy file from a backup and try again.',
      fa: 'ورود اطلاعات متوقف شد. فایل آسیب‌دیده پروفایل‌ها یا پروکسی‌ها را از نسخه پشتیبان بازیابی و دوباره تلاش کنید.'
    },
    IMPORT_WRITE_FAILED: {
      en: 'Could not save the import. Check free disk space and file permissions before retrying.',
      fa: 'ذخیره اطلاعات ورودی ممکن نشد. پیش از تلاش دوباره، فضای خالی دیسک و مجوزهای فایل‌ها را بررسی کنید.'
    },
    IMPORT_PARTIAL: {
      en: 'Profiles were saved, but proxies were not. Check your profiles before retrying to avoid duplicates.',
      fa: 'پروفایل‌ها ذخیره شدند اما پروکسی‌ها ذخیره نشدند. برای جلوگیری از ایجاد موارد تکراری، پیش از تلاش دوباره پروفایل‌ها را بررسی کنید.'
    },
    CORRUPT_BUNDLE: {
      en: 'The .jozmoz bundle file is corrupted or unreadable.',
      fa: 'فایل بسته .jozmoz خراب یا غیرقابل خواندن است.'
    },
    CORRUPT_BUNDLE_PAYLOAD: {
      en: 'The .jozmoz bundle contents are corrupted.',
      fa: 'محتوای بسته .jozmoz آسیب دیده است.'
    },
    INVALID_BUNDLE_FORMAT: {
      en: 'Selected file is not a valid .jozmoz bundle.',
      fa: 'فایل انتخاب‌شده فرمت معتبر .jozmoz ندارد.'
    },
    INVALID_PASSWORD_OR_CORRUPT_BUNDLE: {
      en: 'Wrong decryption passphrase or corrupted .jozmoz bundle.',
      fa: 'عبارت عبور اشتباه است یا فایل .jozmoz خراب می‌باشد.'
    },
    MISSING_BUNDLE: {
      en: 'Please select a .jozmoz bundle file.',
      fa: 'لطفاً یک فایل بسته .jozmoz انتخاب کنید.'
    },
    CANCELLED: {
      en: 'Operation was cancelled.',
      fa: 'عملیات لغو شد.'
    },
    CANCELED: {
      en: 'Operation was cancelled.',
      fa: 'عملیات لغو شد.'
    },
    DIALOG_UNAVAILABLE: {
      en: 'System file picker is unavailable right now.',
      fa: 'پنجره انتخاب فایل سیستم در دسترس نیست.'
    },
    PROXY_DETECT_FAILED: {
      en: 'Could not reach the internet through this proxy.',
      fa: 'اتصال اینترنت از طریق این پروکسی برقرار نشد.'
    },
    FAILED: {
      en: 'Operation failed. Please check your connection and try again.',
      fa: 'عملیات ناموفق بود. لطفاً اتصال خود را بررسی کرده و دوباره تلاش کنید.'
    },
    TIMEOUT: {
      en: 'Connection timed out.',
      fa: 'مهلت زمانی اتصال به پایان رسید.'
    },
    ETIMEDOUT: {
      en: 'Connection timed out.',
      fa: 'مهلت زمانی اتصال به پایان رسید.'
    },
    ECONNREFUSED: {
      en: 'Connection refused by target server or local proxy.',
      fa: 'اتصال توسط سرور یا پروکسی رد شد.'
    },
    ENOTFOUND: {
      en: 'Server address could not be resolved.',
      fa: 'آدرس سرور یافت نشد (خطای DNS).'
    },
    EADDRINUSE: {
      en: 'Selected port is already in use by another program.',
      fa: 'پورت انتخاب‌شده توسط برنامه دیگری در حال استفاده است.'
    },
    INVALID_PORT: {
      en: 'Port number must be between 1024 and 65535.',
      fa: 'شماره پورت باید بین ۱۰۲۴ تا ۶۵۵۳۵ باشد.'
    },
    INVALID_URL: {
      en: 'Please enter a valid http:// or https:// URL.',
      fa: 'لطفاً یک آدرس معتبر http یا https وارد کنید.'
    },
    INVALID_PAYLOAD: {
      en: 'Some input fields are invalid. Please review and try again.',
      fa: 'برخی مقادیر ورودی معتبر نیستند. لطفاً بررسی کنید.'
    },
    INVALID_PROFILE: {
      en: 'Profile data is invalid.',
      fa: 'اطلاعات پروفایل معتبر نیست.'
    },
    BAD_REQUEST: {
      en: 'Invalid request parameters.',
      fa: 'درخواست نامعتبر است.'
    },
    PATH_TRAVERSAL_BLOCKED: {
      en: 'Access to paths outside the allowed profile directory was blocked.',
      fa: 'دسترسی به مسیرهای خارج از پوشه مجاز مسدود شد.'
    },
    SYMLINK_BLOCKED: {
      en: 'Unsafe symbolic link detected and blocked.',
      fa: 'لینک نمادین ناامن شناسایی و مسدود شد.'
    },
    INVALID_EXTENSION_PATH: {
      en: 'Extension folder path is invalid or inaccessible.',
      fa: 'مسیر پوشه افزونه نامعتبر یا غیرقابل دسترس است.'
    },
    MISSING_MANIFEST_JSON: {
      en: 'Selected folder does not contain a manifest.json file.',
      fa: 'در پوشه انتخاب‌شده فایل manifest.json یافت نشد.'
    },
    INVALID_MANIFEST_FILE: {
      en: 'Extension manifest.json could not be parsed.',
      fa: 'فایل manifest.json افزونه معتبر نیست.'
    },
    INVALID_MANIFEST_VERSION: {
      en: 'Only Manifest V2 or V3 extensions are supported.',
      fa: 'فقط افزونه‌های Manifest V2 یا V3 پشتیبانی می‌شوند.'
    },
    EXTENSION_VALIDATION_FAILED: {
      en: 'Could not validate the selected extension folder.',
      fa: 'اعتبارسنجی پوشه افزونه ناموفق بود.'
    },
    EMPTY_CONTENT: {
      en: 'Input content is empty.',
      fa: 'متن ورودی خالی است.'
    },
    INVALID_JSON_COOKIES: {
      en: 'Cookies JSON must be a valid array or object.',
      fa: 'ساختار JSON کوکی‌ها معتبر نیست.'
    },
    INVALID_JSON_SYNTAX: {
      en: 'Invalid JSON syntax in cookie data.',
      fa: 'خطای نحوی (Syntax) در متن JSON کوکی‌ها.'
    },
    NO_VALID_COOKIES_FOUND: {
      en: 'No valid cookies found in the provided input.',
      fa: 'هیچ کوکی معتبری در متن ورودی یافت نشد.'
    },
    NO_VALID_PROXIES: {
      en: 'No valid proxies found in the provided list.',
      fa: 'هیچ پروکسی معتبری در فهرست ورودی یافت نشد.'
    }
  };

  function friendlyErrorMessage(codeOrErr, fallbackText) {
    var lang = currentLang === 'fa' ? 'fa' : 'en';
    var genericFallback = fallbackText || (lang === 'en' ? 'Something went wrong. Please try again.' : 'خطایی رخ داد. لطفاً دوباره تلاش کنید.');
    if (!codeOrErr) return genericFallback;

    var raw = '';
    if (typeof codeOrErr === 'string') {
      raw = codeOrErr;
    } else if (typeof codeOrErr === 'object') {
      if (typeof codeOrErr.error === 'string' && codeOrErr.error) raw = codeOrErr.error;
      else if (typeof codeOrErr.code === 'string' && codeOrErr.code) raw = codeOrErr.code;
      else if (typeof codeOrErr.message === 'string' && codeOrErr.message) raw = codeOrErr.message;
    }
    raw = String(raw || '').trim();
    if (!raw) return genericFallback;

    // Strip Electron IPC / JS Error wrappers and stack traces
    raw = raw.split(/\r?\n/)[0].trim();
    raw = raw.replace(/^Error invoking remote method '[^']+':\s*/i, '');
    raw = raw.replace(/^(?:Uncaught\s+)?(?:TypeError|RangeError|SyntaxError|Error):\s*/i, '').trim();

    var upper = raw.toUpperCase();
    if (upper === 'VAULT_LOCKED' || upper.indexOf('VAULT_LOCKED') !== -1) {
      if (state.vault && !state.vault.locked) {
        setTimeout(function () { refreshVaultStatus(); }, 0);
      }
      return ERROR_MESSAGES.VAULT_LOCKED[lang];
    }

    if (Object.prototype.hasOwnProperty.call(ERROR_MESSAGES, upper)) {
      return ERROR_MESSAGES[upper][lang];
    }

    // Check embedded error codes or known system errors
    for (var codeKey in ERROR_MESSAGES) {
      if (Object.prototype.hasOwnProperty.call(ERROR_MESSAGES, codeKey) && upper.indexOf(codeKey) !== -1) {
        return ERROR_MESSAGES[codeKey][lang];
      }
    }

    if (/too many failed|locked out|try again in/i.test(raw)) {
      return ERROR_MESSAGES.LOCKED_OUT[lang];
    }

    // Never expose raw ALL_CAPS_ERROR_CODES or internal stack/module details
    if (/^[A-Z0-9_]{3,}$/.test(raw) || /at\s+\S+\s+\(|node_modules|electron\/js2c/i.test(raw)) {
      return genericFallback;
    }

    return raw;
  }

  function errMsg(err, fallbackText) {
    return friendlyErrorMessage(err, fallbackText);
  }

  function formatBytes(bytes) {
    var b = Number(bytes) || 0;
    if (b <= 0) return currentLang === 'en' ? '0 MB' : '۰ MB';
    if (b < 1024 * 1024) return toDigits(Math.max(1, Math.round(b / 1024))) + ' KB';
    if (b < 1024 * 1024 * 1024) return toDigits((b / (1024 * 1024)).toFixed(1)) + ' MB';
    return toDigits((b / (1024 * 1024 * 1024)).toFixed(2)) + ' GB';
  }

  /* ---------- Date & Digits ---------- */

  var faFormatter = null;
  var faDateOnly = null;
  try {
    faFormatter = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    faDateOnly = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  } catch (_) { faFormatter = null; }

  function toDigits(s) {
    if (currentLang === 'en') return String(s);
    var fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return String(s).replace(/[0-9]/g, function (d) { return fa[+d]; });
  }
  var toFaDigits = toDigits;

  function formatFaDate(ts) {
    if (!ts) return t('neverLaunched');
    try {
      var d = new Date(ts);
      if (isNaN(d.getTime())) return t('neverLaunched');
      if (currentLang === 'en') return d.toLocaleString('en-US');
      if (faFormatter) return faFormatter.format(d);
      return toDigits(d.toLocaleString());
    } catch (_) { return t('neverLaunched'); }
  }

  function formatFaDateShort(ts) {
    if (!ts) return t('neverLaunched');
    try {
      var d = new Date(ts);
      if (isNaN(d.getTime())) return t('neverLaunched');
      if (currentLang === 'en') return d.toLocaleDateString('en-US');
      if (faDateOnly) return faDateOnly.format(d);
      return toDigits(d.toLocaleDateString());
    } catch (_) { return t('neverLaunched'); }
  }

  function timeAgoFa(ts) {
    if (!ts) return t('neverLaunched');
    var diff = Date.now() - ts;
    if (diff < 0) diff = 0;
    var min = Math.floor(diff / 60000);
    if (currentLang === 'en') {
      if (min < 1) return 'Just now';
      if (min < 60) return min + (min === 1 ? ' minute ago' : ' minutes ago');
      var h = Math.floor(min / 60);
      if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
      var days = Math.floor(h / 24);
      if (days < 30) return days + (days === 1 ? ' day ago' : ' days ago');
      return formatFaDateShort(ts);
    }
    if (min < 1) return 'لحظاتی پیش';
    if (min < 60) return toDigits(min) + ' دقیقه پیش';
    var h2 = Math.floor(min / 60);
    if (h2 < 24) return toDigits(h2) + ' ساعت پیش';
    var days2 = Math.floor(h2 / 24);
    if (days2 < 30) return toDigits(days2) + ' روز پیش';
    return formatFaDateShort(ts);
  }

  /* ---------- Toast ---------- */

  function toast(message, type) {
    var container = $('toastContainer');
    if (!container) return;
    var item = el('div', 'toast toast-' + (type || 'info'));
    item.appendChild(el('span', 'toast-dot'));
    item.appendChild(el('span', 'toast-msg', String(message || '')));
    var close = el('button', 'toast-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', t('close'));
    close.addEventListener('click', function () { item.remove(); });
    item.appendChild(close);
    container.appendChild(item);
    requestAnimationFrame(function () { item.classList.add('show'); });
    setTimeout(function () {
      item.classList.remove('show');
      setTimeout(function () { item.remove(); }, 300);
    }, 4200);
  }

  /* ---------- Modal Helpers ---------- */

  function showOverlay(overlay) {
    if (overlay) overlay.hidden = false;
  }

  function hideOverlay(overlay) {
    if (overlay) overlay.hidden = true;
  }

  function openConfirm(opts) {
    opts = opts || {};
    var overlay = $('confirmModal');
    var titleEl = $('confirmTitle');
    var msgEl = $('confirmMessage');
    var yesBtn = $('btnConfirmOk');
    var noBtn = $('btnConfirmCancel');
    var closeBtn = $('confirmModalClose');

    if (!overlay || !yesBtn || !noBtn) {
      var ok = window.confirm((opts.title || '') + '\n' + (opts.message || ''));
      return Promise.resolve({ confirmed: ok });
    }

    titleEl.textContent = opts.title || t('confirm');
    msgEl.textContent = opts.message || '';
    yesBtn.textContent = opts.confirmText || t('confirm');
    noBtn.textContent = opts.cancelText || t('cancel');
    yesBtn.classList.toggle('btn-danger', opts.danger !== false);
    yesBtn.classList.toggle('btn-primary', opts.danger === false);

    showOverlay(overlay);
    setTimeout(function () { try { yesBtn.focus(); } catch (_) {} }, 30);

    if (state._confirmOpen) {
      try { state._confirmCancelPrev(); } catch (_) {}
    }

    return new Promise(function (resolve) {
      var settled = false;
      function cleanup(result) {
        if (settled) return;
        settled = true;
        state._confirmOpen = false;
        state._confirmCancelPrev = null;
        hideOverlay(overlay);
        yesBtn.removeEventListener('click', onYes);
        noBtn.removeEventListener('click', onNo);
        if (closeBtn) closeBtn.removeEventListener('click', onNo);
        overlay.removeEventListener('click', onOverlay);
        document.removeEventListener('keydown', onKey);
        resolve(result);
      }
      function onYes() { cleanup({ confirmed: true }); }
      function onNo() { cleanup({ confirmed: false }); }
      function onOverlay(e) { if (e.target === overlay) cleanup({ confirmed: false }); }
      function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); cleanup({ confirmed: false }); } }

      state._confirmOpen = true;
      state._confirmCancelPrev = function () { cleanup({ confirmed: false }); };

      yesBtn.addEventListener('click', onYes);
      noBtn.addEventListener('click', onNo);
      if (closeBtn) closeBtn.addEventListener('click', onNo);
      overlay.addEventListener('click', onOverlay);
      document.addEventListener('keydown', onKey);
    });
  }

  /* ---------- Vault / Master Password App Lock ---------- */

  function renderUnlockError() {
    var el = $('appLockError');
    if (!el) return;
    var code = state.unlockError || (state.vault && state.vault.error);
    el.textContent = code ? friendlyErrorMessage(code) : '';
    el.hidden = !code;
    var input = $('appLockPasswordInput');
    if (input) input.setAttribute('aria-invalid', String(code === 'INVALID_PASSWORD' || code === 'MASTER_PASSWORD_REQUIRED'));
  }

  function setMasterPasswordVisible(visible) {
    var input = $('appLockPasswordInput');
    var toggle = $('btnShowMasterPassword');
    if (input) input.type = visible ? 'text' : 'password';
    if (toggle) toggle.textContent = t(visible ? 'hideMasterPassword' : 'showMasterPassword');
  }

  function showUnlockError(code) {
    state.unlockError = Object.prototype.hasOwnProperty.call(ERROR_MESSAGES, code) ? code : 'UNLOCK_FAILED';
    renderUnlockError();
  }

  function renderVaultLockUI() {
    var v = state.vault || { configured: false, locked: false };
    var overlay = $('appLockOverlay');
    var workspace = $('workspaceContent');
    var lockBtnHeader = $('btnLockNowHeader');
    var lockPill = $('lockStatusPill');

    var locked = v.configured && v.locked;
    var retry = $('btnRetryVaultStatus');
    var needsRetry = !!(locked && v.error);
    var focusChanged = (overlay && overlay.hidden) || (retry && retry.hidden === needsRetry);
    var input = $('appLockPasswordInput');
    if (workspace) workspace.hidden = !!v.pending || locked;
    if (retry) retry.hidden = !needsRetry;
    if ($('appLockField')) $('appLockField').hidden = needsRetry;
    if ($('btnAppUnlock')) $('btnAppUnlock').hidden = needsRetry;
    if ($('lockOverlayDesc')) $('lockOverlayDesc').hidden = needsRetry;
    setMasterPasswordVisible(locked && !needsRetry && input && input.type === 'text');
    if (locked) {
      clearApiToken();
      if (overlay) showOverlay(overlay);
      var target = needsRetry ? retry : input;
      if (focusChanged && target) target.focus();
    } else {
      state.unlockError = null;
      if (overlay) hideOverlay(overlay);
    }
    renderUnlockError();

    if (lockBtnHeader) lockBtnHeader.hidden = !(v.configured && !v.locked);

    if (lockPill) {
      clearEl(lockPill);
      lockPill.classList.toggle('pill-on', !!v.configured);
      lockPill.appendChild(document.createTextNode(v.configured ? t('lockEnabledPill') : (t('lockNotConfigured'))));
    }

    // Security Center Lock tab elements
    var badge = $('secLockStateBadge');
    var btnLockNow = $('btnSecLockNow');
    var curPassWrap = $('secCurrentPassWrap');
    var disableBox = $('secDisablePassBox');
    var setPassTitle = $('secSetPassTitle');

    if (badge) {
      badge.classList.remove('status-ok', 'status-warn', 'status-checking');
      if (v.configured) {
        badge.classList.add('status-ok');
        badge.textContent = currentLang === 'en' ? 'Active (Protected)' : 'فعال (محافظت‌شده)';
      } else {
        badge.classList.add('status-warn');
        badge.textContent = currentLang === 'en' ? 'Not Configured' : 'تنظیم نشده';
      }
    }
    if (btnLockNow) btnLockNow.hidden = !(v.configured && !v.locked);
    if (curPassWrap) curPassWrap.hidden = !v.configured;
    if (disableBox) disableBox.hidden = !v.configured;
    if (setPassTitle) {
      setPassTitle.textContent = v.configured
        ? (currentLang === 'en' ? 'Change Master Password' : 'تغییر گذرواژه اصلی')
        : t('secSetPassTitle');
    }
  }

  async function refreshVaultStatus() {
    var a = api();
    var previous = state.vault;
    var res;
    try {
      if (a && typeof a.getVaultStatus === 'function') res = await a.getVaultStatus();
    } catch (_) { /* A failed status check must keep the workspace hidden. */ }
    if (state.vault !== previous) return state.vault;
    var valid = res && typeof res.configured === 'boolean' && typeof res.locked === 'boolean'
      && (!res.locked || res.configured) && (!res.error || res.locked);
    state.vault = valid ? res : { configured: true, locked: true, error: 'VAULT_STATUS_UNAVAILABLE' };
    if (state.vault.error || state.unlockError === 'VAULT_UNREADABLE') state.unlockError = null;
    renderVaultLockUI();
    return state.vault;
  }

  function handleUnlockSubmit(e) {
    if (e) e.preventDefault();
    if (state._unlockingVault || state.vault.error || !state.vault.locked) return;
    var a = api();
    if (!a || typeof a.unlockVault !== 'function') return;
    var inp = $('appLockPasswordInput');
    var btn = $('btnAppUnlock');
    var password = inp ? inp.value : '';
    setMasterPasswordVisible(false);

    if (!password) {
      showUnlockError('MASTER_PASSWORD_REQUIRED');
      return;
    }

    state._unlockingVault = true;
    if (btn) btn.disabled = true;
    a.unlockVault(password).then(function (res) {
      state._unlockingVault = false;
      if (btn) btn.disabled = false;
      if (res && res.ok && !res.locked) {
        if (inp) inp.value = '';
        state.vault = { configured: true, locked: false };
        renderVaultLockUI();
        toast(currentLang === 'en' ? 'Workspace unlocked.' : 'قفل فضای کاری باز شد.', 'success');
        loadWorkspaceData();
      } else {
        showUnlockError(res && res.error);
        if (inp) { inp.select(); inp.focus(); }
      }
    }).catch(function (err) {
      state._unlockingVault = false;
      if (btn) btn.disabled = false;
      showUnlockError(err && err.code);
    });
  }

  function handleLockWorkspace() {
    if (state._lockingVault) return;
    var a = api();
    if (!a || typeof a.lockVault !== 'function') return;
    state._lockingVault = true;
    var btn1 = $('btnLockNowHeader');
    var btn2 = $('btnSecLockNow');
    if (btn1) btn1.disabled = true;
    if (btn2) btn2.disabled = true;
    a.lockVault().then(function (res) {
      state._lockingVault = false;
      if (btn1) btn1.disabled = false;
      if (btn2) btn2.disabled = false;
      if (res && res.locked) {
        state.vault = { configured: true, locked: true };
        state.unlockError = null;
        state.profiles = [];
        state.proxies = [];
        state.selectedIds = [];
        state.storageMap = {};
        state.auditLogs = [];
        closeProfileModal();
        closeProxyManagerModal();
        closeCookieModal();
        closeSecurityCenterModal();
        renderProfiles();
        renderVaultLockUI();
      }
    }).catch(function (err) {
      state._lockingVault = false;
      if (btn1) btn1.disabled = false;
      if (btn2) btn2.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleSetMasterPassword() {
    if (state._savingMasterPass) return;
    var a = api();
    if (!a || typeof a.setVaultPassword !== 'function') return;
    var cur = ($('secCurrentPass') || {}).value || '';
    var next = ($('secNewPass') || {}).value || '';
    var confirm = ($('secConfirmPass') || {}).value || '';
    var btn = $('btnSetMasterPassword');

    if (state.vault.configured && !cur) {
      toast(currentLang === 'en' ? 'Enter your current Master Password.' : 'گذرواژه فعلی را وارد کنید.', 'error');
      return;
    }
    if (next.length < 4) {
      toast(currentLang === 'en' ? 'Password must be at least 4 characters.' : 'گذرواژه باید حداقل ۴ کاراکتر باشد.', 'error');
      return;
    }
    if (next !== confirm) {
      toast(currentLang === 'en' ? 'Passwords do not match.' : 'گذرواژه و تکرار آن یکسان نیستند.', 'error');
      return;
    }

    state._savingMasterPass = true;
    if (btn) btn.disabled = true;
    a.setVaultPassword(next, state.vault.configured ? cur : undefined).then(function (res) {
      state._savingMasterPass = false;
      if (btn) btn.disabled = false;
      if (res && res.ok) {
        if ($('secCurrentPass')) $('secCurrentPass').value = '';
        if ($('secNewPass')) $('secNewPass').value = '';
        if ($('secConfirmPass')) $('secConfirmPass').value = '';
        toast(currentLang === 'en' ? 'Master Password saved.' : 'گذرواژه اصلی با موفقیت تنظیم شد.', 'success');
        refreshVaultStatus();
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Failed to set Master Password.' : 'خطا در تنظیم گذرواژه.'), 'error');
      }
    }).catch(function (err) {
      state._savingMasterPass = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleDisableMasterPassword() {
    if (state._disablingMasterPass) return;
    var a = api();
    if (!a || typeof a.disableVault !== 'function') return;
    var cur = ($('secDisablePassInput') || {}).value || '';
    var btn = $('btnDisableMasterPassword');
    if (!cur) {
      toast(currentLang === 'en' ? 'Enter your current Master Password.' : 'گذرواژه فعلی را وارد کنید.', 'error');
      return;
    }
    state._disablingMasterPass = true;
    if (btn) btn.disabled = true;
    a.disableVault(cur).then(function (res) {
      state._disablingMasterPass = false;
      if (btn) btn.disabled = false;
      if (res && res.ok) {
        if ($('secDisablePassInput')) $('secDisablePassInput').value = '';
        toast(currentLang === 'en' ? 'Master Password lock disabled.' : 'قفل برنامه غیرفعال شد.', 'info');
        refreshVaultStatus();
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Invalid password.' : 'گذرواژه نادرست است.'), 'error');
      }
    }).catch(function (err) {
      state._disablingMasterPass = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  /* ---------- Profile Modal & Fingerprint Helpers ---------- */

  function selectedColor() {
    var checked = document.querySelector('input[name="color"]:checked');
    return checked ? checked.value : COLORS[0];
  }

  function setSelectedColor(color) {
    var radios = document.querySelectorAll('input[name="color"]');
    var matched = false;
    radios.forEach(function (r) {
      var on = r.value === color;
      r.checked = on;
      if (on) matched = true;
    });
    if (!matched && radios.length) radios[0].checked = true;
  }

  function setSelectValueSafe(selectEl, targetVal, createIfMissingLabel) {
    if (!selectEl) return false;
    for (var i = 0; i < selectEl.options.length; i++) {
      if (selectEl.options[i].value === targetVal) {
        selectEl.value = targetVal;
        return true;
      }
    }
    if (createIfMissingLabel) {
      var opt = document.createElement('option');
      opt.value = targetVal;
      opt.textContent = createIfMissingLabel;
      selectEl.appendChild(opt);
      selectEl.value = targetVal;
      return true;
    }
    return false;
  }

  function generateGoogleSafePersona() {
    var isEn = currentLang === 'en';
    var osList = ['windows', 'windows10'];
    $('fpOs').value = osList[Math.floor(Math.random() * osList.length)];

    var safeGpus = ['nvidia-rtx4070', 'nvidia-rtx3060', 'nvidia-rtx4060ti', 'nvidia-rtx3070'];
    $('fpGpu').value = safeGpus[Math.floor(Math.random() * safeGpus.length)];
    $('fpResolution').value = '1920x1080';
    $('fpCores').value = '8';
    $('fpMemory').value = '16';
    state.editingSeed = Math.floor(Math.random() * 900000) + 100000;

    if ($('fpCaptchaSafe')) $('fpCaptchaSafe').checked = true;
    $('fpCanvasNoise').checked = false;
    $('fpAudioNoise').checked = false;
    $('fpWebglNoise').checked = false;
    $('fpWebrtcProtection').checked = true;
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = true;

    var proxyEnabled = $('proxyEnabled');
    var proxyHost = ($('proxyHost') || {}).value ? $('proxyHost').value.trim() : '';
    var proxyPort = parseInt(($('proxyPort') || {}).value || '', 10);
    if (proxyEnabled && proxyEnabled.checked && proxyHost && Number.isInteger(proxyPort) && proxyPort >= 1 && proxyPort <= 65535) {
      handleAutoDetectIp();
      toast(isEn
        ? '✨ Google & Gmail Safe persona applied — syncing timezone from proxy...'
        : '✨ پرسونای امن گوگل/جیمیل تنظیم شد — تایم‌زون از پروکسی هماهنگ می‌شود...', 'success');
      updateHarmonyStatus();
      return;
    }

    $('fpTimezone').value = 'America/New_York';
    $('fpLanguage').value = 'en-US';
    toast(isEn
      ? '✨ Google & Gmail Safe persona applied — Canvas noise disabled, GPU harmonized.'
      : '✨ پرسونای امن گوگل/جیمیل تنظیم شد — Canvas Noise خاموش، GPU سازگار.', 'success');
    updateHarmonyStatus();
  }

  function generateWhoerVpnSafePersona() {
    var isEn = currentLang === 'en';
    $('fpOs').value = 'linux';
    var linuxGpus = ['nvidia-rtx3060', 'intel-iris-xe', 'amd-rx7800'];
    $('fpGpu').value = linuxGpus[Math.floor(Math.random() * linuxGpus.length)];
    $('fpResolution').value = '1920x1080';
    $('fpCores').value = '8';
    $('fpMemory').value = '16';
    state.editingSeed = Math.floor(Math.random() * 900000) + 100000;

    if ($('fpCaptchaSafe')) $('fpCaptchaSafe').checked = true;
    $('fpCanvasNoise').checked = false;
    $('fpAudioNoise').checked = false;
    $('fpWebglNoise').checked = false;
    $('fpWebrtcProtection').checked = true;
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = true;

    toast(isEn
      ? '🛡️ Whoer & VPN 100% Linux persona applied — syncing IP & timezone...'
      : '🛡️ پرسونای لینوکسی Whoer و VPN ۱۰۰٪ اعمال شد — در حال همگام‌سازی آی‌پی و تایم‌زون...', 'success');
    handleAutoDetectIp();
    updateHarmonyStatus();
  }

  function updateHarmonyStatus() {
    var box = $('fpHarmonyBox');
    if (!box) return;
    var isEn = currentLang === 'en';

    var iconEl = $('fpHarmonyIcon');
    var titleEl = $('fpHarmonyTitle');
    var descEl = $('fpHarmonyDesc');
    var badgeEl = $('fpHarmonyBadge');

    var warnings = [];
    var os = ($('fpOs') || {}).value || 'windows';
    var gpu = ($('fpGpu') || {}).value || '';

    var isMacOs = os === 'mac';
    var isAppleGpu = gpu.indexOf('apple-') === 0;
    if (isMacOs && !isAppleGpu) {
      warnings.push(isEn
        ? 'macOS is incompatible with non-Apple GPUs — DirectWrite & fonts will leak.'
        : 'سیستم عامل macOS با کارت گرافیک غیر Apple سازگار نیست — فونت‌ها و DirectWrite لو می‌رود.');
    }
    if (!isMacOs && isAppleGpu) {
      warnings.push(isEn
        ? 'Apple Silicon GPUs only appear on macOS — immediately flagged on Windows/Linux.'
        : 'کارت گرافیک Apple Silicon فقط روی macOS طبیعی است — روی ویندوز/لینوکس فوراً شناسایی می‌شود.');
    }
    if (isMacOs) {
      warnings.push(isEn
        ? 'Running macOS persona on Windows host exposes Windows system fonts (Segoe UI/Calibri).'
        : 'اجرای macOS روی هاست ویندوز: فونت‌های Segoe UI و Calibri به جای San Francisco لو می‌روند.');
    }

    var captchaSafe = $('fpCaptchaSafe') ? $('fpCaptchaSafe').checked : true;
    var canvasNoise = $('fpCanvasNoise') ? $('fpCanvasNoise').checked : false;
    if (!captchaSafe && canvasNoise) {
      warnings.push(isEn
        ? 'Canvas noise without Captcha Safe mode can be flagged by Cloudflare Turnstile and Google BotGuard.'
        : 'Canvas Noise بدون CaptchaSafe ممکن است توسط کلودفلر و گوگل شناسایی شود.');
    }

    var fpTimezone = ($('fpTimezone') || {}).value || '';
    var fpLanguage = ($('fpLanguage') || {}).value || '';

    if (fpTimezone.indexOf('Europe/Istanbul') !== -1 && fpLanguage !== 'tr-TR' && fpLanguage !== 'en-US') {
      warnings.push(isEn
        ? 'Turkey timezone (Istanbul) mismatches language ' + fpLanguage + ' — suggested: tr-TR.'
        : 'تایم‌زون ترکیه (استانبول) با زبان ' + fpLanguage + ' هماهنگ نیست — پیشنهاد: tr-TR');
    }
    if (fpTimezone.indexOf('Asia/Tehran') !== -1 && fpLanguage !== 'fa-IR' && fpLanguage !== 'en-US') {
      warnings.push(isEn
        ? 'Iran timezone (Tehran) mismatches language ' + fpLanguage + ' — suggested: fa-IR.'
        : 'تایم‌زون ایران (تهران) با زبان ' + fpLanguage + ' هماهنگ نیست — پیشنهاد: fa-IR');
    }
    if (fpTimezone.indexOf('Europe/Berlin') !== -1 && fpLanguage !== 'de-DE' && fpLanguage !== 'en-US') {
      warnings.push(isEn
        ? 'Germany timezone (Berlin) may conflict with language ' + fpLanguage + '.'
        : 'تایم‌زون آلمان (برلین) با زبان ' + fpLanguage + ' ممکن است ناسازگار باشد.');
    }
    if (state._lastTestedProxyTz && fpTimezone && fpTimezone !== 'system' && state._lastTestedProxyTz !== fpTimezone) {
      warnings.push(isEn
        ? 'Profile timezone (' + fpTimezone + ') differs from tested proxy timezone (' + state._lastTestedProxyTz + ').'
        : 'تایم‌زون پروفایل (' + fpTimezone + ') با تایم‌زون پروکسی تست‌شده (' + state._lastTestedProxyTz + ') متفاوت است.');
    }
    if (state._detectedLinuxExit && (os === 'windows' || os === 'windows10')) {
      warnings.push(isEn
        ? 'TCP/IP exit looks like a Linux proxy/VPN server (TTL=64): select Linux OS (or click "Whoer & VPN 100%") to avoid Whoer OS mismatch.'
        : 'سرور خروجی VPN/پروکسی شما لینوکسی است (TTL=64): برای رفع خطای Whoer سیستم‌عامل را روی Linux بگذارید یا دکمه «Whoer و VPN ۱۰۰٪» را بزنید.');
    }

    if (warnings.length === 0) {
      box.className = 'harmony-status-box harmony-ok';
      if (iconEl) iconEl.textContent = '🛡️';
      if (titleEl) titleEl.textContent = isEn ? 'Fingerprint Harmony: 100% Consistent ✓' : 'هماهنگی مشخصات: کامل و طبیعی ✓';
      if (descEl) descEl.textContent = isEn
        ? 'OS, GPU, timezone, and audio profile are aligned without contradictions.'
        : 'سیستم عامل، کارت گرافیک، تایم‌زون و موتور صوتی بدون هیچ تناقضی تنظیم شده‌اند.';
      if (badgeEl) badgeEl.textContent = isEn ? 'Ideal for Google & Cloudflare' : 'ایده‌آل برای گوگل و کلودفلر';
    } else {
      box.className = 'harmony-status-box harmony-warn';
      if (iconEl) iconEl.textContent = '⚠️';
      if (titleEl) titleEl.textContent = isEn
        ? ('Warning: ' + warnings.length + ' mismatch(es) detected')
        : ('هشدار: ' + toDigits(warnings.length) + ' ناسازگاری شناسایی شد');
      if (descEl) {
        clearEl(descEl);
        warnings.forEach(function (w, idx) {
          if (idx > 0) descEl.appendChild(document.createElement('br'));
          descEl.appendChild(document.createTextNode('• ' + w));
        });
      }
      if (badgeEl) badgeEl.textContent = isEn ? 'Needs Attention' : 'نیاز به اصلاح';
    }
  }

  function handleAutoDetectIp() {
    var a = api();
    if (!a || !a.detectIpInfo) return;
    var isEn = currentLang === 'en';
    var btn = $('btnAutoDetectIp');
    if (btn) { btn.disabled = true; btn.textContent = isEn ? 'Detecting…' : 'در حال استعلام…'; }

    var proxyPayload = null;
    var proxyEnabled = $('proxyEnabled') && $('proxyEnabled').checked;
    if (proxyEnabled) {
      var host = ($('proxyHost') || {}).value ? $('proxyHost').value.trim() : '';
      var port = parseInt(($('proxyPort') || {}).value || '', 10);
      if (host && Number.isInteger(port) && port >= 1 && port <= 65535) {
        proxyPayload = {
          enabled: true,
          type: ($('proxyType') || {}).value || 'http',
          host: host,
          port: port,
          username: ($('proxyUser') || {}).value ? $('proxyUser').value.trim() : '',
          password: ($('proxyPass') || {}).value ? $('proxyPass').value.trim() : ''
        };
      }
    }

    a.detectIpInfo(proxyPayload)
      .then(function (res) {
        if (btn) { btn.disabled = false; btn.textContent = t('btnAutoDetectIp'); }
        if (!res || !res.ok) {
          toast(friendlyErrorMessage(res && res.error, isEn ? 'Failed to detect IP info.' : 'خطا در دریافت اطلاعات آی‌پی.'), 'error');
          return;
        }
        state._detectedLinuxExit = !!(res.viaProxy || res.likelyLinuxExit);
        if (res.timezone) {
          if (res.viaProxy) state._lastTestedProxyTz = res.timezone;
          setSelectValueSafe($('fpTimezone'), res.timezone, res.timezone + ' (' + (res.city || res.country || '') + ')');
        }
        if (res.countryCode) {
          var langSelect = $('fpLanguage');
          if (langSelect) {
            if (res.countryCode === 'TR') langSelect.value = 'tr-TR';
            else if (res.countryCode === 'IR') langSelect.value = 'fa-IR';
            else if (res.countryCode === 'DE') langSelect.value = 'de-DE';
            else if (res.countryCode === 'FR') langSelect.value = 'fr-FR';
            else if (res.countryCode === 'RU') langSelect.value = 'ru-RU';
            else if (res.countryCode === 'AE' || res.countryCode === 'SA') langSelect.value = 'ar-AE';
            else langSelect.value = 'en-US';
          }
        }
        updateHarmonyStatus();
        toast(isEn
          ? ('Timezone synced with ' + (res.viaProxy ? 'proxy ' : '') + 'IP (' + res.ip + ' - ' + (res.city || '') + ' ' + (res.country || '') + ').')
          : ('منطقه زمانی با آی‌پی ' + (res.viaProxy ? 'پروکسی ' : '') + '(' + res.ip + ' - ' + (res.city || '') + ' ' + (res.country || '') + ') هماهنگ شد.'), 'success');
      })
      .catch(function (err) {
        if (btn) { btn.disabled = false; btn.textContent = t('btnAutoDetectIp'); }
        toast((isEn ? 'IP lookup error: ' : 'خطا در ارتباط با سرور استعلام آی‌پی: ') + errMsg(err), 'error');
      });
  }

  function randomizeFormFingerprint() {
    var osList = ['windows', 'windows10', 'windows', 'mac', 'linux'];
    var os = osList[Math.floor(Math.random() * osList.length)];
    $('fpOs').value = os;

    var resList = ['1920x1080', '1920x1080', '1536x864', '1440x900', '2560x1440'];
    $('fpResolution').value = resList[Math.floor(Math.random() * resList.length)];

    if (os === 'mac') {
      var macGpus = ['apple-m3-max', 'apple-m3', 'apple-m2-pro', 'apple-m1'];
      $('fpGpu').value = macGpus[Math.floor(Math.random() * macGpus.length)];
    } else if (os === 'linux') {
      var linuxGpus = ['intel-iris-xe', 'intel-arc-a750', 'amd-rx7800', 'amd-rx6600', 'nvidia-rtx3060'];
      $('fpGpu').value = linuxGpus[Math.floor(Math.random() * linuxGpus.length)];
    } else {
      var winGpus = [
        'nvidia-rtx4090', 'nvidia-rtx4080', 'nvidia-rtx4070', 'nvidia-rtx4060ti',
        'nvidia-rtx3080', 'nvidia-rtx3070', 'nvidia-rtx3060', 'nvidia-rtx3050-lap', 'nvidia-gtx1660s',
        'amd-rx7900xtx', 'amd-rx7800', 'amd-rx6700xt', 'amd-rx6600',
        'intel-arc-a770', 'intel-arc-a750', 'intel-iris-xe', 'intel-uhd-770'
      ];
      $('fpGpu').value = winGpus[Math.floor(Math.random() * winGpus.length)];
    }

    var cores = ['4', '6', '8', '8', '12', '16'];
    $('fpCores').value = cores[Math.floor(Math.random() * cores.length)];

    var mems = ['8', '8', '16', '16', '32'];
    $('fpMemory').value = mems[Math.floor(Math.random() * mems.length)];

    var tzList = ['Europe/Istanbul', 'Europe/Berlin', 'Europe/London', 'Europe/Paris', 'Europe/Amsterdam', 'America/New_York', 'Asia/Tehran'];
    $('fpTimezone').value = tzList[Math.floor(Math.random() * tzList.length)];
    $('fpLanguage').value = $('fpTimezone').value === 'Europe/Istanbul' ? 'tr-TR' : ($('fpTimezone').value === 'Asia/Tehran' ? 'fa-IR' : 'en-US');

    state.editingSeed = Math.floor(Math.random() * 900000) + 100000;
    $('fpCaptchaSafe').checked = true;
    $('fpCanvasNoise').checked = false;
    $('fpAudioNoise').checked = false;
    $('fpWebglNoise').checked = false;
    $('fpWebrtcProtection').checked = true;
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = true;

    toast(currentLang === 'en' ? 'Random digital identity generated.' : 'هویت دیجیتال تصادفی تنظیم شد.', 'info');
  }

  /* ---------- Multi-Tab Startup URLs & Extensions Editors ---------- */

  function renderStartupUrlsEditor() {
    var listEl = $('startupUrlsList');
    if (!listEl) return;
    clearEl(listEl);

    if (!state.editingStartupUrls.length) {
      state.editingStartupUrls = [''];
    }

    state.editingStartupUrls.forEach(function (urlVal, idx) {
      var row = el('div', 'dynamic-list-row');
      var inp = document.createElement('input');
      inp.type = 'text';
      inp.dir = 'ltr';
      inp.inputMode = 'url';
      inp.autocomplete = 'off';
      inp.placeholder = idx === 0 ? 'https://www.google.com' : 'https://example.com';
      inp.value = urlVal || '';
      inp.addEventListener('input', function () {
        state.editingStartupUrls[idx] = inp.value;
      });
      row.appendChild(inp);

      if (state.editingStartupUrls.length > 1) {
        var delBtn = el('button', 'btn btn-ghost btn-xs', '✕');
        delBtn.type = 'button';
        delBtn.title = t('deleteBtn');
        delBtn.addEventListener('click', function () {
          state.editingStartupUrls.splice(idx, 1);
          renderStartupUrlsEditor();
        });
        row.appendChild(delBtn);
      }
      listEl.appendChild(row);
    });
  }

  function renderExtensionsEditor() {
    var listEl = $('extensionsList');
    if (!listEl) return;
    clearEl(listEl);

    if (!state.editingExtensions.length) {
      var empty = el('div', 'hint', currentLang === 'en' ? 'No custom unpacked extensions added.' : 'هیچ افزونه اختصاصی اضافه نشده است.');
      listEl.appendChild(empty);
      return;
    }

    state.editingExtensions.forEach(function (extPath, idx) {
      var row = el('div', 'ext-item');
      var pathSpan = el('span', 'ext-item-path', extPath);
      pathSpan.title = extPath;
      row.appendChild(pathSpan);

      var rmBtn = el('button', 'btn btn-danger btn-xs', '✕');
      rmBtn.type = 'button';
      rmBtn.title = t('deleteBtn');
      rmBtn.addEventListener('click', function () {
        state.editingExtensions.splice(idx, 1);
        renderExtensionsEditor();
      });
      row.appendChild(rmBtn);
      listEl.appendChild(row);
    });
  }

  function loadProfileActivityTimeline(profileId) {
    var listEl = $('profileActivityList');
    if (!listEl) return;
    clearEl(listEl);
    if (!profileId) {
      listEl.appendChild(el('div', 'hint', currentLang === 'en' ? 'Save the profile first to view activity timeline.' : 'برای مشاهده تاریخچه فعالیت، ابتدا پروفایل را ذخیره کنید.'));
      return;
    }
    var a = api();
    if (!a || typeof a.listAuditLogs !== 'function') return;
    listEl.appendChild(el('div', 'hint', currentLang === 'en' ? 'Loading timeline…' : 'در حال بارگذاری…'));
    a.listAuditLogs({ profileId: profileId, limit: 100 }).then(function (logs) {
      clearEl(listEl);
      var rows = Array.isArray(logs) ? logs : [];
      if (!rows.length) {
        listEl.appendChild(el('div', 'hint', currentLang === 'en' ? 'No activity recorded for this profile yet.' : 'هنوز فعالیتی برای این پروفایل ثبت نشده است.'));
        return;
      }
      rows.forEach(function (item) {
        var lvl = item.level === 'warn' ? 'level-warn' : (item.level === 'security' ? 'level-security' : '');
        var row = el('div', 'activity-item ' + lvl);
        var main = el('div', 'activity-main');
        main.appendChild(el('div', 'activity-action', item.action || 'event'));
        if (item.details) main.appendChild(el('div', 'activity-details', item.details));
        row.appendChild(main);
        row.appendChild(el('div', 'activity-time', formatFaDate(item.ts)));
        listEl.appendChild(row);
      });
    }).catch(function () {
      clearEl(listEl);
      listEl.appendChild(el('div', 'hint', currentLang === 'en' ? 'Failed to load activity.' : 'خطا در دریافت تاریخچه.'));
    });
  }

  function refreshModalStorageBar(profile) {
    var bar = $('modalStorageBar');
    var usageEl = $('modalDiskUsageVal');
    var cacheEl = $('modalCacheSizeVal');
    if (!bar) return;

    if (!profile || !profile.id || profile.saveData === false) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    var cachedInfo = state.storageMap[profile.id];
    if (cachedInfo && cachedInfo.ok) {
      if (usageEl) usageEl.textContent = formatBytes(cachedInfo.totalBytes);
      if (cacheEl) cacheEl.textContent = '(' + (currentLang === 'en' ? 'Cache: ' : 'کش: ') + formatBytes(cachedInfo.cacheBytes) + ')';
    } else {
      if (usageEl) usageEl.textContent = '…';
      if (cacheEl) cacheEl.textContent = '';
    }
    var a = api();
    if (a && typeof a.getProfileStorageInfo === 'function') {
      a.getProfileStorageInfo(profile.id).then(function (info) {
        if (info && info.ok) {
          state.storageMap[profile.id] = info;
          if (state.editingId === profile.id) {
            if (usageEl) usageEl.textContent = formatBytes(info.totalBytes);
            if (cacheEl) cacheEl.textContent = '(' + (currentLang === 'en' ? 'Cache: ' : 'کش: ') + formatBytes(info.cacheBytes) + ')';
          }
        }
      }).catch(function () {});
    }
  }

  /* ---------- Profile Modal Tabs & Open/Close ---------- */

  function switchModalTab(tabId) {
    var tabs = document.querySelectorAll('#profileModal .modal-tab-btn');
    var panes = document.querySelectorAll('#profileForm .tab-pane');
    tabs.forEach(function (btn) {
      var isActive = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.tabIndex = isActive ? 0 : -1;
    });
    panes.forEach(function (pane) {
      var isActive = pane.id === tabId;
      pane.classList.toggle('active', isActive);
      pane.hidden = !isActive;
    });
    if (tabId === 'tabActivity') {
      loadProfileActivityTimeline(state.editingId);
    }
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu, .card-menu-dropdown').forEach(function (d) {
      d.hidden = true;
    });
    var toolsBtn = $('btnToolsMenu');
    if (toolsBtn) toolsBtn.setAttribute('aria-expanded', 'false');
  }

  function openProfileModal(mode, profile) {
    var overlay = $('profileModal');
    if (!overlay) return;
    switchModalTab('tabGeneral');
    var titleEl = $('profileModalTitle');
    var nameInput = $('profileName');
    var saveBtn = $('btnSaveProfile');
    var hiddenId = $('editingProfileId');

    state.editingId = mode === 'edit' && profile ? profile.id : null;
    state.editingSeed = (mode === 'edit' && profile && profile.fingerprint && profile.fingerprint.seed) ? profile.fingerprint.seed : null;
    state._lastTestedProxyTz = null;
    state._detectedLinuxExit = !!(mode === 'edit' && profile && profile.proxy && profile.proxy.enabled);

    if (hiddenId) hiddenId.value = state.editingId || '';
    if (titleEl) titleEl.textContent = mode === 'edit' ? t('editTitle') : t('createTitle');
    if (saveBtn) saveBtn.textContent = mode === 'edit' ? t('saveEdit') : t('saveCreate');

    var deleteModalBtn = $('btnDeleteProfileModal');
    if (deleteModalBtn) {
      if (mode === 'edit' && profile) {
        deleteModalBtn.hidden = false;
        deleteModalBtn.textContent = t('deleteProfileBtn');
        deleteModalBtn.onclick = function () {
          closeProfileModal();
          handleDelete(profile.id);
        };
      } else {
        deleteModalBtn.hidden = true;
        deleteModalBtn.onclick = null;
      }
    }

    if (nameInput) {
      nameInput.value = profile ? (profile.name || '') : '';
      updateCharCount();
    }

    if ($('profileStatus')) {
      var stVal = (profile && profile.status) || 'ready';
      $('profileStatus').value = (stVal === 'review' || stVal === 'archived') ? stVal : 'ready';
    }
    if ($('profileGroup')) $('profileGroup').value = (profile && profile.group) || '';
    if ($('profilePinned')) $('profilePinned').checked = !!(profile && profile.pinned);

    // Multi-tab startup URLs
    if (profile && Array.isArray(profile.startupUrls) && profile.startupUrls.length > 0) {
      state.editingStartupUrls = profile.startupUrls.slice();
    } else if (profile && profile.startupUrl) {
      state.editingStartupUrls = [profile.startupUrl];
    } else {
      state.editingStartupUrls = [''];
    }
    renderStartupUrlsEditor();

    // Custom extensions
    state.editingExtensions = (profile && Array.isArray(profile.customExtensions)) ? profile.customExtensions.slice() : [];
    renderExtensionsEditor();

    setSelectedColor((profile && profile.color) || COLORS[Math.floor(Math.random() * COLORS.length)]);

    var caps = (profile && profile.bandwidth) || {};
    $('downloadLimit').value = caps.download || '';
    $('uploadLimit').value = caps.upload || '';
    var saveCheck = $('profileSaveData');
    if (saveCheck) saveCheck.checked = profile ? (profile.saveData !== false) : true;
    var tagsInput = $('profileTags');
    if (tagsInput) tagsInput.value = (profile && Array.isArray(profile.tags)) ? profile.tags.join(', ') : '';
    var notesInput = $('profileNotes');
    if (notesInput) notesInput.value = (profile && profile.notes) || '';

    refreshModalStorageBar(profile);

    var proxyTestBadge = $('proxyTestResult');
    if (proxyTestBadge) {
      proxyTestBadge.hidden = true;
      proxyTestBadge.className = 'proxy-test-badge';
      proxyTestBadge.textContent = '';
    }

    var fp = (profile && profile.fingerprint) || {};
    $('fpOs').value = fp.os || 'windows';
    var curRes = (fp.screenWidth && fp.screenHeight) ? (fp.screenWidth + 'x' + fp.screenHeight) : '1920x1080';
    if (!setSelectValueSafe($('fpResolution'), curRes, null)) {
      $('fpResolution').value = '1920x1080';
    }

    var curGpuKey = 'nvidia-rtx4070';
    var gpuMatched = false;
    for (var k in GPU_MAP) {
      if (GPU_MAP[k].name === fp.webglGpuName || (fp.webglRenderer && GPU_MAP[k].renderer === fp.webglRenderer)) {
        curGpuKey = k;
        gpuMatched = true;
        break;
      }
    }
    if (!gpuMatched) {
      for (var k2 in GPU_MAP) {
        if (GPU_MAP[k2].vendor === fp.webglVendor) {
          curGpuKey = k2;
          break;
        }
      }
    }
    $('fpGpu').value = curGpuKey;
    $('fpCores').value = String(fp.hardwareConcurrency || 8);
    $('fpMemory').value = String(fp.deviceMemory || 16);

    var targetTzVal = fp.timezone || 'America/New_York';
    setSelectValueSafe($('fpTimezone'), targetTzVal, targetTzVal);

    $('fpLanguage').value = fp.language || 'en-US';
    if ($('fpCaptchaSafe')) $('fpCaptchaSafe').checked = fp.captchaSafe !== false;
    $('fpCanvasNoise').checked = fp.canvasNoise !== false;
    $('fpAudioNoise').checked = fp.audioNoise !== false;
    $('fpWebglNoise').checked = fp.webglNoise !== false;
    $('fpWebrtcProtection').checked = fp.webrtcPolicy !== 'default';
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = fp.dnsProtection !== false;

    var pxy = (profile && profile.proxy) || {};
    var proxyEnabled = $('proxyEnabled');
    var proxyWrap = $('proxyFieldsWrap');
    proxyEnabled.checked = !!pxy.enabled;
    proxyWrap.hidden = !pxy.enabled;
    $('proxyType').value = pxy.type || 'http';
    $('proxyHost').value = pxy.host || '';
    $('proxyPort').value = pxy.port ? String(pxy.port) : '';
    $('proxyUser').value = pxy.username || '';
    $('proxyPass').value = pxy.password || '';
    if ($('proxyName')) $('proxyName').value = pxy.name || '';

    var matchedPrx = state.proxies.find(function (x) {
      return pxy.host && x.host.toLowerCase() === pxy.host.toLowerCase() && String(x.port) === String(pxy.port);
    });
    populateProfileProxyPicker(matchedPrx ? matchedPrx.id : '');

    showOverlay(overlay);
    updateHarmonyStatus();
    setTimeout(function () {
      try {
        if (nameInput) { nameInput.focus(); nameInput.select(); }
      } catch (_) {}
    }, 40);
  }

  function closeProfileModal() {
    var overlay = $('profileModal');
    if (overlay) hideOverlay(overlay);
    state.editingId = null;
  }

  function updateCharCount() {
    var nameInput = $('profileName');
    var counter = $('nameCounter');
    if (!nameInput || !counter) return;
    counter.textContent = toFaDigits(String(nameInput.value.length)) + ' / ' + toFaDigits(60);
  }

  function normalizeStartupUrl(raw) {
    var u = String(raw || '').trim();
    if (!u) return '';
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u) && !/^https?:\/\//i.test(u)) return null;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try {
      var parsed = new URL(u);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return parsed.href;
    } catch (_) {
      return null;
    }
  }

  function saveProfileFromModal() {
    if (state._savingProfile) return;
    var a = api();
    if (!a) return;
    var nameInput = $('profileName');
    var saveBtn = $('btnSaveProfile');
    var name = nameInput ? nameInput.value.trim() : '';

    if (!name) {
      toast(currentLang === 'en' ? 'Please enter profile name.' : 'نام مرورگر را وارد کنید.', 'error');
      switchModalTab('tabGeneral');
      if (nameInput) nameInput.focus();
      return;
    }

    var cleanUrls = [];
    for (var i = 0; i < state.editingStartupUrls.length; i++) {
      var rawU = String(state.editingStartupUrls[i] || '').trim();
      if (!rawU) continue;
      var normU = normalizeStartupUrl(rawU);
      if (!normU) {
        toast(currentLang === 'en' ? ('Invalid startup URL: ' + rawU) : ('آدرس شروع معتبر نیست: ' + rawU), 'error');
        switchModalTab('tabGeneral');
        return;
      }
      cleanUrls.push(normU);
    }

    var bandwidth = {};
    for (var direction of ['download', 'upload']) {
      var control = $(direction + 'Limit');
      var value = control.value.trim().replace(/[۰-۹٠-٩]/g, function (digit) {
        return String(digit.charCodeAt(0) & 15);
      });
      if (!/^\d*$/.test(value) || Number(value) > 1048576) {
        switchModalTab('tabProxy');
        control.focus();
        toast(t('invalidBandwidth'), 'error');
        return;
      }
      bandwidth[direction] = Number(value);
    }

    var proxyObj = null;
    var proxyEnabled = $('proxyEnabled').checked;
    if (proxyEnabled) {
      var host = $('proxyHost').value.trim();
      var portStr = $('proxyPort').value.trim();
      var port = parseInt(portStr, 10);
      if (!host) {
        toast(currentLang === 'en' ? 'Please enter proxy host.' : 'آدرس هاست پروکسی را وارد کنید.', 'error');
        switchModalTab('tabProxy');
        $('proxyHost').focus();
        return;
      }
      if (isNaN(port) || port < 1 || port > 65535) {
        toast(currentLang === 'en' ? 'Proxy port must be between 1 and 65535.' : 'پورت پروکسی باید عددی بین ۱ تا ۶۵۵۳۵ باشد.', 'error');
        switchModalTab('tabProxy');
        $('proxyPort').focus();
        return;
      }
      proxyObj = {
        enabled: true,
        type: $('proxyType').value,
        host: host,
        port: port,
        username: $('proxyUser').value.trim(),
        password: $('proxyPass').value.trim(),
        name: ($('proxyName') || {}).value ? $('proxyName').value.trim() : ''
      };
    }

    var resParts = ($('fpResolution').value || '1920x1080').split('x');
    var screenWidth = parseInt(resParts[0], 10) || 1920;
    var screenHeight = parseInt(resParts[1], 10) || 1080;
    var gpuKey = $('fpGpu').value || 'nvidia-rtx4070';
    var gpuInfo = GPU_MAP[gpuKey] || GPU_MAP['nvidia-rtx4070'];
    var os = $('fpOs').value || 'windows';

    var engineMajor = (state.chromium && state.chromium.majorVersion) ? state.chromium.majorVersion : '136';
    var uaSuffix = (state.chromium && state.chromium.isEdge) ? (' Edg/' + engineMajor + '.0.0.0') : '';
    var platform = 'Win32';
    var userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + engineMajor + '.0.0.0 Safari/537.36' + uaSuffix;
    if (os === 'mac') {
      platform = 'MacIntel';
      userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + engineMajor + '.0.0.0 Safari/537.36' + uaSuffix;
    } else if (os === 'linux') {
      platform = 'Linux x86_64';
      userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + engineMajor + '.0.0.0 Safari/537.36' + uaSuffix;
    }

    var timezone = $('fpTimezone').value || 'America/New_York';
    var language = $('fpLanguage').value || 'en-US';
    var captchaSafe = $('fpCaptchaSafe') ? $('fpCaptchaSafe').checked : true;

    var webglVendor = gpuInfo.vendor;
    var webglRenderer = gpuInfo.renderer;
    var webglGpuName = gpuInfo.name;
    if (os === 'linux') {
      if (webglVendor.indexOf('Apple') !== -1) {
        webglVendor = 'Google Inc. (NVIDIA)';
        webglGpuName = 'NVIDIA GeForce RTX 3060';
        webglRenderer = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.6.0 NVIDIA 550.90.07)';
      } else if (gpuKey.indexOf('intel-') === 0) {
        webglRenderer = 'ANGLE (Intel, Mesa ' + webglGpuName + ' (ADL GT2), OpenGL 4.6)';
      } else if (gpuKey.indexOf('amd-') === 0) {
        webglRenderer = 'ANGLE (AMD, ' + webglGpuName + ' (radeonsi, navi32, LLVM 17.0.6, DRM 3.57, 6.8.0-45-generic), OpenGL 4.6)';
      } else {
        webglRenderer = 'ANGLE (NVIDIA, ' + webglGpuName + '/PCIe/SSE2, OpenGL 4.6.0 NVIDIA 550.90.07)';
      }
    }

    var fingerprintObj = {
      os: os,
      platform: platform,
      userAgent: userAgent,
      screenWidth: screenWidth,
      screenHeight: screenHeight,
      webglVendor: webglVendor,
      webglRenderer: webglRenderer,
      webglGpuName: webglGpuName,
      hardwareConcurrency: parseInt($('fpCores').value, 10) || 8,
      deviceMemory: parseInt($('fpMemory').value, 10) || 16,
      canvasNoise: $('fpCanvasNoise').checked,
      audioNoise: $('fpAudioNoise').checked,
      webglNoise: $('fpWebglNoise').checked,
      captchaSafe: captchaSafe,
      webrtcPolicy: $('fpWebrtcProtection').checked ? 'disable_non_proxied_udp' : 'default',
      dnsProtection: $('fpDnsProtection') ? $('fpDnsProtection').checked : true,
      timezone: timezone,
      language: language,
      seed: state.editingSeed || (Math.floor(Math.random() * 900000) + 100000)
    };

    var saveData = $('profileSaveData') ? $('profileSaveData').checked : true;
    var tagsRaw = $('profileTags') ? $('profileTags').value : '';
    var tags = tagsRaw.split(/[,،]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var notes = $('profileNotes') ? $('profileNotes').value.trim() : '';
    var group = $('profileGroup') ? $('profileGroup').value.trim() : '';
    var status = $('profileStatus') ? $('profileStatus').value : 'ready';
    var pinned = $('profilePinned') ? $('profilePinned').checked : false;

    var payload = {
      name: name,
      color: selectedColor(),
      group: group,
      status: status,
      pinned: pinned,
      startupUrl: cleanUrls[0] || '',
      startupUrls: cleanUrls,
      customExtensions: state.editingExtensions.slice(),
      saveData: saveData,
      bandwidth: bandwidth,
      tags: tags,
      notes: notes,
      proxy: proxyObj,
      fingerprint: fingerprintObj
    };

    state._savingProfile = true;
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = currentLang === 'en' ? 'Saving…' : 'در حال ذخیره…'; }
    var done = function () {
      state._savingProfile = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = state.editingId ? t('saveEdit') : t('saveCreate');
      }
    };

    if (state.editingId) {
      a.updateProfile(state.editingId, payload)
        .then(function (updated) {
          done();
          if (!updated) {
            toast(currentLang === 'en' ? 'Profile not found.' : 'مرورگر پیدا نشد.', 'error');
            return loadProfiles();
          }
          closeProfileModal();
          toast(currentLang === 'en' ? 'Changes saved successfully.' : 'تغییرات با موفقیت ذخیره شد.', 'success');
          return loadProfiles();
        })
        .catch(function (err) {
          done();
          toast((currentLang === 'en' ? 'Error saving changes: ' : 'خطا در ذخیره تغییرات: ') + errMsg(err), 'error');
        });
    } else {
      a.createProfile(payload)
        .then(function (created) {
          done();
          if (!created) {
            toast(currentLang === 'en' ? 'Failed to create profile.' : 'ساخت مرورگر ناموفق بود.', 'error');
            return;
          }
          closeProfileModal();
          toast(currentLang === 'en' ? 'Profile created with isolated identity.' : 'مرورگر جدید با هویت اختصاصی ساخته شد.', 'success');
          return loadProfiles();
        })
        .catch(function (err) {
          done();
          toast((currentLang === 'en' ? 'Error creating profile: ' : 'خطا در ساخت مرورگر: ') + errMsg(err), 'error');
        });
    }
  }

  /* ---------- Data Loading ---------- */

  function refreshStorageForProfiles() {
    var a = api();
    if (!a || typeof a.getProfileStorageInfo !== 'function') return;
    state.profiles.forEach(function (p) {
      if (p.saveData === false) return;
      a.getProfileStorageInfo(p.id).then(function (info) {
        if (info && info.ok) {
          state.storageMap[p.id] = info;
          var card = document.querySelector('.profile-card[data-id="' + p.id.replace(/"/g, '') + '"]');
          if (card) {
            var chip = card.querySelector('[data-chip="storage"]');
            if (chip) {
              chip.textContent = '' + formatBytes(info.totalBytes);
              chip.title = (currentLang === 'en' ? 'Cache: ' : 'کش: ') + formatBytes(info.cacheBytes);
            }
          }
        }
      }).catch(function () {});
    });
  }

  function loadProfiles() {
    var a = api();
    if (!a) return Promise.resolve();
    if (state.vault && state.vault.configured && state.vault.locked) return Promise.resolve();
    return a.listProfiles()
      .then(function (list) {
        state.profiles = Array.isArray(list) ? list : [];
        // Prune selectedIds to existing profiles
        var idSet = {};
        state.profiles.forEach(function (p) { idSet[p.id] = true; });
        state.selectedIds = state.selectedIds.filter(function (id) { return !!idSet[id]; });

        return refreshActiveWindows().then(function () {
          renderSidebarFilters();
          renderProfiles();
          refreshStorageForProfiles();
        });
      })
      .catch(function (err) {
        toast((currentLang === 'en' ? 'Error loading profiles: ' : 'خطا در بارگذاری فهرست: ') + errMsg(err), 'error');
        state.profiles = [];
        renderSidebarFilters();
        renderProfiles();
      });
  }

  function refreshActiveWindows() {
    var a = api();
    if (!a) return Promise.resolve();
    return a.getRunning()
      .then(function (res) {
        state.activeIds = (res && Array.isArray(res.running)) ? res.running : [];
        state.activeCounts = (res && res.counts) || {};
      })
      .catch(function () {
        state.activeIds = [];
        state.activeCounts = {};
      });
  }

  function refreshChromiumStatus() {
    var a = api();
    if (!a) return Promise.resolve();
    return a.getChromiumStatus()
      .then(function (s) {
        state.chromium = s || { found: false };
        renderChromiumStatus();
      })
      .catch(function () {
        state.chromium = { found: false };
        renderChromiumStatus();
      });
  }

  function loadWorkspaceData() {
    refreshChromiumStatus();
    if (state.vault && state.vault.configured && state.vault.locked) {
      renderProfiles();
      return;
    }
    loadProfiles();
    loadProxiesList();
    refreshApiStatus();
  }

  /* ---------- Filtering & Sidebar ---------- */

  function isProfileRunning(p) {
    return state.activeIds.indexOf(p.id) !== -1;
  }

  // Live sessions temporarily take precedence over the saved profile status.
  function visibleStatus(p) {
    if (isProfileRunning(p)) return 'running';
    return p.status === 'review' || p.status === 'archived' ? p.status : 'ready';
  }

  function filteredProfiles() {
    var q = state.query.trim().toLowerCase();
    var selTag = state.selectedTag;
    var selGroup = state.selectedGroup;
    var selStatus = state.selectedStatus;
    var quick = state.quickFilter;

    return state.profiles.filter(function (p) {
      if (quick === 'pinned' && !p.pinned) return false;

      if (selGroup === '__ungrouped__') {
        if (p.group && p.group.trim()) return false;
      } else if (selGroup) {
        if ((p.group || '').trim() !== selGroup) return false;
      }

      if (selStatus && selStatus !== 'all' && visibleStatus(p) !== selStatus) return false;

      if (selTag) {
        if (!Array.isArray(p.tags) || p.tags.indexOf(selTag) === -1) return false;
      }

      if (!q) return true;
      var matchName = String(p.name || '').toLowerCase().includes(q);
      var matchGroup = String(p.group || '').toLowerCase().includes(q);
      var matchStatus = visibleStatus(p).includes(q) || String(p.status || 'ready').toLowerCase().includes(q);
      var matchGpu = p.fingerprint && String(p.fingerprint.webglGpuName || '').toLowerCase().includes(q);
      var matchOs = p.fingerprint && String(p.fingerprint.os || '').toLowerCase().includes(q);
      var matchProxy = p.proxy && p.proxy.enabled && String(p.proxy.host || '').toLowerCase().includes(q);
      var matchTags = Array.isArray(p.tags) && p.tags.some(function (tg) { return String(tg || '').toLowerCase().includes(q); });
      var matchNotes = String(p.notes || '').toLowerCase().includes(q);
      return matchName || matchGroup || matchStatus || matchGpu || matchOs || matchProxy || matchTags || matchNotes;
    });
  }

  function renderSidebarFilters() {
    // Quick Counts
    var total = state.profiles.length;
    var pinnedCount = state.profiles.filter(function (p) { return !!p.pinned; }).length;
    if ($('countAllProfiles')) $('countAllProfiles').textContent = toDigits(total);
    if ($('countPinnedProfiles')) $('countPinnedProfiles').textContent = toDigits(pinnedCount);

    var btnAll = $('btnFilterAll');
    var btnPinned = $('btnFilterPinned');
    if (btnAll) btnAll.classList.toggle('active', state.quickFilter === 'all' && !state.selectedGroup);
    if (btnPinned) btnPinned.classList.toggle('active', state.quickFilter === 'pinned');

    // Groups & Datalist
    var groupsMap = {};
    var ungroupedCount = 0;
    state.profiles.forEach(function (p) {
      var g = (p.group || '').trim();
      if (g) groupsMap[g] = (groupsMap[g] || 0) + 1;
      else ungroupedCount++;
    });
    var groups = Object.keys(groupsMap).sort();

    var dl = $('groupSuggestions');
    if (dl) {
      clearEl(dl);
      groups.forEach(function (g) {
        var opt = document.createElement('option');
        opt.value = g;
        dl.appendChild(opt);
      });
    }

    if (state.selectedGroup && state.selectedGroup !== '__ungrouped__' && groupsMap[state.selectedGroup] == null) {
      state.selectedGroup = null;
    }

    var groupsListEl = $('groupsSidebarList');
    if (groupsListEl) {
      clearEl(groupsListEl);
      var allGrpBtn = el('button', 'sidebar-nav-btn' + (!state.selectedGroup ? ' active' : ''));
      allGrpBtn.type = 'button';
      var lblAll = el('span');
      lblAll.appendChild(document.createTextNode(t('allGroups')));
      allGrpBtn.appendChild(lblAll);
      allGrpBtn.appendChild(el('span', 'sidebar-count', toDigits(total)));
      allGrpBtn.addEventListener('click', function () {
        state.selectedGroup = null;
        renderSidebarFilters();
        renderProfiles();
      });
      groupsListEl.appendChild(allGrpBtn);

      groups.forEach(function (grp) {
        var isActive = state.selectedGroup === grp;
        var btn = el('button', 'sidebar-nav-btn' + (isActive ? ' active' : ''));
        btn.type = 'button';
        var lbl = el('span');
        lbl.textContent = grp;
        btn.appendChild(lbl);
        btn.appendChild(el('span', 'sidebar-count', toDigits(groupsMap[grp])));
        btn.addEventListener('click', function () {
          state.selectedGroup = isActive ? null : grp;
          renderSidebarFilters();
          renderProfiles();
        });
        groupsListEl.appendChild(btn);
      });

      if (groups.length > 0 && ungroupedCount > 0) {
        var isUng = state.selectedGroup === '__ungrouped__';
        var uBtn = el('button', 'sidebar-nav-btn' + (isUng ? ' active' : ''));
        uBtn.type = 'button';
        var uLbl = el('span');
        uLbl.textContent = t('ungrouped');
        uBtn.appendChild(uLbl);
        uBtn.appendChild(el('span', 'sidebar-count', toDigits(ungroupedCount)));
        uBtn.addEventListener('click', function () {
          state.selectedGroup = isUng ? null : '__ungrouped__';
          renderSidebarFilters();
          renderProfiles();
        });
        groupsListEl.appendChild(uBtn);
      }
    }

    // Status Counts & Active States
    var counts = { all: total, ready: 0, running: 0, review: 0, archived: 0 };
    state.profiles.forEach(function (p) {
      counts[visibleStatus(p)]++;
    });

    document.querySelectorAll('[data-status-count]').forEach(function (node) {
      var key = node.getAttribute('data-status-count');
      node.textContent = toDigits(counts[key] || 0);
    });
    document.querySelectorAll('[data-status-filter]').forEach(function (btn) {
      var st = btn.getAttribute('data-status-filter');
      btn.setAttribute('aria-pressed', String(state.selectedStatus === st));
      btn.classList.toggle('active', state.selectedStatus === st);
    });

    document.querySelectorAll('.sidebar-nav-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
    });
    renderTagsFilterBar();
  }

  function renderTagsFilterBar() {
    var bar = $('tagsFilterBar');
    var listEl = $('tagsFilterList');
    if (!bar || !listEl) return;

    var tagCounts = {};
    state.profiles.forEach(function (p) {
      if (Array.isArray(p.tags)) {
        p.tags.forEach(function (tg) {
          var trimmed = String(tg || '').trim();
          if (trimmed) tagCounts[trimmed] = (tagCounts[trimmed] || 0) + 1;
        });
      }
    });

    var tags = Object.keys(tagCounts).sort();
    if (tags.length === 0) {
      bar.hidden = true;
      clearEl(listEl);
      state.selectedTag = null;
      return;
    }
    if (state.selectedTag && tagCounts[state.selectedTag] == null) {
      state.selectedTag = null;
    }

    bar.hidden = false;
    clearEl(listEl);

    var allBtn = el('button', 'tag-filter-btn' + (!state.selectedTag ? ' active' : ''), t('all') + ' (' + toDigits(state.profiles.length) + ')');
    allBtn.type = 'button';
    allBtn.addEventListener('click', function () {
      state.selectedTag = null;
      renderTagsFilterBar();
      renderProfiles();
    });
    listEl.appendChild(allBtn);

    tags.forEach(function (tag) {
      var isActive = state.selectedTag === tag;
      var btn = el('button', 'tag-filter-btn' + (isActive ? ' active' : ''), '#' + tag + ' (' + toDigits(tagCounts[tag]) + ')');
      btn.type = 'button';
      btn.addEventListener('click', function () {
        state.selectedTag = isActive ? null : tag;
        renderTagsFilterBar();
        renderProfiles();
      });
      listEl.appendChild(btn);
    });
  }

  function updateBulkToolbarUI(visibleList) {
    var toolbar = $('bulkToolbar');
    var countBadge = $('bulkSelectedCount');
    var selectAllChk = $('chkSelectAllProfiles');
    var rrBtn = $('btnRoundRobinAssignProxies');
    var selectedCount = state.selectedIds.length;

    if (toolbar) toolbar.hidden = selectedCount === 0;
    if (countBadge) {
      countBadge.textContent = currentLang === 'en'
        ? (selectedCount + ' selected')
        : (toDigits(selectedCount) + ' مورد انتخاب‌شده');
    }
    if (rrBtn) rrBtn.hidden = selectedCount === 0;
    if ($('proxyBulkAssignHint')) {
      $('proxyBulkAssignHint').textContent = selectedCount > 0
        ? (currentLang === 'en' ? (selectedCount + ' profile(s) selected for assignment') : (toDigits(selectedCount) + ' پروفایل برای تخصیص انتخاب شده‌اند'))
        : '';
    }

    if (selectAllChk) {
      var list = visibleList || filteredProfiles();
      if (!list.length) {
        selectAllChk.checked = false;
        selectAllChk.indeterminate = false;
      } else {
        var allChecked = list.every(function (p) { return state.selectedIds.indexOf(p.id) !== -1; });
        var someChecked = list.some(function (p) { return state.selectedIds.indexOf(p.id) !== -1; });
        selectAllChk.checked = allChecked;
        selectAllChk.indeterminate = !allChecked && someChecked;
      }
    }
  }

  function populateBulkProxySelect() {
    var sel = $('bulkProxySelect');
    if (!sel) return;
    var prev = sel.value;
    clearEl(sel);

    var optDef = document.createElement('option');
    optDef.value = '';
    optDef.textContent = t('bulkAssignProxyOpt');
    sel.appendChild(optDef);

    var optRR = document.createElement('option');
    optRR.value = '__round_robin__';
    optRR.textContent = t('bulkProxyRoundRobin');
    sel.appendChild(optRR);

    var optClr = document.createElement('option');
    optClr.value = '__clear__';
    optClr.textContent = t('bulkProxyClear');
    sel.appendChild(optClr);

    state.proxies.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      var labelPrefix = p.name ? (p.name + ' — ') : '';
      opt.textContent = (p.flag || '🌐') + ' ' + labelPrefix + (p.type || 'http').toUpperCase() + ' ' + p.host + ':' + p.port;
      sel.appendChild(opt);
    });

    if (prev) sel.value = prev;
  }

  /* ---------- Profile Cards Rendering (Zero HTML string injection, Delegated Events) ---------- */

  function buildNewCard() {
    var card = el('button', 'card new-card');
    card.type = 'button';
    card.title = t('newCardTitle');
    card.setAttribute('data-action', 'new-profile');
    card.appendChild(el('span', 'new-plus', '＋'));
    card.appendChild(el('span', 'new-title', t('newCardTitle')));
    card.appendChild(el('span', 'new-desc', t('newCardDesc')));
    return card;
  }

  function buildProfileCard(p) {
    var tpl = $('profileCardTemplate');
    var card;
    if (tpl && tpl.content && tpl.content.firstElementChild) {
      card = tpl.content.firstElementChild.cloneNode(true);
    } else {
      card = el('article', 'card profile-card');
    }
    card.setAttribute('data-id', p.id);

    var isSelected = state.selectedIds.indexOf(p.id) !== -1;
    card.classList.toggle('card-selected', isSelected);
    var selCb = card.querySelector('.card-select-cb');
    if (selCb) selCb.checked = isSelected;

    var dot = card.querySelector('.color-dot');
    if (dot) {
      dot.style.setProperty('--profile-color', p.color || '#4f8cff');
      dot.textContent = Array.from((p.name || '').trim())[0]?.toUpperCase() || '•';
    }
    var nameEl = card.querySelector('.profile-name');
    if (nameEl) { nameEl.textContent = p.name || (currentLang === 'en' ? 'Untitled' : 'بدون نام'); nameEl.title = p.name || ''; }

    var pinBtn = card.querySelector('.pin-btn');
    if (pinBtn) {
      pinBtn.classList.toggle('pinned', !!p.pinned);
      pinBtn.setAttribute('aria-pressed', String(!!p.pinned));
      pinBtn.title = currentLang === 'en' ? (p.pinned ? 'Unpin' : 'Pin') : (p.pinned ? 'حذف پین' : 'پین کردن');
    }

    if (pinBtn) pinBtn.setAttribute('aria-label', pinBtn.title + ' ' + p.name);
    if (selCb) selCb.setAttribute('aria-label', (currentLang === 'fa' ? 'انتخاب ' : 'Select ') + p.name);
    var pStatus = visibleStatus(p);
    var isRunning = pStatus === 'running';
    var activeBadge = card.querySelector('[data-active-badge]');
    if (activeBadge) {
      activeBadge.hidden = !isRunning;
      var count = state.activeCounts[p.id] || 1;
      activeBadge.textContent = '● ' + t('statusRunning') + (count > 1 ? ' (' + toDigits(count) + ')' : '');
    }

    var statusBadge = card.querySelector('[data-status-badge]');
    if (statusBadge) {
      statusBadge.className = 'pill pill-status status-' + pStatus;
      if (pStatus === 'review') statusBadge.textContent = t('statusReview');
      else if (pStatus === 'archived') statusBadge.textContent = t('statusArchived');
      else statusBadge.textContent = t('statusReady');
      statusBadge.hidden = isRunning;
    }

    var groupBadge = card.querySelector('[data-group-badge]');
    if (groupBadge) {
      if (p.group && p.group.trim()) {
        groupBadge.hidden = false;
        groupBadge.textContent = p.group.trim();
        groupBadge.title = p.group.trim();
      } else {
        groupBadge.hidden = true;
      }
    }

    // Tags
    var tagsContainer = card.querySelector('[data-card-tags]');
    if (tagsContainer) {
      clearEl(tagsContainer);
      if (Array.isArray(p.tags) && p.tags.length > 0) {
        tagsContainer.hidden = false;
        p.tags.forEach(function (tag) {
          var tPill = el('button', 'tag-pill', '#' + tag);
          tPill.type = 'button';
          tPill.setAttribute('data-tag-click', tag);
          tagsContainer.appendChild(tPill);
        });
      } else {
        tagsContainer.hidden = true;
      }
    }

    // Chips
    var fp = p.fingerprint || {};
    var osChip = card.querySelector('[data-chip="os"]');
    if (osChip) {
      osChip.textContent = fp.os === 'mac' ? 'macOS' : (fp.os === 'linux' ? 'Linux' : (fp.os === 'windows10' ? (currentLang === 'en' ? 'Windows 10' : 'ویندوز ۱۰') : (currentLang === 'en' ? 'Windows 11' : 'ویندوز ۱۱')));
    }

    var tzChip = card.querySelector('[data-chip="tz"]');
    if (tzChip) {
      var tzName = fp.timezone || 'America/New_York';
      tzChip.textContent = tzName.replace(/^.*\//, '');
      tzChip.title = tzName;
    }

    var gpuChip = card.querySelector('[data-chip="gpu"]');
    if (gpuChip) {
      var gName = fp.webglGpuName || 'RTX 4070';
      gpuChip.textContent = gName;
      gpuChip.title = fp.webglRenderer || gName;
    }

    var hwChip = card.querySelector('[data-chip="hw"]');
    if (hwChip) {
      hwChip.textContent = toDigits(fp.hardwareConcurrency || 8) + ' ' + (currentLang === 'en' ? 'Cores' : 'هسته') + ' / ' + toDigits(fp.deviceMemory || 16) + 'GB';
    }

    var modeChip = card.querySelector('[data-chip="mode"]');
    if (modeChip) {
      var isPersist = p.saveData !== false;
      modeChip.textContent = isPersist ? t('persistentChip') : t('ephemeralChip');
      modeChip.className = 'chip chip-mode ' + (isPersist ? 'chip-persistent' : 'chip-ephemeral');
    }

    var storageChip = card.querySelector('[data-chip="storage"]');
    if (storageChip) {
      if (p.saveData === false) {
        storageChip.hidden = true;
      } else {
        storageChip.hidden = false;
        var stInfo = state.storageMap[p.id];
        storageChip.textContent = stInfo && stInfo.ok ? (formatBytes(stInfo.totalBytes)) : '—';
      }
    }

    var rateChip = card.querySelector('[data-chip="bandwidth"]');
    if (rateChip && p.bandwidth && (p.bandwidth.download || p.bandwidth.upload)) {
      rateChip.hidden = false;
      rateChip.textContent = '↓ ' + (p.bandwidth.download ? toDigits(p.bandwidth.download) : '∞') +
        '   ↑ ' + (p.bandwidth.upload ? toDigits(p.bandwidth.upload) : '∞') + ' KiB/s';
      rateChip.title = t('bandwidthTitle');
      rateChip.setAttribute('aria-label', t('downloadLimit') + ' ' + (p.bandwidth.download || '∞') +
        ', ' + t('uploadLimit') + ' ' + (p.bandwidth.upload || '∞'));
    }

    var proxyChip = card.querySelector('[data-chip="proxy"]');
    if (proxyChip) {
      if (p.proxy && p.proxy.enabled && p.proxy.host) {
        proxyChip.hidden = false;
        var pLabel = p.proxy.name ? (p.proxy.name + ' (' + p.proxy.host + ':' + p.proxy.port + ')') : (p.proxy.host + ':' + p.proxy.port);
        proxyChip.textContent = (currentLang === 'en' ? 'Proxy: ' : 'پروکسی: ') + pLabel;
        proxyChip.title = p.proxy.host + ':' + p.proxy.port;
      } else {
        proxyChip.hidden = true;
      }
    }

    var extChip = card.querySelector('[data-chip="ext"]');
    if (extChip) {
      var extCount = Array.isArray(p.customExtensions) ? p.customExtensions.length : 0;
      if (extCount > 0) {
        extChip.hidden = false;
        extChip.textContent = toDigits(extCount) + ' ' + (currentLang === 'en' ? 'Ext' : 'افزونه');
      } else {
        extChip.hidden = true;
      }
    }

    var notesEl = card.querySelector('[data-card-notes]');
    if (notesEl) {
      if (p.notes && p.notes.trim()) {
        notesEl.hidden = false;
        notesEl.textContent = p.notes.trim();
        notesEl.title = p.notes.trim();
      } else {
        notesEl.hidden = true;
      }
    }

    var urlEl = card.querySelector('.startup-url');
    if (urlEl) {
      var urls = (Array.isArray(p.startupUrls) && p.startupUrls.length > 0)
        ? p.startupUrls
        : (p.startupUrl ? [p.startupUrl] : []);
      if (urls.length > 0) {
        urlEl.textContent = urls[0] + (urls.length > 1 ? ('  (+' + (urls.length - 1) + ' ' + (currentLang === 'en' ? 'tabs' : 'تب') + ')') : '');
        urlEl.title = urls.join('\n');
        urlEl.hidden = false;
      } else {
        urlEl.hidden = true;
      }
    }

    var meta = card.querySelector('.last-launched');
    if (meta) {
      meta.textContent = p.lastLaunched ? t('lastLaunched') + ': ' + timeAgoFa(p.lastLaunched) : t('neverLaunched');
      meta.title = formatFaDate(p.lastLaunched);
    }

    // Localize template buttons cleanly with textContent
    card.querySelectorAll('[data-i18n]').forEach(function (node) {
      var k = node.getAttribute('data-i18n');
      if (k) node.textContent = t(k);
    });

    var labels = {
      edit: currentLang === 'fa' ? 'ویرایش' : 'Edit',
      clone: t('menuClone'),
      'toggle-menu': currentLang === 'fa' ? 'گزینه‌های بیشتر' : 'More options',
      cookies: t('menuCookies'),
      launch: t('launchBtn'),
      stop: t('stopBtn')
    };
    card.querySelectorAll('button[data-action]').forEach(function (button) {
      var label = labels[button.dataset.action];
      if (!label) return;
      button.setAttribute('aria-label', label + ' ' + p.name);
      button.title = label;
    });

    var isLaunching = !!state.launching[p.id];
    var isStopping = !!state.stopping[p.id];
    var launchBtn = card.querySelector('button[data-action="launch"]');
    var stopBtn = card.querySelector('button[data-action="stop"]');

    if (launchBtn && stopBtn) {
      if (isRunning) {
        launchBtn.hidden = true;
        stopBtn.hidden = false;
        stopBtn.disabled = isStopping;
        stopBtn.querySelector('span').textContent = isStopping ? t('stopping') : t('stopBtn');
      } else {
        stopBtn.hidden = true;
        launchBtn.hidden = false;
        launchBtn.disabled = isLaunching;
        launchBtn.querySelector('span').textContent = isLaunching ? t('launching') : t('launchBtn');
      }
    }

    var cleanBtn = card.querySelector('.btn-mini-action[data-action="clean-cache"]');
    if (cleanBtn) cleanBtn.hidden = p.saveData === false;

    return card;
  }

  function renderProfiles() {
    var grid = $('profileGrid');
    var empty = $('emptyState');
    var noRes = $('noResults');
    var countEl = $('profilesCount');
    var activeCount = $('activeCount');
    if (!grid) return;

    grid.classList.toggle('list-view', state.viewMode === 'list');
    var expanded = new Set(Array.from(grid.querySelectorAll('.profile-details[open]'), function (node) {
      return node.closest('.profile-card').dataset.id;
    }));
    clearEl(grid);

    var list = filteredProfiles().slice().sort(function (a, b) {
      var pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return (b.lastLaunched || b.createdAt || 0) - (a.lastLaunched || a.createdAt || 0);
    });

    if (countEl) {
      countEl.textContent = state.profiles.length === 0
        ? ''
        : toDigits(list.length) + (list.length === state.profiles.length ? '' : ' / ' + toDigits(state.profiles.length));
    }
    if (activeCount) activeCount.textContent = toDigits(state.activeIds.length);

    var hasActiveFilters = state.query.trim().length > 0 || state.quickFilter !== 'all' || !!state.selectedGroup || state.selectedStatus !== 'all' || !!state.selectedTag;

    updateBulkToolbarUI(list);

    if (state.profiles.length === 0 && !hasActiveFilters) {
      if (empty) empty.hidden = false;
      if (noRes) noRes.hidden = true;
      return;
    }
    if (empty) empty.hidden = true;

    if (list.length === 0 && hasActiveFilters) {
      if (noRes) noRes.hidden = false;
      return;
    }
    if (noRes) noRes.hidden = true;

    list.forEach(function (p) {
      var card = buildProfileCard(p);
      if (expanded.has(String(p.id))) card.querySelector('.profile-details').open = true;
      grid.appendChild(card);
    });
    grid.appendChild(buildNewCard());
  }

  /* ---------- Engine Status & Download ---------- */

  function renderChromiumStatus() {
    var badge = $('chromiumStatus');
    var dlBtn = $('btnDownloadChromium');
    var s = state.chromium || {};
    var pathEl = $('chromiumPath');
    var isEn = currentLang === 'en';

    if (pathEl) {
      pathEl.textContent = s.found ? (s.name || 'jozmoz') : (isEn ? 'Not Found' : 'یافت نشد');
      pathEl.title = s.path || (s.name || 'jozmoz Browser Engine');
    }

    if (badge) {
      badge.classList.remove('status-ok', 'status-warn', 'status-info', 'status-checking');
      if (s.found) {
        badge.classList.add('status-ok');
        badge.textContent = t('engineReady');
        badge.title = (s.name || 'jozmoz Engine') + (isEn ? ' Ready' : ' آماده است');
      } else {
        badge.classList.add('status-warn');
        badge.textContent = t('engineNotFound');
        badge.title = isEn ? 'Dedicated jozmoz browser engine not installed — download required' : 'موتور اختصاصی مرورگر نصب نیست — دانلود اجباری است';
      }
    }

    if (dlBtn) {
      dlBtn.classList.remove('attention');
      if (state.downloading) {
        dlBtn.hidden = false;
        dlBtn.disabled = true;
        dlBtn.textContent = isEn ? '⏳ Downloading…' : '⏳ در حال دانلود…';
      } else if (s.found) {
        dlBtn.hidden = true;
      } else {
        dlBtn.hidden = false;
        dlBtn.disabled = false;
        dlBtn.classList.add('attention');
        dlBtn.textContent = isEn ? '⬇ Download Engine' : '⬇ دانلود موتور مرورگر';
      }
    }

    var banner = $('noBrowserBanner');
    if (banner) banner.hidden = !!s.found;
  }

  function setProgress(percent, label) {
    var wrap = $('downloadBarWrap');
    var bar = $('downloadProgressBar');
    var role = $('downloadProgressRole');
    var lab = $('downloadLabel');
    var pct = $('downloadPercent');
    if (wrap) wrap.hidden = false;
    var p = Math.max(0, Math.min(100, percent));
    if (bar) bar.style.width = p + '%';
    if (role) role.setAttribute('aria-valuenow', String(Math.round(p)));
    if (lab && typeof label === 'string') lab.textContent = label;
    if (pct) pct.textContent = currentLang === 'en' ? (String(Math.round(p)) + '%') : (toFaDigits(Math.round(p)) + '٪');
  }

  function hideProgress() {
    var wrap = $('downloadBarWrap');
    if (wrap) wrap.hidden = true;
  }

  function statusTextFor(st) {
    if (!st) return '';
    var isEn = currentLang === 'en';
    if (st.status === 'resolving') return isEn ? 'Connecting to download mirror…' : 'در حال اتصال به سرور دانلود…';
    if (st.status === 'downloading') {
      var pct = st.percent || 0;
      return isEn
        ? ('Downloading jozmoz engine… ' + pct + '%')
        : ('در حال دانلود موتور مرورگر jozmoz… ' + toFaDigits(pct) + '٪');
    }
    if (st.status === 'extracting') return isEn ? 'Extracting and setting up files…' : 'در حال استخراج و آماده‌سازی فایل‌ها…';
    return '';
  }

  function handleDownloadChromium() {
    var a = api();
    if (!a || state.downloading) return;
    state.downloading = true;
    renderChromiumStatus();
    var isEn = currentLang === 'en';
    setProgress(0, isEn ? 'Starting download…' : 'شروع دانلود…');
    toast(isEn ? 'jozmoz browser engine download started.' : 'دانلود موتور مرورگر jozmoz آغاز شد.', 'info');

    var unsub = null;
    try {
      unsub = a.onChromiumProgress(function (st) {
        var pct = st && typeof st.percent === 'number' ? st.percent : 0;
        setProgress(pct, statusTextFor(st));
        if (st && st.status === 'extracting') setProgress(100, statusTextFor(st));
      });
    } catch (_) { unsub = null; }

    a.downloadChromium()
      .then(function (res) {
        state.downloading = false;
        if (typeof unsub === 'function') { try { unsub(); } catch (_) {} }
        if (res && res.ok) {
          setProgress(100, isEn ? 'Download complete.' : 'دانلود کامل شد.');
          toast(isEn ? 'jozmoz engine installed successfully.' : 'موتور مرورگر jozmoz با موفقیت نصب شد.', 'success');
          setTimeout(hideProgress, 2500);
        } else {
          hideProgress();
          toast((isEn ? 'Download failed: ' : 'دانلود ناموفق بود: ') + errMsg(res && res.error), 'error');
        }
        return refreshChromiumStatus();
      })
      .catch(function (err) {
        state.downloading = false;
        if (typeof unsub === 'function') { try { unsub(); } catch (_) {} }
        hideProgress();
        toast((isEn ? 'Download error: ' : 'خطا در دانلود موتور: ') + errMsg(err), 'error');
        renderChromiumStatus();
      });
  }

  /* ---------- Profile Actions ---------- */

  function findProfile(id) {
    for (var i = 0; i < state.profiles.length; i++) {
      if (state.profiles[i].id === id) return state.profiles[i];
    }
    return null;
  }

  function handleLaunch(id) {
    var a = api();
    if (!a || state.launching[id]) return;
    state.launching[id] = true;
    renderProfiles();
    a.launchProfile(id)
      .then(function (res) {
        delete state.launching[id];
        if (res && res.ok) {
          toast(currentLang === 'en' ? 'Browser launched in isolated environment.' : 'مرورگر با موفقیت در محیط ایزوله اجرا شد.', 'success');
          return loadProfiles();
        }
        if (res && res.error) {
          toast(friendlyErrorMessage(res.error), 'error');
          if (res.error === 'NO_BROWSER') refreshChromiumStatus();
          else if (res.error === 'ALREADY_RUNNING') refreshActiveWindows();
          renderProfiles();
          return;
        }
        renderProfiles();
        toast(friendlyErrorMessage(res, currentLang === 'en' ? 'Could not launch profile.' : 'اجرای پروفایل ناموفق بود.'), 'error');
      })
      .catch(function (err) {
        delete state.launching[id];
        renderProfiles();
        toast((currentLang === 'en' ? 'Launch error: ' : 'خطا در اجرا: ') + errMsg(err), 'error');
      });
  }

  function handleStop(id) {
    var a = api();
    if (!a || state.stopping[id]) return;
    state.stopping[id] = true;
    renderProfiles();
    a.stopProfile(id)
      .then(function () {
        delete state.stopping[id];
        toast(currentLang === 'en' ? 'Browser stopped.' : 'مرورگر متوقف شد.', 'info');
        return refreshActiveWindows().then(function () {
          renderSidebarFilters();
          renderProfiles();
          refreshStorageForProfiles();
        });
      })
      .catch(function (err) {
        delete state.stopping[id];
        renderProfiles();
        toast((currentLang === 'en' ? 'Error stopping browser: ' : 'خطا در توقف مرورگر: ') + errMsg(err), 'error');
      });
  }

  function handleTogglePin(id) {
    if (state._busyPin && state._busyPin[id]) return;
    var a = api();
    var p = findProfile(id);
    if (!a || !p) return;
    if (!state._busyPin) state._busyPin = {};
    state._busyPin[id] = true;
    a.updateProfile(id, { pinned: !p.pinned }).then(function (updated) {
      delete state._busyPin[id];
      if (updated) {
        return loadProfiles();
      }
    }).catch(function (err) {
      delete state._busyPin[id];
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleSafeCleanCache(id) {
    if (state._cleaningCache && state._cleaningCache[id]) return;
    var a = api();
    if (!a || typeof a.clearProfileCache !== 'function') return;
    if (!state._cleaningCache) state._cleaningCache = {};
    state._cleaningCache[id] = true;
    var modalCleanBtn = $('btnModalCleanCache');
    if (modalCleanBtn && state.editingId === id) modalCleanBtn.disabled = true;
    a.clearProfileCache(id).then(function (res) {
      delete state._cleaningCache[id];
      if (modalCleanBtn) modalCleanBtn.disabled = false;
      if (res && res.ok) {
        var freed = formatBytes(res.clearedBytes || 0);
        toast(currentLang === 'en'
          ? ('Cache cleaned safely (' + freed + ' freed). Logins & cookies preserved.')
          : ('کش با موفقیت پاک‌سازی شد (' + freed + ' آزاد شد). لاگین‌ها و کوکی‌ها حفظ شدند.'), 'success');
        if (state.editingId === id) refreshModalStorageBar(findProfile(id));
        refreshStorageForProfiles();
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Cache clean failed.' : 'پاک‌سازی کش ناموفق بود.'), 'error');
      }
    }).catch(function (err) {
      delete state._cleaningCache[id];
      if (modalCleanBtn) modalCleanBtn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleRandomize(id) {
    if (state._busyRandomize && state._busyRandomize[id]) return;
    var a = api();
    if (!a) return;
    if (!state._busyRandomize) state._busyRandomize = {};
    state._busyRandomize[id] = true;
    a.randomizeFingerprint(id)
      .then(function (updated) {
        delete state._busyRandomize[id];
        if (updated) {
          toast(currentLang === 'en' ? 'New random digital identity applied.' : 'هویت دیجیتال تصادفی جدید با موفقیت اعمال شد.', 'success');
          return loadProfiles();
        }
        toast(currentLang === 'en' ? 'Randomization failed.' : 'تغییر هویت ناموفق بود.', 'error');
      })
      .catch(function (err) {
        delete state._busyRandomize[id];
        toast(friendlyErrorMessage(err), 'error');
      });
  }

  function handleWipe(id) {
    var p = findProfile(id);
    var name = p ? p.name : '';
    openConfirm({
      title: t('wipeTitle'),
      message: t('wipeMsg', { name: name }),
      confirmText: t('wipeBtn'),
      danger: true
    }).then(function (r) {
      if (!r.confirmed) return;
      var a = api();
      if (!a) return;
      a.wipeProfile(id)
        .then(function () {
          delete state.storageMap[id];
          toast(currentLang === 'en' ? 'Profile data wiped successfully.' : 'تمامی فایل‌ها و نشست‌های مرورگر با موفقیت پاک‌سازی شدند.', 'success');
          if (state.editingId === id) refreshModalStorageBar(findProfile(id));
          return refreshActiveWindows().then(function () {
            renderSidebarFilters();
            renderProfiles();
            refreshStorageForProfiles();
          });
        })
        .catch(function (err) {
          toast((currentLang === 'en' ? 'Error wiping data: ' : 'خطا در پاک‌سازی: ') + errMsg(err), 'error');
        });
    });
  }

  function handleWipeAll() {
    openConfirm({
      title: t('wipeAllTitle'),
      message: t('wipeAllMsg'),
      confirmText: t('wipeAllBtn'),
      danger: true
    }).then(function (r) {
      if (!r.confirmed) return;
      var a = api();
      if (!a) return;
      a.wipeAllSessions()
        .then(function () {
          state.storageMap = {};
          toast(currentLang === 'en' ? 'All sessions and data wiped successfully.' : 'تمامی نشست‌ها متوقف و کلیه داده‌های موقت منهدم گردیدند.', 'success');
          return refreshActiveWindows().then(function () {
            renderSidebarFilters();
            renderProfiles();
          });
        })
        .catch(function (err) {
          toast((currentLang === 'en' ? 'Error wiping all: ' : 'خطا در پاک‌سازی کلی: ') + errMsg(err), 'error');
        });
    });
  }

  function handleDelete(id) {
    var p = findProfile(id);
    var name = p ? p.name : '';
    openConfirm({
      title: t('deleteTitle'),
      message: t('deleteMsg', { name: name }),
      confirmText: t('deleteBtn'),
      danger: true
    }).then(function (r) {
      if (!r.confirmed) return;
      var a = api();
      if (!a) return;
      a.deleteProfile(id)
        .then(function () {
          toast(currentLang === 'en' ? 'Profile deleted successfully.' : 'مرورگر حذف شد.', 'success');
          return loadProfiles();
        })
        .catch(function (err) {
          toast((currentLang === 'en' ? 'Error deleting profile: ' : 'خطا در حذف: ') + errMsg(err), 'error');
        });
    });
  }

  function handleClone(id) {
    if (state._busyClone && state._busyClone[id]) return;
    var a = api();
    if (!a || !a.cloneProfile) return;
    if (!state._busyClone) state._busyClone = {};
    state._busyClone[id] = true;
    a.cloneProfile(id)
      .then(function (cloned) {
        delete state._busyClone[id];
        if (cloned) {
          toast(currentLang === 'en' ? 'Profile cloned with a new identity.' : 'مرورگر با هویت و اثرانگشت تصادفی جدید با موفقیت تکثیر شد.', 'success');
          return loadProfiles();
        }
        toast(currentLang === 'en' ? 'Clone failed (profile missing or limit reached).' : 'تکثیر ناموفق بود (مرورگر یافت نشد یا به سقف تعداد رسیده‌اید).', 'error');
      })
      .catch(function (err) {
        delete state._busyClone[id];
        toast(friendlyErrorMessage(err), 'error');
      });
  }

  /* ---------- Bulk Selection Actions ---------- */

  function setBulkBusy(busy) {
    state._bulkBusy = !!busy;
    ['btnBulkLaunch', 'btnBulkStop', 'btnBulkAssignProxy', 'btnBulkSetStatus', 'btnBulkSetGroup', 'btnBulkDelete', 'btnRoundRobinAssignProxies'].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = !!busy;
    });
  }

  function handleBulkLaunch() {
    if (state._bulkBusy) return;
    var a = api();
    if (!a || typeof a.bulkLaunchProfiles !== 'function' || !state.selectedIds.length) return;
    setBulkBusy(true);
    a.bulkLaunchProfiles(state.selectedIds.slice()).then(function (res) {
      setBulkBusy(false);
      if (res && res.ok) {
        var okCount = Array.isArray(res.launched) ? res.launched.length : 0;
        var failCount = Array.isArray(res.failed) ? res.failed.length : 0;
        toast(currentLang === 'en'
          ? ('Launched ' + okCount + ' profile(s)' + (failCount ? (', ' + failCount + ' failed.') : '.'))
          : (toDigits(okCount) + ' پروفایل اجرا شد' + (failCount ? (' (' + toDigits(failCount) + ' ناموفق).') : '.')), okCount > 0 ? 'success' : 'error');
        return loadProfiles();
      }
      toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Bulk launch failed.' : 'اجرای گروهی ناموفق بود.'), 'error');
    }).catch(function (err) { setBulkBusy(false); toast(friendlyErrorMessage(err), 'error'); });
  }

  function handleBulkStop() {
    if (state._bulkBusy) return;
    var a = api();
    if (!a || typeof a.bulkStopProfiles !== 'function' || !state.selectedIds.length) return;
    setBulkBusy(true);
    a.bulkStopProfiles(state.selectedIds.slice()).then(function (res) {
      setBulkBusy(false);
      toast(currentLang === 'en'
        ? ('Stopped ' + ((res && res.stopped) || 0) + ' browser(s).')
        : (toDigits((res && res.stopped) || 0) + ' مرورگر متوقف شد.'), 'info');
      return loadProfiles();
    }).catch(function (err) { setBulkBusy(false); toast(friendlyErrorMessage(err), 'error'); });
  }

  function handleBulkAssignProxy(overrideVal) {
    if (state._bulkBusy) return;
    var a = api();
    if (!a || typeof a.assignProxiesBulk !== 'function' || !state.selectedIds.length) return;
    var val = overrideVal !== undefined ? overrideVal : (($('bulkProxySelect') || {}).value || '');
    if (!val) {
      toast(currentLang === 'en' ? 'Select a proxy option first.' : 'ابتدا یک گزینه پروکسی انتخاب کنید.', 'info');
      return;
    }

    var mode = 'single';
    var ref = val;
    if (val === '__clear__') {
      mode = 'clear';
      ref = null;
    } else if (val === '__round_robin__') {
      mode = 'round-robin';
      var alive = state.proxies.filter(function (p) { return p.status === 'alive'; }).map(function (p) { return p.id; });
      ref = alive.length > 0 ? alive : state.proxies.map(function (p) { return p.id; });
      if (!ref.length) {
        toast(currentLang === 'en' ? 'No saved proxies available.' : 'هیچ پروکسی ذخیره‌شده‌ای موجود نیست.', 'error');
        return;
      }
    }

    setBulkBusy(true);
    a.assignProxiesBulk(state.selectedIds.slice(), ref, mode).then(function (res) {
      setBulkBusy(false);
      if (res && res.ok) {
        toast(currentLang === 'en'
          ? ('Updated proxy for ' + res.updated + ' profile(s).')
          : ('پروکسی برای ' + toDigits(res.updated) + ' پروفایل اعمال شد.'), 'success');
        return loadProfiles();
      }
      toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Failed to assign proxy.' : 'تخصیص پروکسی ناموفق بود.'), 'error');
    }).catch(function (err) { setBulkBusy(false); toast(friendlyErrorMessage(err), 'error'); });
  }

  function handleBulkSetStatus() {
    if (state._bulkBusy) return;
    var a = api();
    if (!a || typeof a.bulkUpdateProfiles !== 'function' || !state.selectedIds.length) return;
    var statusVal = ($('bulkStatusSelect') || {}).value || '';
    if (!statusVal) {
      toast(currentLang === 'en' ? 'Select a status first.' : 'ابتدا وضعیت را انتخاب کنید.', 'info');
      return;
    }
    setBulkBusy(true);
    a.bulkUpdateProfiles(state.selectedIds.slice(), { status: statusVal }).then(function (res) {
      setBulkBusy(false);
      if (res && res.ok) {
        toast(currentLang === 'en' ? ('Updated ' + res.updated + ' profile(s).') : (toDigits(res.updated) + ' پروفایل بروزرسانی شد.'), 'success');
        return loadProfiles();
      }
      toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Update failed.' : 'بروزرسانی ناموفق بود.'), 'error');
    }).catch(function (err) { setBulkBusy(false); toast(friendlyErrorMessage(err), 'error'); });
  }

  function handleBulkSetGroup() {
    if (state._bulkBusy) return;
    var a = api();
    if (!a || typeof a.bulkUpdateProfiles !== 'function' || !state.selectedIds.length) return;
    var grpVal = ($('bulkGroupInput') || {}).value ? $('bulkGroupInput').value.trim() : '';
    setBulkBusy(true);
    a.bulkUpdateProfiles(state.selectedIds.slice(), { group: grpVal }).then(function (res) {
      setBulkBusy(false);
      if (res && res.ok) {
        toast(currentLang === 'en' ? ('Group updated for ' + res.updated + ' profile(s).') : ('گروه برای ' + toDigits(res.updated) + ' پروفایل ثبت شد.'), 'success');
        return loadProfiles();
      }
      toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Group update failed.' : 'تغییر گروه ناموفق بود.'), 'error');
    }).catch(function (err) { setBulkBusy(false); toast(friendlyErrorMessage(err), 'error'); });
  }

  function handleBulkDelete() {
    if (state._bulkBusy) return;
    var a = api();
    if (!a || typeof a.bulkDeleteProfiles !== 'function' || !state.selectedIds.length) return;
    var count = state.selectedIds.length;
    openConfirm({
      title: t('bulkDeleteTitle'),
      message: t('bulkDeleteMsg', { count: toDigits(count) }),
      confirmText: t('deleteBtn'),
      danger: true
    }).then(function (r) {
      if (!r.confirmed) return;
      setBulkBusy(true);
      a.bulkDeleteProfiles(state.selectedIds.slice()).then(function (res) {
        setBulkBusy(false);
        if (res && res.ok) {
          state.selectedIds = [];
          toast(currentLang === 'en' ? ('Deleted ' + res.deleted + ' profile(s).') : (toDigits(res.deleted) + ' پروفایل حذف شد.'), 'success');
          return loadProfiles();
        }
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Bulk delete failed.' : 'حذف گروهی ناموفق بود.'), 'error');
      }).catch(function (err) { setBulkBusy(false); toast(friendlyErrorMessage(err), 'error'); });
    });
  }

  /* ---------- Cookie Import / Export Modal ---------- */

  function switchCookieTab(tabId) {
    document.querySelectorAll('.cookie-tab-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-cookie-tab') === tabId;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.cookie-pane').forEach(function (pane) {
      var on = pane.id === tabId;
      pane.classList.toggle('active', on);
      pane.hidden = !on;
    });
  }

  function openCookieModal(profileId) {
    var p = findProfile(profileId);
    if (!p) {
      toast(currentLang === 'en' ? 'Please save the profile first.' : 'ابتدا پروفایل را ذخیره کنید.', 'info');
      return;
    }
    state.cookieProfileId = profileId;
    if ($('cookieModalProfileName')) $('cookieModalProfileName').textContent = p.name || '';
    if ($('cookieImportText')) $('cookieImportText').value = '';
    if ($('cookieExportText')) $('cookieExportText').value = '';
    switchCookieTab('cookieImportPane');
    showOverlay($('cookieModal'));
  }

  function closeCookieModal() {
    hideOverlay($('cookieModal'));
    state.cookieProfileId = null;
  }

  function handleImportCookies() {
    if (state._importingCookies) return;
    var a = api();
    if (!a || typeof a.importProfileCookies !== 'function' || !state.cookieProfileId) return;
    var text = ($('cookieImportText') || {}).value ? $('cookieImportText').value.trim() : '';
    var format = ($('cookieImportFormat') || {}).value || 'auto';
    var btn = $('btnImportCookies');
    if (!text) {
      toast(currentLang === 'en' ? 'Paste cookies or load a file first.' : 'متن کوکی‌ها را وارد یا فایل انتخاب کنید.', 'error');
      return;
    }
    state._importingCookies = true;
    if (btn) btn.disabled = true;
    a.importProfileCookies(state.cookieProfileId, text, format).then(function (res) {
      state._importingCookies = false;
      if (btn) btn.disabled = false;
      if (res && res.ok) {
        toast(currentLang === 'en'
          ? ('Imported ' + res.count + ' cookies (' + res.format + ').')
          : (toDigits(res.count) + ' کوکی (' + res.format + ') با موفقیت وارد شد.'), 'success');
        if ($('cookieImportText')) $('cookieImportText').value = '';
        refreshStorageForProfiles();
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Failed to import cookies.' : 'ورود کوکی‌ها ناموفق بود.'), 'error');
      }
    }).catch(function (err) {
      state._importingCookies = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleFetchExportCookies() {
    if (state._exportingCookies) return;
    var a = api();
    if (!a || typeof a.exportProfileCookies !== 'function' || !state.cookieProfileId) return;
    var format = ($('cookieExportFormat') || {}).value || 'json';
    var btn = $('btnFetchExportCookies');
    state._exportingCookies = true;
    if (btn) btn.disabled = true;
    a.exportProfileCookies(state.cookieProfileId, format).then(function (res) {
      state._exportingCookies = false;
      if (btn) btn.disabled = false;
      if (res && res.ok) {
        if ($('cookieExportText')) $('cookieExportText').value = res.content || '';
        toast(currentLang === 'en'
          ? ('Exported ' + res.count + ' cookies (' + res.source + ').')
          : (toDigits(res.count) + ' کوکی استخراج شد.'), 'success');
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'No cookies found or export failed.' : 'کوکی‌ای یافت نشد یا خطا رخ داد.'), 'error');
      }
    }).catch(function (err) {
      state._exportingCookies = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  /* ---------- Security Center Modal ---------- */

  function apiPaneVisible() {
    return !state.vault.locked && !state.vault.pending && $('securityCenterModal')?.hidden === false &&
      $('secTabApi')?.hidden === false;
  }

  function clearApiToken() {
    state.apiStatus.token = '';
    var field = $('apiTokenInput');
    if (field) {
      field.type = 'password';
      field.value = '';
    }
  }

  function switchSecurityTab(tabId) {
    clearApiToken();
    document.querySelectorAll('.sec-tab-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-sec-tab') === tabId;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.sec-pane').forEach(function (pane) {
      var on = pane.id === tabId;
      pane.classList.toggle('active', on);
      pane.hidden = !on;
    });
    if (tabId === 'secTabAudit') loadAuditLogs();
    else if (tabId === 'secTabApi') refreshApiStatus();
    else if (tabId === 'secTabLock') refreshVaultStatus();
  }

  function openSecurityCenterModal(initialTab) {
    showOverlay($('securityCenterModal'));
    switchSecurityTab(initialTab || 'secTabLock');
  }

  function closeSecurityCenterModal() {
    hideOverlay($('securityCenterModal'));
    clearApiToken();
    ['secCurrentPass', 'secNewPass', 'secConfirmPass', 'secDisablePassInput',
      'bundleExportPass', 'bundleExportPassConfirm', 'bundleImportPass'].forEach(function (id) {
      var field = $(id);
      if (field) field.value = '';
    });
  }

  function handleExportBundle() {
    if (state._exportingBundle) return;
    var a = api();
    if (!a || typeof a.exportVaultBundle !== 'function') return;
    var pass = ($('bundleExportPass') || {}).value || '';
    var confirm = ($('bundleExportPassConfirm') || {}).value || '';
    var scope = ($('bundleExportScope') || {}).value || 'all';
    var includeProxies = $('bundleIncludeProxies') ? $('bundleIncludeProxies').checked : true;
    var btn = $('btnExportBundle');

    if (pass.length < 6) {
      toast(currentLang === 'en' ? 'Passphrase must be at least 6 characters.' : 'عبارت عبور باید حداقل ۶ کاراکتر باشد.', 'error');
      return;
    }
    if (pass !== confirm) {
      toast(currentLang === 'en' ? 'Passphrases do not match.' : 'عبارت عبور و تکرار آن یکسان نیستند.', 'error');
      return;
    }

    var opts = { includeProxies: includeProxies, saveViaDialog: true };
    if (scope === 'selected') {
      if (!state.selectedIds.length) {
        toast(currentLang === 'en' ? 'No profiles selected.' : 'هیچ پروفایلی انتخاب نشده است.', 'error');
        return;
      }
      opts.profileIds = state.selectedIds.slice();
    }

    state._exportingBundle = true;
    if (btn) btn.disabled = true;
    a.exportVaultBundle(pass, opts).then(function (res) {
      state._exportingBundle = false;
      if (btn) btn.disabled = false;
      if (!res || res.canceled) return;
      if (res.ok) {
        if ($('bundleExportPass')) $('bundleExportPass').value = '';
        if ($('bundleExportPassConfirm')) $('bundleExportPassConfirm').value = '';
        toast(currentLang === 'en'
          ? ('Exported ' + res.profileCount + ' profile(s) & ' + res.proxyCount + ' proxies.')
          : (toDigits(res.profileCount) + ' پروفایل و ' + toDigits(res.proxyCount) + ' پروکسی ذخیره شد.'), 'success');
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Export failed.' : 'خروجی گرفتن ناموفق بود.'), 'error');
      }
    }).catch(function (err) {
      state._exportingBundle = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleImportBundle() {
    if (state._importingBundle) return;
    var a = api();
    if (!a || typeof a.importVaultBundle !== 'function') return;
    var pass = ($('bundleImportPass') || {}).value || '';
    var merge = $('bundleMergeCheck') ? $('bundleMergeCheck').checked : true;
    var msgEl = $('bundleStatusMsg');
    var btn = $('btnImportBundle');
    if (!pass) {
      toast(currentLang === 'en' ? 'Enter decryption passphrase.' : 'عبارت عبور رمزگشایی را وارد کنید.', 'error');
      return;
    }

    var input = state._bundleBase64
      ? { bundleBase64: state._bundleBase64, merge: merge }
      : { openViaDialog: true, merge: merge };

    state._importingBundle = true;
    if (btn) btn.disabled = true;
    a.importVaultBundle(pass, input).then(function (res) {
      state._importingBundle = false;
      if (btn) btn.disabled = false;
      if (!res || res.canceled) return;
      if (res.ok) {
        state._bundleBase64 = null;
        if ($('bundleImportPass')) $('bundleImportPass').value = '';
        if ($('bundleFileInput')) $('bundleFileInput').value = '';
        if ($('bundleSelectedFileLabel')) $('bundleSelectedFileLabel').textContent = t('btnChooseBundleFile');
        var msg = currentLang === 'en'
          ? ('Imported ' + res.importedProfiles + ' profile(s) and ' + res.importedProxies + ' proxie(s).')
          : (toDigits(res.importedProfiles) + ' پروفایل و ' + toDigits(res.importedProxies) + ' پروکسی بازیابی شد.');
        if (msgEl) { msgEl.hidden = false; msgEl.textContent = msg; }
        toast(msg, 'success');
        loadProfiles();
        loadProxiesList();
      } else {
        var failure = friendlyErrorMessage(res.error, currentLang === 'en' ? 'Import failed (wrong password or corrupt file).' : 'ورود ناموفق بود (رمز اشتباه یا فایل خراب).');
        if (msgEl) { msgEl.hidden = false; msgEl.textContent = failure; }
        if (res.error === 'IMPORT_PARTIAL') loadProfiles();
        toast(failure, 'error');
      }
    }).catch(function (err) {
      state._importingBundle = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function renderAuditLogsTable() {
    var tbody = $('auditLogTableBody');
    var emptyEl = $('auditLogEmpty');
    if (!tbody) return;
    clearEl(tbody);

    var q = (state.auditFilterQuery || '').trim().toLowerCase();
    var filtered = state.auditLogs.filter(function (row) {
      if (!q) return true;
      return String(row.action || '').toLowerCase().includes(q) ||
        String(row.targetName || '').toLowerCase().includes(q) ||
        String(row.details || '').toLowerCase().includes(q);
    });

    if (!filtered.length) {
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    filtered.forEach(function (item) {
      var tr = document.createElement('tr');
      var tdTime = document.createElement('td');
      tdTime.textContent = formatFaDate(item.ts);
      tr.appendChild(tdTime);

      var tdEvent = document.createElement('td');
      var badgeCls = item.level === 'security' ? 'ping-dead' : (item.level === 'warn' ? 'ping-med' : 'proto-http');
      tdEvent.appendChild(el('span', 'proto-badge ' + badgeCls, item.action || 'event'));
      tr.appendChild(tdEvent);

      var tdTarget = document.createElement('td');
      tdTarget.textContent = item.targetName || item.targetId || '—';
      tr.appendChild(tdTarget);

      var tdDetails = document.createElement('td');
      tdDetails.textContent = item.details || '—';
      tr.appendChild(tdDetails);

      tbody.appendChild(tr);
    });
  }

  function loadAuditLogs() {
    var a = api();
    if (!a || typeof a.listAuditLogs !== 'function') return;
    a.listAuditLogs({ limit: 300 }).then(function (list) {
      state.auditLogs = Array.isArray(list) ? list : [];
      renderAuditLogsTable();
    }).catch(function () {
      state.auditLogs = [];
      renderAuditLogsTable();
    });
  }

  function handleClearAuditLogs() {
    if (state._clearingAudit) return;
    var a = api();
    if (!a || typeof a.clearAuditLogs !== 'function') return;
    var btn = $('btnClearAuditLog');
    state._clearingAudit = true;
    if (btn) btn.disabled = true;
    a.clearAuditLogs().then(function () {
      state._clearingAudit = false;
      if (btn) btn.disabled = false;
      state.auditLogs = [];
      renderAuditLogsTable();
      toast(currentLang === 'en' ? 'Audit log cleared.' : 'گزارش فعالیت‌ها پاک شد.', 'info');
    }).catch(function (err) {
      state._clearingAudit = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function renderApiStatusUI() {
    var st = state.apiStatus || {};
    if (!apiPaneVisible()) clearApiToken();
    var pill = $('apiStatusPill');
    if (pill) {
      pill.classList.toggle('pill-on', !!(st.enabled && st.running));
      pill.textContent = (st.enabled && st.running)
        ? t('apiEnabledShort', { port: st.port || 39145 })
        : (t('apiDisabledShort'));
    }
    if ($('apiEnabledCheck')) $('apiEnabledCheck').checked = !!st.enabled;
    if ($('apiPortInput')) $('apiPortInput').value = String(st.port || 39145);
    if ($('apiTokenInput')) $('apiTokenInput').value = st.token || '';
    var pre = $('apiQuickRefPre');
    if (pre) {
      var port = st.port || 39145;
      pre.textContent =
        'GET  http://127.0.0.1:' + port + '/api/v1/profiles\n' +
        'POST http://127.0.0.1:' + port + '/api/v1/profiles/:id/launch\n' +
        'POST http://127.0.0.1:' + port + '/api/v1/profiles/:id/stop\n' +
        'Header: Authorization: Bearer <token>';
    }
  }

  function refreshApiStatus() {
    var a = api();
    if (!a || typeof a.getApiStatus !== 'function') return Promise.resolve();
    var includeToken = apiPaneVisible();
    return a.getApiStatus(includeToken).then(function (res) {
      if (includeToken !== apiPaneVisible()) return;
      if (res) state.apiStatus = res;
      renderApiStatusUI();
    }).catch(function (err) {
      clearApiToken();
      if (apiPaneVisible()) toast(errMsg(err), 'error');
    });
  }

  function handleSaveApiSettings() {
    if (state._savingApi) return;
    var a = api();
    if (!a || typeof a.configureApi !== 'function') return;
    var enabled = $('apiEnabledCheck') ? $('apiEnabledCheck').checked : false;
    var port = parseInt(($('apiPortInput') || {}).value || '39145', 10);
    var btn = $('btnSaveApiSettings');
    if (isNaN(port) || port < 1024 || port > 65535) {
      toast(currentLang === 'en' ? 'Port must be between 1024 and 65535.' : 'پورت باید بین ۱۰۲۴ تا ۶۵۵۳۵ باشد.', 'error');
      return;
    }
    state._savingApi = true;
    if (btn) btn.disabled = true;
    a.configureApi({ enabled: enabled, port: port }).then(function (res) {
      state._savingApi = false;
      if (btn) btn.disabled = false;
      if (res && res.ok !== false) {
        state.apiStatus = res;
        renderApiStatusUI();
        toast(currentLang === 'en' ? 'Automation API settings saved.' : 'تنظیمات API محلی ذخیره شد.', 'success');
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Failed to configure API.' : 'خطا در ذخیره تنظیمات API.'), 'error');
      }
    }).catch(function (err) {
      state._savingApi = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  function handleRotateApiToken() {
    if (state._rotatingToken) return;
    var a = api();
    if (!a || typeof a.rotateApiToken !== 'function') return;
    var btn = $('btnRotateApiToken');
    state._rotatingToken = true;
    if (btn) btn.disabled = true;
    a.rotateApiToken().then(function (res) {
      state._rotatingToken = false;
      if (btn) btn.disabled = false;
      if (res && res.ok) {
        state.apiStatus.token = res.token;
        renderApiStatusUI();
        toast(currentLang === 'en' ? 'Bearer token rotated.' : 'توکن احراز هویت چرخش یافت.', 'success');
      } else {
        toast(friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'Failed to rotate token.' : 'چرخش توکن ناموفق بود.'), 'error');
      }
    }).catch(function (err) {
      state._rotatingToken = false;
      if (btn) btn.disabled = false;
      toast(friendlyErrorMessage(err), 'error');
    });
  }

  /* ---------- Proxy Testing & Proxy Manager Pro ---------- */

  function handleTestProxy() {
    if (state._testingProfileProxy) return;
    var a = api();
    if (!a || !a.testProxy) return;
    var host = $('proxyHost').value.trim();
    var port = parseInt($('proxyPort').value.trim(), 10);
    var badge = $('proxyTestResult');
    var btn = $('btnTestProxy');

    if (!host || isNaN(port)) {
      toast(currentLang === 'en' ? 'Please enter proxy host and port first.' : 'ابتدا آدرس سرور (هاست) و پورت پروکسی را وارد کنید.', 'error');
      return;
    }

    var proxyObj = {
      type: $('proxyType').value,
      host: host,
      port: port,
      username: $('proxyUser').value.trim(),
      password: $('proxyPass').value.trim()
    };

    state._testingProfileProxy = true;
    if (btn) { btn.disabled = true; btn.textContent = currentLang === 'en' ? '⏳ Testing ping…' : '⏳ در حال تست پینگ…'; }
    if (badge) {
      badge.hidden = false;
      badge.className = 'proxy-test-badge checking';
      badge.textContent = currentLang === 'en' ? 'Testing ping…' : 'در حال تست پینگ…';
    }

    a.testProxy(proxyObj)
      .then(function (res) {
        state._testingProfileProxy = false;
        if (btn) { btn.disabled = false; btn.textContent = t('btnTestProxy'); }
        if (!badge) return;
        if (res && res.ok) {
          badge.className = 'proxy-test-badge success';
          var latStr = currentLang === 'en' ? String(res.latencyMs || 0) : toFaDigits(res.latencyMs || 0);
          var txt = (res.flag ? res.flag + ' ' : '') + (currentLang === 'en' ? '✓ Connected (' : '✓ متصل (') + latStr + 'ms)';
          if (res.country) txt += ' • ' + res.country;
          if (res.isp) txt += ' • ' + res.isp;
          badge.textContent = txt;
          if (res.timezone) state._lastTestedProxyTz = res.timezone;
          state._detectedLinuxExit = true;
          updateHarmonyStatus();
          toast(currentLang === 'en' ? ('Proxy is active (' + (res.latencyMs || 0) + 'ms).') : ('پروکسی فعال است (' + (res.latencyMs || 0) + 'ms).'), 'success');
        } else {
          var errText = friendlyErrorMessage(res && res.error, currentLang === 'en' ? 'No response' : 'عدم پاسخ');
          badge.className = 'proxy-test-badge error';
          badge.textContent = (currentLang === 'en' ? '✕ Failed (' : '✕ ناموفق (') + errText + ')';
          toast((currentLang === 'en' ? 'Proxy connection failed: ' : 'اتصال به پروکسی ناموفق بود: ') + errText, 'error');
        }
      })
      .catch(function (err) {
        state._testingProfileProxy = false;
        if (btn) { btn.disabled = false; btn.textContent = t('btnTestProxy'); }
        if (badge) {
          badge.className = 'proxy-test-badge error';
          badge.textContent = currentLang === 'en' ? '✕ Network error' : '✕ خطای شبکه';
        }
        toast((currentLang === 'en' ? 'Proxy check error: ' : 'خطا در بررسی پروکسی: ') + friendlyErrorMessage(err), 'error');
      });
  }

  function handleOpenDataFolder() {
    var a = api();
    if (!a) return;
    try {
      a.openDataFolder();
    } catch (err) {
      toast((currentLang === 'en' ? 'Error opening folder: ' : 'خطا در باز کردن پوشه: ') + errMsg(err), 'error');
    }
  }

  function loadProxiesList() {
    var a = api();
    if (!a || typeof a.listProxies !== 'function') return Promise.resolve([]);
    if (state.vault && state.vault.configured && state.vault.locked) return Promise.resolve([]);
    return a.listProxies().then(function (list) {
      state.proxies = Array.isArray(list) ? list : [];
      updateProxyCounters();
      populateProfileProxyPicker();
      populateBulkProxySelect();
      renderProxyTable();
      return state.proxies;
    }).catch(function () {
      state.proxies = [];
      return [];
    });
  }

  function saveProxiesList() {
    var a = api();
    if (!a || typeof a.saveProxies !== 'function') return Promise.resolve(false);
    return a.saveProxies(state.proxies).then(function (ok) {
      if (ok === false) {
        toast(currentLang === 'en' ? 'Failed to save proxy list.' : 'ذخیره فهرست پروکسی‌ها ناموفق بود.', 'error');
      }
      updateProxyCounters();
      populateProfileProxyPicker();
      populateBulkProxySelect();
      return ok !== false;
    }).catch(function (err) {
      toast((currentLang === 'en' ? 'Error saving proxies: ' : 'خطا در ذخیره پروکسی‌ها: ') + errMsg(err), 'error');
      return false;
    });
  }

  function updateProxyCounters() {
    var total = state.proxies.length;
    var alive = state.proxies.filter(function (p) { return p.status === 'alive'; }).length;
    var countEl = $('proxyCountSummary');
    var aliveEl = $('proxyAliveSummary');
    if (countEl) countEl.textContent = currentLang === 'en' ? (total + ' Proxies') : (toFaDigits(total) + ' پروکسی');
    if (aliveEl) aliveEl.textContent = currentLang === 'en' ? (alive + ' Alive') : (toFaDigits(alive) + ' فعال');
  }

  function populateProfileProxyPicker(selectedId) {
    var picker = $('profileProxyPicker');
    if (!picker) return;
    var currentVal = selectedId !== undefined ? selectedId : (picker.value || '');
    clearEl(picker);

    var optDefault = document.createElement('option');
    optDefault.value = '';
    optDefault.textContent = t('optCustomProxy');
    picker.appendChild(optDefault);

    state.proxies.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      var flag = p.flag || '🌐';
      var pingText = p.latencyMs ? (toFaDigits(p.latencyMs) + 'ms') : (p.status === 'dead' ? (currentLang === 'en' ? 'dead' : 'قطع') : (currentLang === 'en' ? 'untested' : 'تست نشده'));
      var countryText = p.country ? (' • ' + p.country) : '';
      var nameText = p.name ? (p.name + ' — ') : '';
      opt.textContent = flag + ' ' + nameText + (p.type || 'http').toUpperCase() + ' - ' + p.host + ':' + p.port + ' (' + pingText + countryText + ')';
      picker.appendChild(opt);
    });

    picker.value = currentVal;
  }

  function testSingleProxyItem(proxy) {
    var a = api();
    if (!a || typeof a.testProxyItem !== 'function') return Promise.resolve({ ok: false, error: 'API unavailable' });
    proxy.status = 'testing';
    renderProxyRow(proxy);

    var testPromise = a.testProxyItem(proxy);
    var timeoutPromise = new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ ok: false, error: (currentLang === 'en' ? 'Test timed out.' : 'مهلت تست به پایان رسید.') });
      }, 25000);
    });

    return Promise.race([testPromise, timeoutPromise]).then(function (res) {
      if (res && res.ok) {
        proxy.status = 'alive';
        proxy.latencyMs = res.latencyMs;
        proxy.exitIp = res.ip;
        proxy.country = res.country || 'Unknown';
        proxy.countryCode = res.countryCode || '';
        proxy.flag = res.flag || '🌐';
        proxy.timezone = res.timezone || null;
        proxy.city = res.city || '';
        proxy.isp = res.isp || '';
        proxy.lastTested = Date.now();
      } else if (res && res.rateLimited) {
        proxy.status = 'untested';
        proxy.error = res.error || 'Rate limited';
      } else {
        proxy.status = 'dead';
        proxy.error = (res && res.error) || 'Failed to connect';
        proxy.latencyMs = null;
        proxy.lastTested = Date.now();
      }
      renderProxyRow(proxy);
      return res;
    }).catch(function (err) {
      proxy.status = 'dead';
      proxy.error = errMsg(err);
      proxy.latencyMs = null;
      proxy.lastTested = Date.now();
      renderProxyRow(proxy);
      return { ok: false, error: proxy.error };
    });
  }

  function testAllProxiesBatch() {
    if (state.isTestingProxies) return;
    if (!state.proxies.length) {
      toast(t('proxyEmptyTitle'), 'info');
      return;
    }

    state.isTestingProxies = true;
    var btnTest = $('btnTestAllProxies');
    if (btnTest) {
      btnTest.disabled = true;
      btnTest.textContent = '⏳ ' + (currentLang === 'en' ? 'Testing...' : 'در حال تست...');
    }

    var progressWrap = $('proxyTestProgressBarWrap');
    var progressBar = $('proxyTestProgressBar');
    var progressText = $('proxyTestProgressText');
    var progressCount = $('proxyTestProgressCount');
    if (progressWrap) progressWrap.hidden = false;

    var total = state.proxies.length;
    var completed = 0;
    var aliveCount = 0;
    var deadCount = 0;

    function updateProgress() {
      var pct = Math.round((completed / total) * 100);
      if (progressBar) progressBar.style.width = pct + '%';
      if (progressText) progressText.textContent = t('testingProgress', { current: toDigits(completed), total: toDigits(total) });
      if (progressCount) progressCount.textContent = toFaDigits(completed) + ' / ' + toFaDigits(total);
    }

    updateProgress();

    var queue = state.proxies.slice();
    var concurrency = Math.min(4, queue.length);
    var running = 0;

    return new Promise(function (resolve) {
      function next() {
        if (completed >= total) {
          state.isTestingProxies = false;
          if (progressWrap) setTimeout(function () { progressWrap.hidden = true; }, 1500);
          if (btnTest) {
            btnTest.disabled = false;
            btnTest.textContent = t('btnTestAllProxies');
          }
          saveProxiesList();
          renderProxyTable();
          toast(t('testCompleted', { alive: toFaDigits(aliveCount), dead: toFaDigits(deadCount) }), aliveCount > 0 ? 'success' : 'error');
          return resolve();
        }

        while (running < concurrency && queue.length > 0) {
          var proxy = queue.shift();
          running++;
          (function (p) {
            testSingleProxyItem(p).then(function (res) {
              if (res && res.ok) aliveCount++;
              else deadCount++;
              completed++;
              running--;
              updateProgress();
              updateProxyCounters();
              next();
            });
          })(proxy);
        }
      }
      next();
    });
  }

  function sortProxiesByPing() {
    if (!state.proxies.length) return;
    state.proxies.sort(function (a, b) {
      var aAlive = a.status === 'alive' && typeof a.latencyMs === 'number';
      var bAlive = b.status === 'alive' && typeof b.latencyMs === 'number';
      if (aAlive && bAlive) return a.latencyMs - b.latencyMs;
      if (aAlive && !bAlive) return -1;
      if (!aAlive && bAlive) return 1;
      if (a.status === 'untested' && b.status === 'dead') return -1;
      if (a.status === 'dead' && b.status === 'untested') return 1;
      return 0;
    });
    saveProxiesList();
    renderProxyTable();
    toast(currentLang === 'en' ? 'Sorted proxies by lowest ping!' : 'پروکسی‌ها بر اساس کمترین پینگ مرتب شدند!', 'success');
  }

  function removeDeadProxies() {
    if (state._cleaningDeadProxies) return;
    var a = api();
    var btn = $('btnClearDeadProxies');
    if (a && typeof a.cleanupDeadProxies === 'function') {
      state._cleaningDeadProxies = true;
      if (btn) btn.disabled = true;
      a.cleanupDeadProxies().then(function (res) {
        state._cleaningDeadProxies = false;
        if (btn) btn.disabled = false;
        if (res && res.ok) {
          if (res.removed === 0) {
            toast(t('noDeadProxies'), 'info');
          } else {
            state.proxies = Array.isArray(res.proxies) ? res.proxies : state.proxies.filter(function (p) { return p.status !== 'dead'; });
            updateProxyCounters();
            populateProfileProxyPicker();
            populateBulkProxySelect();
            renderProxyTable();
            toast(t('deadProxiesRemoved', { count: toFaDigits(res.removed) }), 'success');
          }
        } else {
          toast(friendlyErrorMessage(res && res.error), 'error');
        }
      }).catch(function (err) {
        state._cleaningDeadProxies = false;
        if (btn) btn.disabled = false;
        toast(friendlyErrorMessage(err), 'error');
      });
      return;
    }
    var dead = state.proxies.filter(function (p) { return p.status === 'dead'; });
    if (!dead.length) { toast(t('noDeadProxies'), 'info'); return; }
    state.proxies = state.proxies.filter(function (p) { return p.status !== 'dead'; });
    saveProxiesList();
    renderProxyTable();
    toast(t('deadProxiesRemoved', { count: toFaDigits(dead.length) }), 'success');
  }

  function clearAllProxies() {
    if (!state.proxies.length) return;
    openConfirm({
      title: t('confirmClearProxiesTitle'),
      message: t('confirmClearProxiesMsg'),
      danger: true
    }).then(function (res) {
      if (res && res.confirmed) {
        state.proxies = [];
        saveProxiesList();
        renderProxyTable();
        toast(t('allProxiesCleared'), 'info');
      }
    });
  }

  function getFilteredProxies() {
    var q = (state.proxyFilterQuery || '').trim().toLowerCase();
    if (!q) return state.proxies;
    return state.proxies.filter(function (p) {
      return (
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.host && p.host.toLowerCase().includes(q)) ||
        String(p.port).includes(q) ||
        (p.country && p.country.toLowerCase().includes(q)) ||
        (p.countryCode && p.countryCode.toLowerCase().includes(q)) ||
        (p.isp && p.isp.toLowerCase().includes(q)) ||
        (p.type && p.type.toLowerCase().includes(q))
      );
    });
  }

  function buildPingBadgeEl(p) {
    var badgeClass = 'ping-untested';
    var text = currentLang === 'en' ? 'Untested' : 'تست نشده';
    if (p.status === 'testing') {
      badgeClass = 'ping-testing';
      text = '⚡ ' + (currentLang === 'en' ? 'Testing...' : 'در حال تست...');
    } else if (p.status === 'alive' && typeof p.latencyMs === 'number') {
      if (p.latencyMs < 300) badgeClass = 'ping-fast';
      else if (p.latencyMs < 700) badgeClass = 'ping-med';
      else badgeClass = 'ping-slow';
      text = toFaDigits(p.latencyMs) + ' ms';
    } else if (p.status === 'dead') {
      badgeClass = 'ping-dead';
      text = currentLang === 'en' ? 'Dead / Error' : 'قطع / خطا';
    }
    return el('span', 'ping-badge ' + badgeClass, text);
  }

  function buildCountryCellEl(p) {
    var wrap = el('div', 'country-cell');
    wrap.appendChild(el('span', 'country-flag', p.flag || '🌐'));
    var infoCol = el('div');
    infoCol.style.minWidth = '0';
    var countryName = p.country || (p.status === 'alive' ? 'Unknown' : '—');
    var cSpan = el('div', 'country-name', countryName);
    cSpan.title = countryName;
    infoCol.appendChild(cSpan);
    if (p.isp) {
      var ispSpan = el('div', 'isp-badge', p.isp);
      ispSpan.title = p.isp;
      infoCol.appendChild(ispSpan);
    }
    wrap.appendChild(infoCol);
    return wrap;
  }

  function renderProxyRow(p) {
    var tr = $('proxy-row-' + p.id);
    if (!tr) return;

    var statusCell = tr.querySelector('.cell-status');
    if (statusCell) {
      clearEl(statusCell);
      statusCell.appendChild(buildPingBadgeEl(p));
    }

    var countryCell = tr.querySelector('.cell-country');
    if (countryCell) {
      clearEl(countryCell);
      countryCell.appendChild(buildCountryCellEl(p));
    }
  }

  function renderProxyTable() {
    var tbody = $('proxyTableBody');
    var emptyEl = $('proxyEmptyState');
    if (!tbody) return;

    var list = getFilteredProxies();
    clearEl(tbody);

    if (!state.proxies.length) {
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    list.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.id = 'proxy-row-' + p.id;

      // Status / Ping cell
      var tdStatus = document.createElement('td');
      tdStatus.className = 'cell-status';
      tdStatus.appendChild(buildPingBadgeEl(p));
      tr.appendChild(tdStatus);

      // Protocol cell
      var tdProto = document.createElement('td');
      var isSocks = p.type === 'socks5';
      tdProto.appendChild(el('span', 'proto-badge ' + (isSocks ? 'proto-socks5' : 'proto-http'), (p.type || 'http').toUpperCase()));
      tr.appendChild(tdProto);

      // Host & Port cell (with optional Proxy Name badge)
      var tdHost = document.createElement('td');
      tdHost.className = 'cell-host';
      tdHost.dir = 'ltr';
      tdHost.style.textAlign = 'start';
      var nameRow = el('div', 'proxy-name-row');
      if (p.name && p.name.trim()) {
        nameRow.appendChild(el('span', 'proxy-name-badge', '🏷️ ' + p.name.trim()));
      } else {
        nameRow.appendChild(el('span', 'proxy-name-empty', t('proxyUnnamed')));
      }
      tdHost.appendChild(nameRow);
      var hostPortWrap = document.createElement('div');
      var strongHost = el('strong', 'mono', p.host || '');
      strongHost.style.fontSize = '13px';
      strongHost.style.color = '#f1f5f9';
      var spanPort = el('span', '', ':' + String(p.port || ''));
      spanPort.style.color = 'var(--text-muted)';
      hostPortWrap.appendChild(strongHost);
      hostPortWrap.appendChild(spanPort);
      tdHost.appendChild(hostPortWrap);
      tr.appendChild(tdHost);

      // Country / ISP cell
      var tdCountry = document.createElement('td');
      tdCountry.className = 'cell-country';
      tdCountry.appendChild(buildCountryCellEl(p));
      tr.appendChild(tdCountry);

      // Auth cell
      var tdAuth = document.createElement('td');
      var hasAuth = !!(p.username || p.password);
      tdAuth.appendChild(el('span', 'proxy-auth-badge' + (hasAuth ? ' has-auth' : ''), hasAuth ? ('🔒 ' + (p.username || 'User')) : 'No Auth'));
      tr.appendChild(tdAuth);

      // Actions cell (pure DOM)
      var tdActions = document.createElement('td');
      tdActions.className = 'proxy-actions-cell';

      var btnAssign = el('button', 'btn-table-icon', '📌');
      btnAssign.type = 'button';
      btnAssign.setAttribute('data-prx-action', 'assign');
      btnAssign.setAttribute('data-prx-id', p.id);
      btnAssign.title = currentLang === 'en' ? 'Assign to Selected Profiles' : 'تخصیص به پروفایل‌های انتخاب‌شده';
      tdActions.appendChild(btnAssign);

      var btnTest = el('button', 'btn-table-icon', '⚡');
      btnTest.type = 'button';
      btnTest.setAttribute('data-prx-action', 'test');
      btnTest.setAttribute('data-prx-id', p.id);
      btnTest.title = currentLang === 'en' ? 'Test Ping' : 'تست پینگ';
      tdActions.appendChild(btnTest);

      var btnRename = el('button', 'btn-table-icon', '✎');
      btnRename.type = 'button';
      btnRename.setAttribute('data-prx-action', 'rename');
      btnRename.setAttribute('data-prx-id', p.id);
      btnRename.title = currentLang === 'en' ? 'Rename Proxy' : 'تغییر نام پروکسی';
      tdActions.appendChild(btnRename);

      var btnCopy = el('button', 'btn-table-icon', '📋');
      btnCopy.type = 'button';
      btnCopy.setAttribute('data-prx-action', 'copy');
      btnCopy.setAttribute('data-prx-id', p.id);
      btnCopy.title = currentLang === 'en' ? 'Copy' : 'کپی';
      tdActions.appendChild(btnCopy);

      var btnDel = el('button', 'btn-table-icon btn-table-danger', '🗑');
      btnDel.type = 'button';
      btnDel.setAttribute('data-prx-action', 'delete');
      btnDel.setAttribute('data-prx-id', p.id);
      btnDel.title = currentLang === 'en' ? 'Delete' : 'حذف';
      tdActions.appendChild(btnDel);

      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });
  }

  function handleImportBulkProxies() {
    if (state._importingProxies) return;
    var a = api();
    var area = $('proxyBulkInput');
    var nameInp = $('bulkProxyName');
    var defType = $('bulkDefaultType') ? $('bulkDefaultType').value : 'http';
    var text = area ? area.value.trim() : '';
    var namePrefix = nameInp ? nameInp.value.trim() : '';
    var btn = $('btnImportProxies');

    if (!text) {
      toast(currentLang === 'en' ? 'Please paste your proxy list.' : 'لطفاً لیست پروکسی‌ها را وارد نمایید.', 'error');
      if (area) area.focus();
      return;
    }

    if (a && typeof a.bulkImportProxies === 'function') {
      state._importingProxies = true;
      if (btn) btn.disabled = true;
      a.bulkImportProxies(text, defType, namePrefix).then(function (res) {
        state._importingProxies = false;
        if (btn) btn.disabled = false;
        if (res && res.ok) {
          state.proxies = Array.isArray(res.proxies) ? res.proxies : state.proxies;
          updateProxyCounters();
          populateProfileProxyPicker();
          populateBulkProxySelect();
          renderProxyTable();
          if ((res.added || 0) > 0 || (res.invalid || 0) === 0) {
            if (area) area.value = '';
            if (nameInp) nameInp.value = '';
            var bulkSec = $('proxyBulkImportSection');
            if (bulkSec) bulkSec.hidden = true;
          }
          toast(t('proxiesImported', {
            added: toFaDigits(res.added || 0),
            dups: toFaDigits(res.duplicates || 0),
            invalid: toFaDigits(res.invalid || 0)
          }), (res.added || 0) > 0 ? 'success' : 'info');
        } else {
          toast(friendlyErrorMessage(res && res.error, t('noValidProxiesFound')), 'error');
        }
      }).catch(function (err) {
        state._importingProxies = false;
        if (btn) btn.disabled = false;
        toast(friendlyErrorMessage(err), 'error');
      });
    }
  }

  function openProxyManagerModal() {
    var modal = $('proxyManagerModal');
    if (modal) {
      showOverlay(modal);
      renderProxyTable();
      updateProxyCounters();
      updateBulkToolbarUI();
    }
  }

  function closeProxyManagerModal() {
    var modal = $('proxyManagerModal');
    if (modal) hideOverlay(modal);
  }

  /* ---------- Internationalization (i18n) ---------- */

  function applyLanguage(lang) {
    currentLang = lang === 'fa' ? 'fa' : 'en';
    localStorage.setItem('app_lang', currentLang);
    document.documentElement.dir = (currentLang === 'fa' ? 'rtl' : 'ltr');
    document.documentElement.lang = currentLang;

    if ($('searchInput')) $('searchInput').setAttribute('aria-label', t('findProfile'));
    var btnToggle = $('btnLangToggle');
    if (btnToggle) btnToggle.textContent = (currentLang === 'fa' ? 'English' : 'فارسی');
    var btnLockToggle = $('btnLockLangToggle');
    if (btnLockToggle) btnLockToggle.textContent = currentLang === 'fa' ? 'English' : 'فارسی';

    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      var k = node.getAttribute('data-i18n');
      var val = t(k);
      if (!val) return;
      if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') {
        if (node.hasAttribute('placeholder')) node.placeholder = val;
      } else {
        node.textContent = val;
      }
    });

    var gpuSel = $('fpGpu');
    if (gpuSel) {
      gpuSel.querySelectorAll('optgroup').forEach(function (g) {
        var grp = g.getAttribute('data-group');
        if (grp === 'nvidia') g.label = currentLang === 'en' ? 'NVIDIA GeForce (RTX 40 & 30 Series)' : 'NVIDIA GeForce (سری ۴۰ و ۳۰)';
        else if (grp === 'amd') g.label = currentLang === 'en' ? 'AMD Radeon (RX 7000 & 6000 Series)' : 'AMD Radeon (سری RX 7000 و 6000)';
        else if (grp === 'intel') g.label = currentLang === 'en' ? 'Intel Graphics (Arc, Iris, UHD)' : 'Intel Graphics (Arc & Iris & UHD)';
        else if (grp === 'apple') g.label = currentLang === 'en' ? 'Apple Silicon (M3, M2, M1)' : 'Apple Silicon (macOS)';
      });
    }

    renderChromiumStatus();
    renderVaultLockUI();
    renderApiStatusUI();
    renderSidebarFilters();
    renderProfiles();
    updateProxyCounters();
    populateProfileProxyPicker();
    populateBulkProxySelect();
    renderProxyTable();
    renderAuditLogsTable();
    updateHarmonyStatus();
    updateCharCount();
  }

  function toggleLanguage() {
    applyLanguage(currentLang === 'fa' ? 'en' : 'fa');
  }

  /* ---------- Event Binding ---------- */

  function bindEvents() {
    // Lock Screen
    var lockForm = $('appLockForm');
    if (lockForm) lockForm.addEventListener('submit', handleUnlockSubmit);
    var reveal = $('btnShowMasterPassword');
    if (reveal) reveal.addEventListener('click', function () {
      setMasterPasswordVisible($('appLockPasswordInput').type === 'password');
    });
    window.addEventListener('blur', function () {
      setMasterPasswordVisible(false);
      if ($('apiTokenInput')) $('apiTokenInput').type = 'password';
    });
    var retry = $('btnRetryVaultStatus');
    if (retry) retry.addEventListener('click', async function () {
      retry.disabled = true;
      try {
        var status = await refreshVaultStatus();
        if (!status.locked) loadWorkspaceData();
      } finally {
        retry.disabled = false;
      }
    });
    var btnLockLang = $('btnLockLangToggle');
    if (btnLockLang) btnLockLang.addEventListener('click', toggleLanguage);
    var btnLockHeader = $('btnLockNowHeader');
    if (btnLockHeader) btnLockHeader.addEventListener('click', handleLockWorkspace);

    // Profile Form
    var form = $('profileForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        saveProfileFromModal();
      });
    }

    var btnLang = $('btnLangToggle');
    if (btnLang) btnLang.addEventListener('click', toggleLanguage);

    var btnCancel = $('btnCancelProfile');
    if (btnCancel) btnCancel.addEventListener('click', closeProfileModal);

    var modalClose = $('profileModalClose');
    if (modalClose) modalClose.addEventListener('click', closeProfileModal);

    var profileOverlay = $('profileModal');
    if (profileOverlay) {
      profileOverlay.addEventListener('click', function (e) {
        if (e.target === profileOverlay) closeProfileModal();
      });
    }

    // Keep each tab list to one stop in the keyboard focus order.
    document.querySelectorAll('.modal-tabs').forEach(function (bar) {
      bar.addEventListener('keydown', function (event) {
        var keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
        if (!keys.includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
        var tabs = Array.from(bar.querySelectorAll('[role="tab"]:not([hidden]):not(:disabled)'));
        var index = tabs.indexOf(event.target);
        if (index < 0) return;
        event.preventDefault();
        var forward = (event.key === 'ArrowRight') !== (currentLang === 'fa');
        var next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
          (index + (forward ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
        tabs[next].click();
      });
    });

    // Modal Tabs (Profile)
    document.querySelectorAll('#profileModal .modal-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchModalTab(btn.getAttribute('data-tab'));
      });
    });

    // Multi-Tab Startup URLs + Extensions + Storage Clean inside Profile Modal
    var btnAddUrl = $('btnAddStartupUrl');
    if (btnAddUrl) {
      btnAddUrl.addEventListener('click', function () {
        state.editingStartupUrls.push('');
        renderStartupUrlsEditor();
      });
    }

    var btnAddExt = $('btnAddExtensionPath');
    if (btnAddExt) {
      btnAddExt.addEventListener('click', function () {
        var inp = $('extensionPathInput');
        var val = inp ? inp.value.trim() : '';
        if (!val) return;
        if (state.editingExtensions.indexOf(val) === -1) {
          state.editingExtensions.push(val);
          renderExtensionsEditor();
        }
        if (inp) inp.value = '';
      });
    }

    var btnPickExt = $('btnPickExtensionDir');
    if (btnPickExt) {
      btnPickExt.addEventListener('click', function () {
        if (state._pickingExtension) return;
        var a = api();
        if (!a || typeof a.selectExtensionDir !== 'function') return;
        state._pickingExtension = true;
        btnPickExt.disabled = true;
        a.selectExtensionDir().then(function (res) {
          state._pickingExtension = false;
          btnPickExt.disabled = false;
          if (res && res.ok && !res.canceled && res.path) {
            if (state.editingExtensions.indexOf(res.path) === -1) {
              state.editingExtensions.push(res.path);
              renderExtensionsEditor();
            }
          } else if (res && res.error) {
            toast(friendlyErrorMessage(res.error), 'error');
          }
        }).catch(function (err) {
          state._pickingExtension = false;
          btnPickExt.disabled = false;
          toast(friendlyErrorMessage(err), 'error');
        });
      });
    }

    var btnModalClean = $('btnModalCleanCache');
    if (btnModalClean) {
      btnModalClean.addEventListener('click', function () {
        if (state.editingId) handleSafeCleanCache(state.editingId);
      });
    }

    var btnModalWipe = $('btnModalWipeData');
    if (btnModalWipe) {
      btnModalWipe.addEventListener('click', function () {
        if (state.editingId) handleWipe(state.editingId);
      });
    }

    var btnOpenCookiesModal = $('btnOpenCookiesFromModal');
    if (btnOpenCookiesModal) {
      btnOpenCookiesModal.addEventListener('click', function () {
        if (!state.editingId) {
          toast(currentLang === 'en' ? 'Save the profile first before managing cookies.' : 'ابتدا پروفایل را ذخیره کنید.', 'info');
          return;
        }
        openCookieModal(state.editingId);
      });
    }

    var btnRefreshProfAct = $('btnRefreshProfileActivity');
    if (btnRefreshProfAct) {
      btnRefreshProfAct.addEventListener('click', function () {
        loadProfileActivityTimeline(state.editingId);
      });
    }

    // Fingerprint Quick Personas & Harmony
    var btnRandom = $('btnSmartRandomize');
    if (btnRandom) btnRandom.addEventListener('click', function () {
      randomizeFormFingerprint();
      updateHarmonyStatus();
    });
    var btnAutoIp = $('btnAutoDetectIp');
    if (btnAutoIp) btnAutoIp.addEventListener('click', handleAutoDetectIp);
    var btnGoogleSafe = $('btnGoogleSafePersona');
    if (btnGoogleSafe) btnGoogleSafe.addEventListener('click', generateGoogleSafePersona);
    var btnWhoerVpnSafe = $('btnWhoerVpnSafe');
    if (btnWhoerVpnSafe) btnWhoerVpnSafe.addEventListener('click', generateWhoerVpnSafePersona);

    var fpOsSelect = $('fpOs');
    if (fpOsSelect) {
      fpOsSelect.addEventListener('change', function () {
        var selectedOs = fpOsSelect.value;
        var gpuEl = $('fpGpu');
        if (!gpuEl) return;
        var curGpu = gpuEl.value || '';
        var isMacGpu = curGpu.indexOf('apple-') === 0;
        if (selectedOs === 'mac' && !isMacGpu) gpuEl.value = 'apple-m3';
        else if (selectedOs !== 'mac' && isMacGpu) gpuEl.value = 'nvidia-rtx4070';
        updateHarmonyStatus();
      });
    }

    ['fpGpu', 'fpTimezone', 'fpLanguage', 'fpCores', 'fpMemory', 'fpResolution'].forEach(function (id) {
      var node = $(id);
      if (node) node.addEventListener('change', updateHarmonyStatus);
    });
    ['fpCaptchaSafe', 'fpCanvasNoise', 'fpAudioNoise', 'fpWebglNoise', 'fpWebrtcProtection', 'fpDnsProtection'].forEach(function (id) {
      var node = $(id);
      if (node) node.addEventListener('change', updateHarmonyStatus);
    });

    var proxyCheck = $('proxyEnabled');
    var proxyWrap = $('proxyFieldsWrap');
    if (proxyCheck && proxyWrap) {
      proxyCheck.addEventListener('change', function () {
        proxyWrap.hidden = !proxyCheck.checked;
      });
    }

    var nameInput = $('profileName');
    if (nameInput) nameInput.addEventListener('input', updateCharCount);

    // Sidebar Quick Views & Status Pills
    var btnFilterAll = $('btnFilterAll');
    if (btnFilterAll) {
      btnFilterAll.addEventListener('click', function () {
        state.quickFilter = 'all';
        state.selectedGroup = null;
        renderSidebarFilters();
        renderProfiles();
      });
    }
    var btnFilterPinned = $('btnFilterPinned');
    if (btnFilterPinned) {
      btnFilterPinned.addEventListener('click', function () {
        state.quickFilter = state.quickFilter === 'pinned' ? 'all' : 'pinned';
        renderSidebarFilters();
        renderProfiles();
      });
    }
    document.querySelectorAll('[data-status-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedStatus = btn.getAttribute('data-status-filter') || 'all';
        renderSidebarFilters();
        renderProfiles();
      });
    });

    var btnResetFilters = $('btnResetFilters');
    if (btnResetFilters) {
      btnResetFilters.addEventListener('click', function () {
        state.query = '';
        state.quickFilter = 'all';
        state.selectedGroup = null;
        state.selectedStatus = 'all';
        state.selectedTag = null;
        if ($('searchInput')) $('searchInput').value = '';
        renderSidebarFilters();
        renderProfiles();
      });
    }

    // View Mode Toggle
    var btnGrid = $('btnViewGrid');
    var btnList = $('btnViewList');
    function syncViewButtons() {
      if (btnGrid) {
        btnGrid.classList.toggle('active', state.viewMode === 'grid');
        btnGrid.setAttribute('aria-pressed', state.viewMode === 'grid' ? 'true' : 'false');
      }
      if (btnList) {
        btnList.classList.toggle('active', state.viewMode === 'list');
        btnList.setAttribute('aria-pressed', state.viewMode === 'list' ? 'true' : 'false');
      }
    }
    syncViewButtons();
    if (btnGrid) {
      btnGrid.addEventListener('click', function () {
        state.viewMode = 'grid';
        localStorage.setItem('jozmoz_view_mode', 'grid');
        syncViewButtons();
        renderProfiles();
      });
    }
    if (btnList) {
      btnList.addEventListener('click', function () {
        state.viewMode = 'list';
        localStorage.setItem('jozmoz_view_mode', 'list');
        syncViewButtons();
        renderProfiles();
      });
    }

    // Select All & Bulk Toolbar
    var chkSelectAll = $('chkSelectAllProfiles');
    if (chkSelectAll) {
      chkSelectAll.addEventListener('change', function () {
        var visible = filteredProfiles();
        if (chkSelectAll.checked) {
          visible.forEach(function (p) {
            if (state.selectedIds.indexOf(p.id) === -1) state.selectedIds.push(p.id);
          });
        } else {
          var visMap = {};
          visible.forEach(function (p) { visMap[p.id] = true; });
          state.selectedIds = state.selectedIds.filter(function (id) { return !visMap[id]; });
        }
        renderProfiles();
      });
    }

    if ($('btnBulkClearSelection')) {
      $('btnBulkClearSelection').addEventListener('click', function () {
        state.selectedIds = [];
        renderProfiles();
      });
    }
    if ($('btnBulkLaunch')) $('btnBulkLaunch').addEventListener('click', handleBulkLaunch);
    if ($('btnBulkStop')) $('btnBulkStop').addEventListener('click', handleBulkStop);
    if ($('btnBulkAssignProxy')) $('btnBulkAssignProxy').addEventListener('click', function () { handleBulkAssignProxy(); });
    if ($('btnBulkSetStatus')) $('btnBulkSetStatus').addEventListener('click', handleBulkSetStatus);
    if ($('btnBulkSetGroup')) $('btnBulkSetGroup').addEventListener('click', handleBulkSetGroup);
    if ($('btnBulkDelete')) $('btnBulkDelete').addEventListener('click', handleBulkDelete);

    // Event Delegation on #profileGrid (Zero per-card listener leaks)
    var profileGrid = $('profileGrid');
    if (profileGrid) {
      profileGrid.addEventListener('click', function (e) {
        var newBtn = e.target.closest('[data-action="new-profile"]');
        if (newBtn) {
          openProfileModal('create', null);
          return;
        }
        var tagPill = e.target.closest('[data-tag-click]');
        if (tagPill) {
          e.stopPropagation();
          var tag = tagPill.getAttribute('data-tag-click');
          state.selectedTag = (state.selectedTag === tag) ? null : tag;
          renderSidebarFilters();
          renderProfiles();
          return;
        }
        var actionBtn = e.target.closest('[data-action]');
        if (!actionBtn) return;
        var action = actionBtn.getAttribute('data-action');
        if (action === 'select') return; // handled by change event

        var card = actionBtn.closest('.profile-card');
        var id = card ? card.getAttribute('data-id') : null;
        if (!id) return;
        var p = findProfile(id);

        if (action === 'toggle-menu') {
          e.stopPropagation();
          var dropdown = card.querySelector('.card-menu-dropdown');
          if (dropdown) {
            var wasHidden = dropdown.hidden;
            closeAllDropdowns();
            dropdown.hidden = !wasHidden;
          }
          return;
        }

        e.stopPropagation();
        closeAllDropdowns();
        if (action === 'launch') handleLaunch(id);
        else if (action === 'stop') handleStop(id);
        else if (action === 'edit' && p) openProfileModal('edit', p);
        else if (action === 'clone') handleClone(id);
        else if (action === 'pin') handleTogglePin(id);
        else if (action === 'cookies') openCookieModal(id);
        else if (action === 'clean-cache') handleSafeCleanCache(id);
        else if (action === 'randomize') handleRandomize(id);
        else if (action === 'wipe') handleWipe(id);
        else if (action === 'delete') handleDelete(id);
      });

      profileGrid.addEventListener('change', function (e) {
        var cb = e.target.closest('.card-select-cb');
        if (!cb) return;
        var card = cb.closest('.profile-card');
        var id = card ? card.getAttribute('data-id') : null;
        if (!id) return;
        var idx = state.selectedIds.indexOf(id);
        if (cb.checked && idx === -1) state.selectedIds.push(id);
        else if (!cb.checked && idx !== -1) state.selectedIds.splice(idx, 1);
        card.classList.toggle('card-selected', cb.checked);
        updateBulkToolbarUI();
      });
    }

    // Cookie Modal events
    if ($('cookieModalClose')) $('cookieModalClose').addEventListener('click', closeCookieModal);
    if ($('btnCloseCookieModal')) $('btnCloseCookieModal').addEventListener('click', closeCookieModal);
    if ($('cookieModal')) {
      $('cookieModal').addEventListener('click', function (e) {
        if (e.target === $('cookieModal')) closeCookieModal();
      });
    }
    document.querySelectorAll('.cookie-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchCookieTab(btn.getAttribute('data-cookie-tab'));
      });
    });
    if ($('btnImportCookies')) $('btnImportCookies').addEventListener('click', handleImportCookies);
    if ($('btnFetchExportCookies')) $('btnFetchExportCookies').addEventListener('click', handleFetchExportCookies);
    if ($('cookieFileInput')) {
      $('cookieFileInput').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          if ($('cookieImportText')) $('cookieImportText').value = String(reader.result || '');
        };
        reader.readAsText(file);
      });
    }
    if ($('btnCopyExportCookies')) {
      $('btnCopyExportCookies').addEventListener('click', function () {
        var txt = ($('cookieExportText') || {}).value || '';
        if (!txt) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            toast(currentLang === 'en' ? 'Cookies copied to clipboard.' : 'کوکی‌ها کپی شدند.', 'success');
          }).catch(function () {});
        }
      });
    }
    if ($('btnDownloadExportCookies')) {
      $('btnDownloadExportCookies').addEventListener('click', function () {
        var txt = ($('cookieExportText') || {}).value || '';
        if (!txt) return;
        var fmt = ($('cookieExportFormat') || {}).value || 'json';
        var ext = fmt === 'netscape' ? 'txt' : 'json';
        var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'jozmoz-cookies.' + ext;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }

    // Security Center events
    if ($('btnHeaderSecurity')) $('btnHeaderSecurity').addEventListener('click', function () { openSecurityCenterModal('secTabLock'); });
    if ($('btnToolsSecurity')) $('btnToolsSecurity').addEventListener('click', function () { closeAllDropdowns(); openSecurityCenterModal('secTabLock'); });
    if ($('btnToolsBundle')) $('btnToolsBundle').addEventListener('click', function () { closeAllDropdowns(); openSecurityCenterModal('secTabBundle'); });
    if ($('btnToolsAudit')) $('btnToolsAudit').addEventListener('click', function () { closeAllDropdowns(); openSecurityCenterModal('secTabAudit'); });
    if ($('securityCenterClose')) $('securityCenterClose').addEventListener('click', closeSecurityCenterModal);
    if ($('btnCloseSecurityCenter')) $('btnCloseSecurityCenter').addEventListener('click', closeSecurityCenterModal);
    if ($('securityCenterModal')) {
      $('securityCenterModal').addEventListener('click', function (e) {
        if (e.target === $('securityCenterModal')) closeSecurityCenterModal();
      });
    }
    document.querySelectorAll('.sec-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchSecurityTab(btn.getAttribute('data-sec-tab'));
      });
    });

    if ($('btnSecLockNow')) $('btnSecLockNow').addEventListener('click', handleLockWorkspace);
    if ($('btnSetMasterPassword')) $('btnSetMasterPassword').addEventListener('click', handleSetMasterPassword);
    if ($('btnDisableMasterPassword')) $('btnDisableMasterPassword').addEventListener('click', handleDisableMasterPassword);
    if ($('btnExportBundle')) $('btnExportBundle').addEventListener('click', handleExportBundle);
    if ($('btnImportBundle')) $('btnImportBundle').addEventListener('click', handleImportBundle);
    if ($('bundleFileInput')) {
      $('bundleFileInput').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) {
          state._bundleBase64 = null;
          if ($('bundleSelectedFileLabel')) $('bundleSelectedFileLabel').textContent = t('btnChooseBundleFile');
          return;
        }
        if ($('bundleSelectedFileLabel')) $('bundleSelectedFileLabel').textContent = file.name;
        var reader = new FileReader();
        reader.onload = function () {
          var bytes = new Uint8Array(reader.result);
          var binary = '';
          for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
          state._bundleBase64 = btoa(binary);
        };
        reader.readAsArrayBuffer(file);
      });
    }

    if ($('auditFilterInput')) {
      $('auditFilterInput').addEventListener('input', function () {
        state.auditFilterQuery = $('auditFilterInput').value || '';
        renderAuditLogsTable();
      });
    }
    if ($('btnRefreshAuditLog')) $('btnRefreshAuditLog').addEventListener('click', loadAuditLogs);
    if ($('btnClearAuditLog')) $('btnClearAuditLog').addEventListener('click', handleClearAuditLogs);

    if ($('btnToggleApiToken')) {
      $('btnToggleApiToken').addEventListener('click', function () {
        var inp = $('apiTokenInput');
        if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
      });
    }
    if ($('btnCopyApiToken')) {
      $('btnCopyApiToken').addEventListener('click', function () {
        var tok = ($('apiTokenInput') || {}).value || '';
        if (!tok) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(tok).then(function () {
            toast(currentLang === 'en' ? 'Bearer token copied.' : 'توکن کپی شد.', 'success');
          }).catch(function () {});
        }
      });
    }
    if ($('btnRotateApiToken')) $('btnRotateApiToken').addEventListener('click', handleRotateApiToken);
    if ($('btnSaveApiSettings')) $('btnSaveApiSettings').addEventListener('click', handleSaveApiSettings);

    // Proxy Manager open / close
    var btnHeaderPrx = $('btnHeaderProxies');
    if (btnHeaderPrx) btnHeaderPrx.addEventListener('click', openProxyManagerModal);
    var btnToolsPrx = $('btnToolsProxies');
    if (btnToolsPrx) {
      btnToolsPrx.addEventListener('click', function () {
        closeAllDropdowns();
        openProxyManagerModal();
      });
    }
    var prxClose = $('proxyManagerClose');
    if (prxClose) prxClose.addEventListener('click', closeProxyManagerModal);
    var btnClosePrx = $('btnCloseProxyManager');
    if (btnClosePrx) btnClosePrx.addEventListener('click', closeProxyManagerModal);
    var prxModal = $('proxyManagerModal');
    if (prxModal) {
      prxModal.addEventListener('click', function (e) {
        if (e.target === prxModal) closeProxyManagerModal();
      });
    }

    if ($('btnTestAllProxies')) $('btnTestAllProxies').addEventListener('click', testAllProxiesBatch);
    if ($('btnSortProxiesByPing')) $('btnSortProxiesByPing').addEventListener('click', sortProxiesByPing);

    var btnToggleBulk = $('btnToggleBulkImport');
    var bulkSection = $('proxyBulkImportSection');
    if (btnToggleBulk && bulkSection) {
      btnToggleBulk.addEventListener('click', function () {
        bulkSection.hidden = !bulkSection.hidden;
        if (!bulkSection.hidden && $('proxyBulkInput')) $('proxyBulkInput').focus();
      });
    }
    if ($('btnEmptyAddProxies') && bulkSection) {
      $('btnEmptyAddProxies').addEventListener('click', function () {
        bulkSection.hidden = false;
        if ($('proxyBulkInput')) $('proxyBulkInput').focus();
      });
    }
    if ($('btnCancelBulkImport') && bulkSection) {
      $('btnCancelBulkImport').addEventListener('click', function () { bulkSection.hidden = true; });
    }
    if ($('btnImportProxies')) $('btnImportProxies').addEventListener('click', handleImportBulkProxies);
    if ($('btnClearDeadProxies')) $('btnClearDeadProxies').addEventListener('click', removeDeadProxies);
    if ($('btnClearAllProxies')) $('btnClearAllProxies').addEventListener('click', clearAllProxies);
    if ($('btnRoundRobinAssignProxies')) {
      $('btnRoundRobinAssignProxies').addEventListener('click', function () {
        handleBulkAssignProxy('__round_robin__');
      });
    }

    var prxFilter = $('proxyFilterInput');
    if (prxFilter) {
      prxFilter.addEventListener('input', function () {
        state.proxyFilterQuery = prxFilter.value || '';
        renderProxyTable();
      });
    }

    // Proxy Table event delegation
    var prxTableBody = $('proxyTableBody');
    if (prxTableBody) {
      prxTableBody.addEventListener('click', function (e) {
        var target = e.target.closest('[data-prx-action]');
        if (!target) return;
        var action = target.getAttribute('data-prx-action');
        var id = target.getAttribute('data-prx-id');
        var proxy = state.proxies.find(function (p) { return p.id === id; });
        if (!proxy) return;

        if (action === 'assign') {
          if (!state.selectedIds.length) {
            toast(currentLang === 'en' ? 'Select one or more profiles in the workspace first.' : 'ابتدا یک یا چند پروفایل را در فضای کاری انتخاب کنید.', 'info');
            return;
          }
          handleBulkAssignProxy(id);
        } else if (action === 'test') {
          if (target.disabled) return;
          target.disabled = true;
          testSingleProxyItem(proxy).then(function () {
            target.disabled = false;
            saveProxiesList();
            updateProxyCounters();
          }).catch(function () {
            target.disabled = false;
          });
        } else if (action === 'rename') {
          var tr = $('proxy-row-' + id);
          var nameRowEl = tr ? tr.querySelector('.proxy-name-row') : null;
          if (!nameRowEl || nameRowEl.querySelector('.proxy-inline-rename')) return;
          clearEl(nameRowEl);
          var editWrap = el('div', 'proxy-inline-rename');
          var inp = document.createElement('input');
          inp.type = 'text';
          inp.maxLength = 80;
          inp.value = proxy.name || '';
          inp.placeholder = t('placeholderProxyName');
          var btnSaveName = el('button', 'btn btn-primary btn-xs', '✓');
          btnSaveName.type = 'button';
          var btnCancelName = el('button', 'btn btn-ghost btn-xs', '✕');
          btnCancelName.type = 'button';
          editWrap.appendChild(inp);
          editWrap.appendChild(btnSaveName);
          editWrap.appendChild(btnCancelName);
          nameRowEl.appendChild(editWrap);
          inp.focus();
          inp.select();

          var commitRename = function () {
            proxy.name = inp.value.trim().slice(0, 80);
            saveProxiesList();
            populateProfileProxyPicker();
            populateBulkProxySelect();
            renderProxyTable();
            toast(t('proxyRenamed'), 'success');
          };
          var cancelRename = function () {
            renderProxyTable();
          };
          btnSaveName.addEventListener('click', commitRename);
          btnCancelName.addEventListener('click', cancelRename);
          inp.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              commitRename();
            } else if (ev.key === 'Escape') {
              ev.preventDefault();
              cancelRename();
            }
          });
        } else if (action === 'copy') {
          var str = (proxy.username && proxy.password)
            ? ((proxy.type || 'http') + '://' + encodeURIComponent(proxy.username) + ':' + encodeURIComponent(proxy.password) + '@' + proxy.host + ':' + proxy.port)
            : ((proxy.type || 'http') + '://' + proxy.host + ':' + proxy.port);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(str).then(function () {
              toast(t('proxyCopied'), 'success');
            }).catch(function () {
              toast(currentLang === 'en' ? 'Clipboard copy failed.' : 'کپی در حافظه کلیپ‌برد ناموفق بود.', 'error');
            });
          }
        } else if (action === 'delete') {
          var idx = state.proxies.findIndex(function (p) { return p.id === id; });
          if (idx !== -1) {
            state.proxies.splice(idx, 1);
            saveProxiesList();
            renderProxyTable();
            toast(t('proxyDeleted'), 'info');
          }
        }
      });
    }

    var picker = $('profileProxyPicker');
    if (picker) {
      picker.addEventListener('change', function () {
        var val = picker.value;
        if (!val) return;
        var selected = state.proxies.find(function (x) { return x.id === val; });
        if (selected) {
          $('proxyType').value = selected.type || 'http';
          $('proxyHost').value = selected.host;
          $('proxyPort').value = String(selected.port);
          $('proxyUser').value = selected.username || '';
          $('proxyPass').value = selected.password || '';
          if ($('proxyName')) $('proxyName').value = selected.name || '';
          if (selected.timezone) {
            setSelectValueSafe($('fpTimezone'), selected.timezone, selected.timezone + ' (' + (selected.city || selected.country || '') + ')');
            var langSelect = $('fpLanguage');
            if (langSelect && selected.countryCode) {
              if (selected.countryCode === 'TR') langSelect.value = 'tr-TR';
              else if (selected.countryCode === 'IR') langSelect.value = 'fa-IR';
              else if (selected.countryCode === 'DE') langSelect.value = 'de-DE';
              else if (selected.countryCode === 'FR') langSelect.value = 'fr-FR';
              else if (selected.countryCode === 'RU') langSelect.value = 'ru-RU';
              else langSelect.value = 'en-US';
            }
          }
          toast(t('proxyAutoFilled'), 'success');
          updateHarmonyStatus();
        }
      });
    }

    var btnOpenPrxFromProf = $('btnOpenProxyManagerFromProfile');
    if (btnOpenPrxFromProf) btnOpenPrxFromProf.addEventListener('click', openProxyManagerModal);

    // Escape closes top-most non-lock modal
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (state._confirmOpen) return;
        if ($('cookieModal') && !$('cookieModal').hidden) { closeCookieModal(); return; }
        if ($('securityCenterModal') && !$('securityCenterModal').hidden) { closeSecurityCenterModal(); return; }
        if ($('proxyManagerModal') && !$('proxyManagerModal').hidden) { closeProxyManagerModal(); return; }
        closeProfileModal();
      }
    });

    if ($('btnEmptyNew')) $('btnEmptyNew').addEventListener('click', function () { openProfileModal('create', null); });
    if ($('btnHeaderNew')) $('btnHeaderNew').addEventListener('click', function () { openProfileModal('create', null); });

    var btnTools = $('btnToolsMenu');
    var toolsMenu = $('toolsDropdown');
    if (btnTools && toolsMenu) {
      btnTools.addEventListener('click', function (e) {
        e.stopPropagation();
        var wasHidden = toolsMenu.hidden;
        closeAllDropdowns();
        toolsMenu.hidden = !wasHidden;
        btnTools.setAttribute('aria-expanded', wasHidden ? 'true' : 'false');
      });
    }

    document.addEventListener('click', function () {
      closeAllDropdowns();
    });

    if ($('btnTestProxy')) $('btnTestProxy').addEventListener('click', handleTestProxy);

    if ($('btnContactAdmin')) {
      $('btnContactAdmin').addEventListener('click', function () {
        var a = api();
        if (a && typeof a.openExternal === 'function') a.openExternal('https://t.me/jozm0z');
        else window.open('https://t.me/jozm0z', '_blank');
      });
    }
    if ($('linkContactAdmin')) {
      $('linkContactAdmin').addEventListener('click', function (e) {
        e.preventDefault();
        var a = api();
        if (a && typeof a.openExternal === 'function') a.openExternal('https://t.me/jozm0z');
        else window.open('https://t.me/jozm0z', '_blank');
      });
    }

    if ($('btnDataFolder')) $('btnDataFolder').addEventListener('click', handleOpenDataFolder);
    if ($('btnWipeAll')) $('btnWipeAll').addEventListener('click', handleWipeAll);
    if ($('btnDownloadChromium')) $('btnDownloadChromium').addEventListener('click', handleDownloadChromium);
    if ($('btnBannerDownload')) $('btnBannerDownload').addEventListener('click', handleDownloadChromium);
    if ($('btnBannerDismiss')) {
      $('btnBannerDismiss').addEventListener('click', function () {
        if ($('noBrowserBanner')) $('noBrowserBanner').hidden = true;
      });
    }

    var search = $('searchInput');
    if (search) {
      document.addEventListener('keydown', function (e) {
        if (!(e.ctrlKey || e.metaKey) || e.altKey || e.code !== 'KeyK' || $('workspaceContent').hidden ||
            document.querySelector('.modal-backdrop:not([hidden])') || state._confirmOpen) return;
        e.preventDefault();
        closeAllDropdowns();
        search.focus();
        search.select();
      });
      search.addEventListener('input', function () {
        state.query = search.value || '';
        renderProfiles();
      });
    }

    var a = api();
    if (a && typeof a.onBrowserStatus === 'function') {
      try {
        if (typeof state._unsubBrowserStatus === 'function') state._unsubBrowserStatus();
        state._unsubBrowserStatus = a.onBrowserStatus(function (snapshot) {
          if (snapshot && Array.isArray(snapshot.running)) {
            state.activeIds = snapshot.running;
            state.activeCounts = snapshot.counts || {};
            renderSidebarFilters();
            renderProfiles();
          }
        });
      } catch (_) {}
    }
  }

  function init() {
    bindEvents();
    applyLanguage(currentLang);
    updateCharCount();
    hideProgress();
    refreshVaultStatus().then(function () {
      loadWorkspaceData();
    });
    if (state._statusPollTimer) clearInterval(state._statusPollTimer);
    state._statusPollTimer = setInterval(function () {
      refreshChromiumStatus();
    }, 30000);
    window.addEventListener('beforeunload', function () {
      if (state._statusPollTimer) { clearInterval(state._statusPollTimer); state._statusPollTimer = null; }
      if (typeof state._unsubBrowserStatus === 'function') { try { state._unsubBrowserStatus(); } catch (_) {} state._unsubBrowserStatus = null; }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
