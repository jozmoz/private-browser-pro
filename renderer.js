(function () {
  'use strict';

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  var COLORS = ['#4f8cff', '#22c55e', '#f59e0b', '#ef4444', '#a78bfa', '#ec4899', '#14b8a6', '#eab308'];

  var GPU_MAP = {
    // NVIDIA GeForce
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
    // AMD Radeon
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
    // Intel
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
    // Apple Silicon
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
      appTitle: 'Private Browser Pro',
      appSubtitle: 'Dedicated Digital Identity (Anti-Detect) • Zero-Data & Persistent Privacy Engine',
      langToggle: '🌐 فارسی',
      browserEngine: 'Browser Engine:',
      execMode: 'Mode:',
      execZeroData: '🔒 100% Zero-Data Ephemeral',
      runningCount: 'Active:',
      wipeAllBtn: '🧹 Clean All Sessions',
      dataFolderBtn: 'Data Folder',
      contactAdminBtn: '💬 Contact Admin',
      contactAdminLink: '💬 Support & Admin: @jozm0z',
      downloadChromiumBtn: 'Download Browser Engine',
      downloadRequiredBtn: '⬇ Download Browser Engine (Required)',
      searchPlaceholder: 'Search profile name, tags, or hardware identity...',
      filterByTag: '🏷️ Filter by Tag:',
      all: 'All',
      emptyTitle: 'No browser profiles yet',
      emptyDesc: 'Create your first private profile. Each browser has a dedicated digital identity and preserves your logins & history.',
      emptyBtn: 'Create First Profile',
      newCardTitle: 'New Profile',
      newCardDesc: 'Create an isolated browser identity',
      noResTitle: 'No profiles found',
      noResDesc: 'Try searching for another name, tag, or GPU spec.',
      footerCredit: 'Private Browser Pro | Anti-Detect & Zero-Data',
      confirm: 'Confirm',
      cancel: 'Cancel',
      createTitle: 'Create New Profile',
      editTitle: 'Edit Profile',
      saveCreate: 'Create Profile',
      saveEdit: 'Save Changes',
      deleteProfileBtn: '🗑 Delete Profile',
      neverLaunched: 'Never launched',
      lastLaunched: 'Last launched',
      deleteTitle: 'Delete Profile',
      deleteMsg: 'Are you sure you want to delete profile "{name}" and its identity?',
      wipeTitle: 'Wipe Profile Data',
      wipeMsg: 'Wipe all saved cookies, sessions, and temporary files for "{name}"?',
      wipeAllTitle: 'Wipe All Sessions and Data',
      wipeAllMsg: 'Are you sure? All running browsers will stop and all cache, cookies, and session folders will be purged.',
      activeBadge: '● Active',
      launchBtn: 'Launch Profile',
      stopBtn: 'Stop Browser',
      launching: 'Launching…',
      stopping: 'Stopping…',
      cloneBtn: 'Clone',
      editBtn: 'Edit',
      randomizeBtn: 'New Identity',
      wipeBtn: 'Wipe',
      deleteBtn: 'Delete',
      persistentChip: '💾 Persistent Data',
      ephemeralChip: '⚡ Ephemeral',
      engineReady: 'Engine Ready',
      engineNotFound: 'Engine Needed',
      noBrowserBanner: 'Dedicated browser engine is required. Please download it to launch profiles.',
      dismiss: 'Dismiss',
      downloadPreparing: 'Preparing download…',
      secGeneral: '1. General Information',
      lblProfileName: 'Profile Name',
      placeholderName: 'e.g.: Main Account, Trading, Telegram, Work',
      maxChars: 'max 60 characters',
      lblColorTag: 'Color Tag',
      lblStartupUrl: 'Startup URL',
      lblStartupUrlOptional: '(Optional - Default: Secure Start Page)',
      hintStartupUrl: 'If left empty, the secure private start page will open.',
      lblSaveData: '💾 Persistent Storage (History, cookies, and logins remain saved)',
      hintSaveData: 'When enabled, accounts and cookies persist across sessions. When unchecked, session is 100% ephemeral and destroyed on close.',
      lblTags: 'Tags',
      lblTagsOptional: '(Comma separated - e.g.: Crypto, Work, Social)',
      placeholderTags: 'Crypto, Social, Main',
      lblNotes: 'Notes & Reminders',
      lblOptional: '(Optional)',
      placeholderNotes: 'Account notes, recovery email, credentials reminder...',
      secFingerprint: '2. Digital Identity & Anti-Detect Fingerprint',
      btnAutoDetectIp: '⚡ Auto-Detect with IP',
      btnSmartRandomize: '🎲 Smart Randomize',
      btnGoogleSafePersona: '✨ Google & Gmail Safe',
      lblOs: 'Operating System',
      lblResolution: 'Monitor Resolution',
      lblTimezone: 'Timezone (Sync with IP / Proxy)',
      lblLanguage: 'Browser Language',
      lblGpu: 'Graphics Card & WebGL Renderer',
      lblCores: 'CPU Cores',
      lblMemory: 'Device Memory (RAM)',
      chkCaptchaSafe: '🛡️ Cloudflare Turnstile & Captcha Safe Compatibility',
      chkCanvasNoise: 'Canvas Noise Protection',
      chkAudioNoise: 'AudioContext Noise Protection',
      chkWebglNoise: 'WebGL Buffer Emulation',
      chkWebrtcProtection: 'WebRTC IP Leak Protection',
      chkDnsProtection: '🔒 DNS Leak Protection & Secure DoH',
      secProxy: '3. Proxy Settings (Optional)',
      chkProxyEnabled: 'Use dedicated proxy for this browser',
      lblProxyType: 'Proxy Type',
      lblProxyHost: 'Host / Server IP',
      lblProxyPort: 'Port',
      lblProxyUser: 'Username',
      lblProxyPass: 'Password',
      btnTestProxy: '⚡ Test Proxy Connection',
      noteTitle: 'Private Browser Pro Isolation & Storage:',
      noteDesc: 'In persistent mode, logins and cookies are isolated in dedicated profile storage. In ephemeral mode, all session data is permanently destroyed upon browser exit.',
      toolsMenu: 'Tools',
      tabGeneral: 'General & Storage',
      tabFingerprint: 'Identity & Hardware',
      tabProxy: 'Proxy Tunnel',
      menuClone: 'Clone Profile',
      menuRandomize: 'New Digital Identity',
      menuWipe: 'Wipe Session Data',
      menuDelete: 'Delete Profile',
      proxyManagerBtn: 'Proxy Manager',
      proxyManagerTitle: 'Proxy Manager & Speed Test',
      btnTestAllProxies: '⚡ Test All',
      btnSortProxiesByPing: '📶 Sort by Ping',
      btnAddProxies: '＋ Add Proxies',
      btnClearDead: '🧹 Remove Dead',
      proxyFilterPlaceholder: 'Filter IP, host, country...',
      bulkImportTitle: 'Bulk Import Proxies',
      bulkImportHint: 'Supported formats: http://host:port:user:pass, socks5://host:port:user:pass, host:port:user:pass, host:port (one per line)',
      lblDefaultProtocol: 'Default Protocol:',
      btnImportProxies: 'Import Proxies',
      thStatus: 'Status / Ping',
      thProtocol: 'Protocol',
      thHostPort: 'Host & Port',
      thCountry: 'Country / Location',
      thAuth: 'Auth',
      thActions: 'Actions',
      proxyEmptyTitle: 'No Proxies Added Yet',
      proxyEmptyDesc: 'Click "Add Proxies" to paste your proxy list in bulk. You can test latency, detect countries, and link them to browser profiles.',
      btnClearAll: '🗑 Clear All',
      close: 'Close',
      lblSelectFromManager: 'Select Saved Proxy:',
      btnManageProxies: '⚡ Open Proxy Manager',
      optCustomProxy: '-- Manual Configuration --',
      testingProgress: 'Testing {current} of {total} proxies...',
      testCompleted: 'Batch test completed: {alive} alive, {dead} dead.',
      noDeadProxies: 'No dead proxies found to remove.',
      deadProxiesRemoved: 'Removed {count} dead proxies.',
      allProxiesCleared: 'All proxies have been cleared.',
      confirmClearProxiesTitle: 'Clear All Proxies',
      confirmClearProxiesMsg: 'Are you sure you want to remove all saved proxies?',
      proxiesImported: 'Successfully imported {count} proxies.',
      noValidProxiesFound: 'No valid proxies found in the text.',
      proxyCopied: 'Proxy copied to clipboard.',
      proxyDeleted: 'Proxy deleted.',
      proxyAutoFilled: 'Proxy auto-filled from manager!'
    },
    fa: {
      appTitle: 'مرورگر ضدتشخیص پیشرفته',
      appSubtitle: 'هویت دیجیتال اختصاصی (Anti-Detect) • تضمین نشست فوق‌امنیتی بدون داده (Zero-Data)',
      langToggle: '🌐 English',
      browserEngine: 'موتور مرورگر:',
      execMode: 'حالت اجرا:',
      execZeroData: '🔒 ۱۰۰٪ بدون داده (Zero-Data Ephemeral)',
      runningCount: 'در حال اجرا:',
      wipeAllBtn: '🧹 پاک‌سازی همه نشست‌ها',
      dataFolderBtn: 'پوشه داده‌ها',
      contactAdminBtn: '💬 ارتباط با ادمین',
      contactAdminLink: '💬 پشتیبانی و ارتباط با ادمین: jozm0z@',
      downloadChromiumBtn: 'دانلود موتور مرورگر',
      downloadRequiredBtn: '⬇ دانلود موتور مرورگر (اجباری)',
      searchPlaceholder: 'جست‌وجو در نام مرورگر، تگ‌ها یا مشخصات هویت…',
      filterByTag: '🏷️ فیلتر بر اساس تگ:',
      all: 'همه',
      emptyTitle: 'هنوز هیچ مرورگری نساخته‌اید',
      emptyDesc: 'اولین پروفایل خصوصی خود را بسازید؛ هر مرورگر دارای اثرانگشت دیجیتال اختصاصی بوده و تاریخچه و کوکی‌های شما به صورت امن ذخیره می‌ماند.',
      emptyBtn: 'ساخت اولین مرورگر',
      newCardTitle: 'مرورگر جدید',
      newCardDesc: 'ساخت پروفایل با هویت مجزا و تفکیک کامل',
      noResTitle: 'نتیجه‌ای پیدا نشد',
      noResDesc: 'نام، تگ یا مشخصه دیگری را جست‌وجو کنید.',
      footerCredit: 'مرورگر امن اختصاصی | Zero-Data & Anti-Detect',
      confirm: 'تأیید',
      cancel: 'انصراف',
      createTitle: 'ساخت مرورگر جدید',
      editTitle: 'ویرایش مرورگر',
      saveCreate: 'ساخت مرورگر',
      saveEdit: 'ذخیره تغییرات',
      deleteProfileBtn: '🗑 حذف این مرورگر',
      neverLaunched: 'هرگز اجرا نشده',
      lastLaunched: 'آخرین اجرا',
      deleteTitle: 'حذف مرورگر',
      deleteMsg: 'مرورگر «{name}» به همراه هویت اختصاصی آن حذف شود؟',
      wipeTitle: 'پاک‌سازی داده‌های موقت مرورگر',
      wipeMsg: 'تمامی نشست‌ها، فایل‌های موقت و ردپاهای ذخیره‌شده مرورگر «{name}» پاک‌سازی شوند؟',
      wipeAllTitle: 'پاک‌سازی کامل همه نشست‌ها و داده‌ها',
      wipeAllMsg: 'آیا اطمینان دارید؟ تمامی مرورگرهای در حال اجرا متوقف شده و کلیه پوشه‌های موقت، کوکی‌ها و فایل‌های نشست به طور قطعی منهدم خواهند شد.',
      activeBadge: '● فعال',
      launchBtn: 'اجرای مرورگر',
      stopBtn: 'توقف مرورگر',
      launching: 'در حال آماده‌سازی…',
      stopping: 'در حال توقف…',
      cloneBtn: 'تکثیر',
      editBtn: 'ویرایش',
      randomizeBtn: 'هویت جدید',
      wipeBtn: 'پاک‌سازی',
      deleteBtn: 'حذف',
      persistentChip: '💾 داده پایدار',
      ephemeralChip: '⚡ یک‌بار مصرف',
      engineReady: 'موتور آماده است',
      engineNotFound: 'نیازمند دانلود موتور',
      noBrowserBanner: 'استفاده از پروفایل‌ها نیازمند موتور اختصاصی است. لطفاً موتور مرورگر را دانلود نمایید.',
      dismiss: 'بستن',
      downloadPreparing: 'در حال آماده‌سازی دانلود…',
      secGeneral: '۱. اطلاعات عمومی مرورگر',
      lblProfileName: 'نام مرورگر',
      placeholderName: 'مثلاً: اکانت شماره ۱، ترید، تلگرام، اینستاگرام',
      maxChars: 'حداکثر ۶۰ نویسه',
      lblColorTag: 'رنگ نشانگر',
      lblStartupUrl: 'آدرس شروع',
      lblStartupUrlOptional: '(اختیاری - پیش‌فرض: برگه شروع امن)',
      hintStartupUrl: 'در صورت خالی بودن، صفحه شروع امن و اختصاصی مرورگر باز می‌شود.',
      lblSaveData: '💾 ذخیره‌سازی دائمی تاریخچه، کوکی‌ها و لاگین‌های مرورگر (Persistent Data)',
      hintSaveData: 'در صورت فعال بودن، حساب‌ها، تاریخچه و کوکی‌ها بعد از بستن مرورگر ذخیره می‌مانند. اگر خاموش باشد، مرورگر یک‌بار مصرف خواهد بود.',
      lblTags: 'برچسب‌ها (Tags)',
      lblTagsOptional: '(با کاما جدا کنید - مثلاً: اینستاگرام، ترید، گوگل)',
      placeholderTags: 'اینستاگرام، کریپتو، اکانت اصلی',
      lblNotes: 'یادداشت‌ها و نکات کاربری (Notes)',
      lblOptional: '(اختیاری)',
      placeholderNotes: 'یادداشت‌های اختصاصی، ایمیل بازیابی، نکات اکانت...',
      secFingerprint: '۲. هویت دیجیتال و اثر انگشت (Anti-Detect Fingerprint)',
      btnAutoDetectIp: '⚡ تنظیم خودکار با آی‌پی',
      btnSmartRandomize: '🎲 تولید هویت هوشمند',
      btnGoogleSafePersona: '✨ پرسونای امن گوگل/جیمیل',
      lblOs: 'سیستم‌عامل فرضی',
      lblResolution: 'وضوح مانیتور (Resolution)',
      lblTimezone: 'منطقه زمانی (Timezone - مطابق با آی‌پی/پروکسی)',
      lblLanguage: 'زبان مرورگر (Language)',
      lblGpu: 'کارت گرافیک و WebGL (Renderer)',
      lblCores: 'تعداد هسته‌های پردازنده (CPU Cores)',
      lblMemory: 'میزان حافظه رم (RAM)',
      chkCaptchaSafe: '🛡️ سازگاری کامل با کلودفلر و حل تضمینی کپچا (Cloudflare Turnstile & Captcha Safe)',
      chkCanvasNoise: 'محافظت از بوم (Canvas Noise Protection)',
      chkAudioNoise: 'محافظت از اثرانگشت صوتی (AudioContext Noise)',
      chkWebglNoise: 'شبیه‌سازی بافر WebGL',
      chkWebrtcProtection: 'جلوگیری از افشای IP در WebRTC',
      chkDnsProtection: '🔒 جلوگیری قطعی از نشت DNS (DNS Leak Protection & Secure DoH)',
      secProxy: '۳. تنظیمات پروکسی (اختیاری)',
      chkProxyEnabled: 'استفاده از پروکسی اختصاصی برای این مرورگر',
      lblProxyType: 'نوع پروکسی',
      lblProxyHost: 'آدرس سرور (Host / IP)',
      lblProxyPort: 'پورت (Port)',
      lblProxyUser: 'نام کاربری',
      lblProxyPass: 'کلمه عبور',
      btnTestProxy: '⚡ تست زنده پینگ و اتصال پروکسی',
      noteTitle: 'ایزولاسیون کامل و ماندگاری هوشمند:',
      noteDesc: 'در حالت ذخیره‌سازی پایدار، تمامی لاگین‌ها، کوکی‌ها و تاریخچه‌های شما در پوشه امن اختصاصی ذخیره می‌مانند تا هر زمان مایل بودید با دکمه «🧹 پاک‌سازی» ریست شوند. در صورت خاموش بودن تیک، داده‌ها به محض بستن مرورگر حذف خواهند شد.',
      toolsMenu: 'ابزارها',
      tabGeneral: 'عمومی و ذخیره‌سازی',
      tabFingerprint: 'هویت و سخت‌افزار',
      tabProxy: 'تونل پروکسی',
      menuClone: 'تکثیر مرورگر',
      menuRandomize: 'تولید هویت جدید',
      menuWipe: 'پاک‌سازی داده‌های نشست',
      menuDelete: 'حذف این مرورگر',
      proxyManagerBtn: 'مدیریت پروکسی',
      proxyManagerTitle: 'مدیریت و تست سرعت پروکسی‌ها',
      btnTestAllProxies: '⚡ تست همگانی',
      btnSortProxiesByPing: '📶 مرتب‌سازی بر اساس کمترین پینگ',
      btnAddProxies: '＋ افزودن پروکسی‌ها',
      btnClearDead: '🧹 پاک‌سازی غیرفعال‌ها',
      proxyFilterPlaceholder: 'فیلتر آی‌پی، هاست، کشور…',
      bulkImportTitle: 'افزودن دسته‌جمعی پروکسی‌ها',
      bulkImportHint: 'فرمت‌های پشتیبانی‌شده: http://host:port:user:pass یا socks5://host:port یا host:port:user:pass (هر خط یک پروکسی)',
      lblDefaultProtocol: 'پروتکل پیش‌فرض:',
      btnImportProxies: 'افزودن و ذخیره‌سازی',
      thStatus: 'وضعیت / پینگ',
      thProtocol: 'پروتکل',
      thHostPort: 'هاست و پورت',
      thCountry: 'کشور و پرچم',
      thAuth: 'احراز هویت',
      thActions: 'عملیات',
      proxyEmptyTitle: 'هنوز هیچ پروکسی افزوده‌ای ثبت نشده است',
      proxyEmptyDesc: 'روی «افزودن پروکسی‌ها» کلیک کنید و لیست خود را به صورت دسته‌جمعی وارد نمایید تا تست سرعت و کشور هوشمند انجام شود.',
      btnClearAll: '🗑 حذف همه پروکسی‌ها',
      close: 'بستن',
      lblSelectFromManager: 'انتخاب از پروکسی‌های ذخیره‌شده:',
      btnManageProxies: '⚡ باز کردن مدیریت پروکسی',
      optCustomProxy: '-- تنظیم دستی مشخصات --',
      testingProgress: 'در حال تست {current} از {total} پروکسی…',
      testCompleted: 'تست همگانی به پایان رسید: {alive} فعال، {dead} ناموفق.',
      noDeadProxies: 'هیچ پروکسی ناموفقی برای پاک‌سازی وجود ندارد.',
      deadProxiesRemoved: '{count} پروکسی قطع و ناموفق حذف شدند.',
      allProxiesCleared: 'تمامی پروکسی‌های ذخیره‌شده حذف شدند.',
      confirmClearProxiesTitle: 'حذف تمامی پروکسی‌ها',
      confirmClearProxiesMsg: 'آیا از حذف کامل تمامی پروکسی‌های ذخیره‌شده اطمینان دارید؟',
      proxiesImported: '{count} پروکسی با موفقیت اضافه شدند.',
      noValidProxiesFound: 'هیچ پروکسی معتبری در متن ورودی یافت نشد.',
      proxyCopied: 'مشخصات پروکسی کپی شد.',
      proxyDeleted: 'پروکسی حذف شد.',
      proxyAutoFilled: 'مشخصات پروکسی انتخاب‌شده جایگذاری شد!'
    }
  };

  function t(k, vars) {
    var dict = I18N[currentLang] || I18N.fa;
    var str = dict[k] || I18N.fa[k] || k;
    if (vars && typeof vars === 'object') {
      for (var p in vars) {
        // Split/join instead of regex replace: avoids regex-injection via the
        // key name AND '$&'-style replacement-pattern injection via the value.
        str = str.split('{' + p + '}').join(String(vars[p]));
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
    selectedTag: null,
    editingId: null,
    downloading: false,
    launching: {},
    stopping: {},
    proxies: [],
    proxyFilterQuery: '',
    isTestingProxies: false
  };

  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (typeof text === 'string') n.textContent = text;
    return n;
  }

  function api() {
    if (!window.api) {
      toast('خارج از محیط Electron اجرا شده است.', 'error');
      return null;
    }
    return window.api;
  }

  function errMsg(err) {
    if (!err) return 'خطای ناشناخته';
    if (typeof err === 'string') return err;
    if (err.message) return err.message;
    try { return JSON.stringify(err); } catch (_) { return 'خطای ناشناخته'; }
  }

  /* ---------- Persian Date & Digits ---------- */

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
      if (min < 60) return min + ' mins ago';
      var h = Math.floor(min / 60);
      if (h < 24) return h + ' hrs ago';
      var days = Math.floor(h / 24);
      if (days < 30) return days + ' days ago';
      return formatFaDateShort(ts);
    }
    if (min < 1) return 'لحظاتی پیش';
    if (min < 60) return toDigits(min) + ' دقیقه پیش';
    var h = Math.floor(min / 60);
    if (h < 24) return toDigits(h) + ' ساعت پیش';
    var days = Math.floor(h / 24);
    if (days < 30) return toDigits(days) + ' روز پیش';
    return formatFaDateShort(ts);
  }

  /* ---------- Toast ---------- */

  function toast(message, type) {
    var container = $('toastContainer');
    if (!container) return;
    var t = el('div', 'toast toast-' + (type || 'info'));
    t.appendChild(el('span', 'toast-dot'));
    t.appendChild(el('span', 'toast-msg', String(message || '')));
    var close = el('button', 'toast-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'بستن');
    close.addEventListener('click', function () { t.remove(); });
    t.appendChild(close);
    container.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.remove(); }, 300);
    }, 4000);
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

    // Re-entrancy guard: opening a second confirm while one is open resolves
    // the previous one as "cancelled" — otherwise both dialogs' listeners
    // stay attached and one click resolves both (e.g. double delete/wipe).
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

  /* ---------- Profile Modal ---------- */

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

  // ======= Google/Gmail Safe Persona Generator =======
  function generateGoogleSafePersona() {
    // OS: Windows 11 or 10 (native host match to avoid font/DirectWrite leaks)
    var osList = ['windows', 'windows10'];
    var os = osList[Math.floor(Math.random() * osList.length)];
    $('fpOs').value = os;

    // High-trust NVIDIA Direct3D11 GPUs (most common on real Windows desktops)
    var safeGpus = ['nvidia-rtx4070', 'nvidia-rtx3060', 'nvidia-rtx4060ti', 'nvidia-rtx3070'];
    $('fpGpu').value = safeGpus[Math.floor(Math.random() * safeGpus.length)];

    // Standard desktop specs
    $('fpResolution').value = '1920x1080';
    $('fpCores').value = '8';
    $('fpMemory').value = '16';

    // Captcha Safe ON, all noise OFF (zero Lying-Canvas risk)
    if ($('fpCaptchaSafe')) $('fpCaptchaSafe').checked = true;
    $('fpCanvasNoise').checked = false;
    $('fpAudioNoise').checked = false;
    $('fpWebglNoise').checked = false;
    $('fpWebrtcProtection').checked = true;
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = true;

    // Sync timezone/language with proxy if proxy has geo data
    var proxyEnabled = $('proxyEnabled');
    if (proxyEnabled && proxyEnabled.checked) {
      var proxyHost = ($('proxyHost') || {}).value;
      if (proxyHost) {
        // Auto-detect from proxy IP after persona set
        handleAutoDetectIp();
        toast('✨ پرسونای امن گوگل/جیمیل تنظیم شد — تایم‌زون از پروکسی هماهنگ می‌شود...', 'success');
        updateHarmonyStatus();
        return;
      }
    }

    // Default to US East timezone
    $('fpTimezone').value = 'America/New_York';
    $('fpLanguage').value = 'en-US';

    toast('✨ پرسونای امن گوگل/جیمیل تنظیم شد — Canvas Noise خاموش، GPU سازگار.', 'success');
    updateHarmonyStatus();
  }

  // ======= Live Harmony Status Checker =======
  function updateHarmonyStatus() {
    var box = $('fpHarmonyBox');
    if (!box) return;

    var iconEl = $('fpHarmonyIcon');
    var titleEl = $('fpHarmonyTitle');
    var descEl = $('fpHarmonyDesc');
    var badgeEl = $('fpHarmonyBadge');

    var warnings = [];
    var os = ($('fpOs') || {}).value || 'windows';
    var gpu = ($('fpGpu') || {}).value || '';

    // Check 1: OS vs GPU vendor consistency
    var isMacOs = os === 'mac';
    var isAppleGpu = gpu.indexOf('apple-') === 0;
    if (isMacOs && !isAppleGpu) {
      warnings.push('سیستم عامل macOS با کارت گرافیک غیر Apple سازگار نیست — فونت‌ها و DirectWrite لو می‌رود.');
    }
    if (!isMacOs && isAppleGpu) {
      warnings.push('کارت گرافیک Apple Silicon فقط روی macOS طبیعی است — روی ویندوز/لینوکس فوراً شناسایی می‌شود.');
    }

    // Check 2: macOS on Windows host = font leak
    if (isMacOs) {
      warnings.push('اجرای macOS روی هاست ویندوز: فونت‌های Segoe UI و Calibri به جای San Francisco لو می‌روند (Silent Flag).');
    }

    // Check 3: Canvas Noise + CaptchaSafe conflict
    var captchaSafe = $('fpCaptchaSafe') ? $('fpCaptchaSafe').checked : true;
    var canvasNoise = $('fpCanvasNoise') ? $('fpCanvasNoise').checked : false;
    if (!captchaSafe && canvasNoise) {
      warnings.push('Canvas Noise بدون CaptchaSafe ممکن است توسط Cloudflare Turnstile شناسایی شود.');
    }

    // Check 4: Timezone vs proxy hint (if proxy has been tested with timezone)
    // This is a soft check based on the form state
    var fpTimezone = ($('fpTimezone') || {}).value || '';
    var fpLanguage = ($('fpLanguage') || {}).value || '';

    // Check language vs timezone basic consistency
    if (fpTimezone.indexOf('Europe/Istanbul') !== -1 && fpLanguage !== 'tr-TR') {
      warnings.push('تایم‌زون ترکیه (استانبول) با زبان ' + fpLanguage + ' هماهنگ نیست — پیشنهاد: tr-TR');
    }
    if (fpTimezone.indexOf('Asia/Tehran') !== -1 && fpLanguage !== 'fa-IR') {
      warnings.push('تایم‌زون ایران (تهران) با زبان ' + fpLanguage + ' هماهنگ نیست — پیشنهاد: fa-IR');
    }
    if (fpTimezone.indexOf('Europe/Berlin') !== -1 && fpLanguage !== 'de-DE' && fpLanguage !== 'en-US') {
      warnings.push('تایم‌زون آلمان (برلین) با زبان ' + fpLanguage + ' ممکن است ناسازگار باشد.');
    }

    if (warnings.length === 0) {
      box.className = 'harmony-status-box harmony-ok';
      if (iconEl) iconEl.textContent = '🛡️';
      if (titleEl) titleEl.textContent = 'هماهنگی مشخصات: کامل و طبیعی ✓';
      if (descEl) descEl.textContent = 'سیستم عامل، کارت گرافیک، تایم‌زون و موتور صوتی بدون هیچ تناقضی تنظیم شده‌اند.';
      if (badgeEl) badgeEl.textContent = 'ایده‌آل برای گوگل و کلودفلر';
    } else {
      box.className = 'harmony-status-box harmony-warn';
      if (iconEl) iconEl.textContent = '⚠️';
      if (titleEl) titleEl.textContent = 'هشدار: ' + warnings.length + ' ناسازگاری شناسایی شد';
      if (descEl) descEl.innerHTML = warnings.map(function (w) { return '• ' + escapeHtml(w); }).join('<br>');
      if (badgeEl) badgeEl.textContent = 'نیاز به اصلاح';
    }
  }

  function handleAutoDetectIp() {
    var a = api();
    if (!a || !a.detectIpInfo) return;
    var btn = $('btnAutoDetectIp');
    if (btn) { btn.disabled = true; btn.textContent = 'در حال استعلام…'; }

    a.detectIpInfo()
      .then(function (res) {
        if (btn) { btn.disabled = false; btn.textContent = '⚡ تنظیم خودکار با آی‌پی'; }
        if (!res || !res.ok) {
          toast('خطا در دریافت اطلاعات آی‌پی: ' + ((res && res.error) || 'ناموفق'), 'error');
          return;
        }
        if (res.timezone) {
          var tzSelect = $('fpTimezone');
          if (tzSelect) {
            var exists = false;
            for (var i = 0; i < tzSelect.options.length; i++) {
              if (tzSelect.options[i].value === res.timezone) {
                exists = true;
                break;
              }
            }
            if (!exists) {
              var opt = document.createElement('option');
              opt.value = res.timezone;
              opt.textContent = res.timezone + ' (' + (res.city || res.country || '') + ')';
              tzSelect.appendChild(opt);
            }
            tzSelect.value = res.timezone;
          }
        }
        if (res.countryCode) {
          var langSelect = $('fpLanguage');
          if (langSelect) {
            if (res.countryCode === 'TR') langSelect.value = 'tr-TR';
            else if (res.countryCode === 'IR') langSelect.value = 'fa-IR';
            else if (res.countryCode === 'DE') langSelect.value = 'de-DE';
            else if (res.countryCode === 'FR') langSelect.value = 'fr-FR';
            else langSelect.value = 'en-US';
          }
        }
        toast('منطقه زمانی با آی‌پی (' + res.ip + ' - ' + (res.city || '') + ' ' + (res.country || '') + ') هماهنگ شد.', 'success');
      })
      .catch(function (err) {
        if (btn) { btn.disabled = false; btn.textContent = '⚡ تنظیم خودکار با آی‌پی'; }
        toast('خطا در ارتباط با سرور استعلام آی‌پی: ' + errMsg(err), 'error');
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
    $('fpLanguage').value = $('fpTimezone').value === 'Europe/Istanbul' ? 'tr-TR' : 'en-US';

    $('fpCaptchaSafe').checked = true;
    $('fpCanvasNoise').checked = true;
    $('fpAudioNoise').checked = true;
    $('fpWebglNoise').checked = true;
    $('fpWebrtcProtection').checked = true;
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = true;

    toast('هویت دیجیتال تصادفی تنظیم شد.', 'info');
  }

  function switchModalTab(tabId) {
    var tabs = document.querySelectorAll('.modal-tab-btn');
    var panes = document.querySelectorAll('#profileForm .tab-pane');
    tabs.forEach(function (btn) {
      var isActive = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    panes.forEach(function (pane) {
      var isActive = pane.id === tabId;
      pane.classList.toggle('active', isActive);
      pane.hidden = !isActive;
    });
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
    var urlInput = $('startupUrl');
    var saveBtn = $('btnSaveProfile');
    var hiddenId = $('editingProfileId');

    state.editingId = mode === 'edit' && profile ? profile.id : null;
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
    if (urlInput) urlInput.value = profile ? (profile.startupUrl || '') : '';
    setSelectedColor((profile && profile.color) || COLORS[Math.floor(Math.random() * COLORS.length)]);

    // Persistence, tags & notes
    var saveCheck = $('profileSaveData');
    if (saveCheck) saveCheck.checked = profile ? (profile.saveData !== false) : true;
    var tagsInput = $('profileTags');
    if (tagsInput) tagsInput.value = (profile && Array.isArray(profile.tags)) ? profile.tags.join('، ') : '';
    var notesInput = $('profileNotes');
    if (notesInput) notesInput.value = (profile && profile.notes) || '';
    var proxyTestBadge = $('proxyTestResult');
    if (proxyTestBadge) {
      proxyTestBadge.hidden = true;
      proxyTestBadge.className = 'proxy-test-badge';
      proxyTestBadge.textContent = '';
    }

    // Fingerprint fields
    var fp = (profile && profile.fingerprint) || {};
    $('fpOs').value = fp.os || 'windows';
    var curRes = (fp.screenWidth && fp.screenHeight) ? (fp.screenWidth + 'x' + fp.screenHeight) : '1920x1080';
    $('fpResolution').value = $('fpResolution').querySelector('option[value="' + curRes + '"]') ? curRes : '1920x1080';

    var curGpuKey = 'nvidia-rtx4070';
    var gpuMatched = false;
    // Pass 1: exact model/renderer match — a vendor-only match must not win
    // over the real GPU, otherwise editing+saving silently swaps the GPU.
    for (var k in GPU_MAP) {
      if (GPU_MAP[k].name === fp.webglGpuName || (fp.webglRenderer && GPU_MAP[k].renderer === fp.webglRenderer)) {
        curGpuKey = k;
        gpuMatched = true;
        break;
      }
    }
    // Pass 2: vendor fallback only when nothing exact matched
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
    $('fpMemory').value = String(fp.deviceMemory || 8);
    $('fpTimezone').value = fp.timezone || 'America/New_York';
    $('fpLanguage').value = fp.language || 'en-US';
    if ($('fpCaptchaSafe')) $('fpCaptchaSafe').checked = fp.captchaSafe !== false;
    $('fpCanvasNoise').checked = fp.canvasNoise !== false;
    $('fpAudioNoise').checked = fp.audioNoise !== false;
    $('fpWebglNoise').checked = fp.webglNoise !== false;
    $('fpWebrtcProtection').checked = fp.webrtcPolicy !== 'default';
    if ($('fpDnsProtection')) $('fpDnsProtection').checked = fp.dnsProtection !== false;

    // Proxy fields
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

    var badge = $('proxyTestResult');
    if (badge) {
      badge.hidden = true;
      badge.className = 'proxy-test-badge';
      badge.textContent = '';
    }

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
    // Reject scheme-like input (e.g. "javascript:alert(1)") before prefixing,
    // so it can never become a bogus "https://javascript:..." URL.
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u) && !/^https?:\/\//i.test(u)) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u;
  }

  function saveProfileFromModal() {
    var a = api();
    if (!a) return;
    var nameInput = $('profileName');
    var urlInput = $('startupUrl');
    var saveBtn = $('btnSaveProfile');
    var name = nameInput ? nameInput.value.trim() : '';
    var startupUrl = urlInput ? normalizeStartupUrl(urlInput.value) : '';

    if (!name) {
      toast(currentLang === 'en' ? 'Please enter profile name.' : 'نام مرورگر را وارد کنید.', 'error');
      if (nameInput) nameInput.focus();
      return;
    }
    if (startupUrl) {
      try {
        var parsed = new URL(startupUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          toast(currentLang === 'en' ? 'Startup URL must start with http:// or https://' : 'آدرس شروع باید با http یا https باشد.', 'error');
          return;
        }
      } catch (_) {
        toast(currentLang === 'en' ? 'Invalid startup URL.' : 'آدرس شروع معتبر نیست.', 'error');
        return;
      }
    }

    // Proxy extraction
    var proxyObj = null;
    var proxyEnabled = $('proxyEnabled').checked;
    if (proxyEnabled) {
      var host = $('proxyHost').value.trim();
      var portStr = $('proxyPort').value.trim();
      var port = parseInt(portStr, 10);
      if (!host) {
        toast(currentLang === 'en' ? 'Please enter proxy host.' : 'آدرس هاست پروکسی را وارد کنید.', 'error');
        $('proxyHost').focus();
        return;
      }
      if (isNaN(port) || port < 1 || port > 65535) {
        toast(currentLang === 'en' ? 'Proxy port must be between 1 and 65535.' : 'پورت پروکسی باید عددی بین ۱ تا ۶۵۵۳۵ باشد.', 'error');
        $('proxyPort').focus();
        return;
      }
      proxyObj = {
        enabled: true,
        type: $('proxyType').value,
        host: host,
        port: port,
        username: $('proxyUser').value.trim(),
        password: $('proxyPass').value.trim()
      };
    }

    // Fingerprint extraction
    var resParts = ($('fpResolution').value || '1920x1080').split('x');
    var screenWidth = parseInt(resParts[0], 10) || 1920;
    var screenHeight = parseInt(resParts[1], 10) || 1080;
    var gpuKey = $('fpGpu').value || 'nvidia-rtx4070';
    var gpuInfo = GPU_MAP[gpuKey] || GPU_MAP['nvidia-rtx4070'];
    var os = $('fpOs').value || 'windows';

    var platform = 'Win32';
    var userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
    if (os === 'mac') {
      platform = 'MacIntel';
      userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
    } else if (os === 'linux') {
      platform = 'Linux x86_64';
      userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
    } else if (os === 'windows10') {
      platform = 'Win32';
      userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
    }

    var timezone = $('fpTimezone').value || 'America/New_York';
    var language = $('fpLanguage').value || 'en-US';
    var captchaSafe = $('fpCaptchaSafe') ? $('fpCaptchaSafe').checked : true;

    var fingerprintObj = {
      os: os,
      platform: platform,
      userAgent: userAgent,
      screenWidth: screenWidth,
      screenHeight: screenHeight,
      webglVendor: gpuInfo.vendor,
      webglRenderer: gpuInfo.renderer,
      webglGpuName: gpuInfo.name,
      hardwareConcurrency: parseInt($('fpCores').value, 10) || 8,
      deviceMemory: parseInt($('fpMemory').value, 10) || 8,
      canvasNoise: $('fpCanvasNoise').checked,
      audioNoise: $('fpAudioNoise').checked,
      webglNoise: $('fpWebglNoise').checked,
      captchaSafe: captchaSafe,
      webrtcPolicy: $('fpWebrtcProtection').checked ? 'disable_non_proxied_udp' : 'default',
      dnsProtection: $('fpDnsProtection') ? $('fpDnsProtection').checked : true,
      timezone: timezone,
      language: language,
      seed: Math.floor(Math.random() * 900000) + 100000
    };

    var saveData = $('profileSaveData') ? $('profileSaveData').checked : true;
    var tagsRaw = $('profileTags') ? $('profileTags').value : '';
    var tags = tagsRaw.split(/[,،]/).map(function (t) { return t.trim(); }).filter(Boolean);
    var notes = $('profileNotes') ? $('profileNotes').value.trim() : '';

    var payload = {
      name: name,
      color: selectedColor(),
      startupUrl: startupUrl,
      saveData: saveData,
      tags: tags,
      notes: notes,
      proxy: proxyObj,
      fingerprint: fingerprintObj
    };

    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'در حال ذخیره…'; }
    var done = function () {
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
            toast('مرورگر پیدا نشد.', 'error');
            return loadProfiles();
          }
          closeProfileModal();
          toast('تغییرات با موفقیت ذخیره شد.', 'success');
          return loadProfiles();
        })
        .catch(function (err) {
          done();
          toast('خطا در ذخیره تغییرات: ' + errMsg(err), 'error');
        });
    } else {
      a.createProfile(payload)
        .then(function (created) {
          done();
          if (!created) {
            toast('ساخت مرورگر ناموفق بود.', 'error');
            return;
          }
          closeProfileModal();
          toast('مرورگر جدید با هویت اختصاصی ساخته شد.', 'success');
          return loadProfiles();
        })
        .catch(function (err) {
          done();
          toast('خطا در ساخت مرورگر: ' + errMsg(err), 'error');
        });
    }
  }

  /* ---------- Data Loading ---------- */

  function loadProfiles() {
    var a = api();
    if (!a) return Promise.resolve();
    return a.listProfiles()
      .then(function (list) {
        state.profiles = Array.isArray(list) ? list : [];
        renderTagsFilterBar();
        return refreshActiveWindows().then(renderProfiles);
      })
      .catch(function (err) {
        toast('خطا در بارگذاری فهرست: ' + errMsg(err), 'error');
        state.profiles = [];
        renderTagsFilterBar();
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

  /* ---------- Rendering ---------- */

  function filteredProfiles() {
    var q = state.query.trim().toLowerCase();
    var selTag = state.selectedTag;
    return state.profiles.filter(function (p) {
      if (selTag) {
        if (!Array.isArray(p.tags) || p.tags.indexOf(selTag) === -1) {
          return false;
        }
      }
      if (!q) return true;
      var matchName = String(p.name || '').toLowerCase().includes(q);
      var matchGpu = p.fingerprint && String(p.fingerprint.webglGpuName || '').toLowerCase().includes(q);
      var matchOs = p.fingerprint && String(p.fingerprint.os || '').toLowerCase().includes(q);
      var matchTags = Array.isArray(p.tags) && p.tags.some(function (t) { return String(t || '').toLowerCase().includes(q); });
      var matchNotes = String(p.notes || '').toLowerCase().includes(q);
      return matchName || matchGpu || matchOs || matchTags || matchNotes;
    });
  }

  function renderTagsFilterBar() {
    var bar = $('tagsFilterBar');
    var listEl = $('tagsFilterList');
    if (!bar || !listEl) return;

    var tagCounts = {};
    state.profiles.forEach(function (p) {
      if (Array.isArray(p.tags)) {
        p.tags.forEach(function (t) {
          var trimmed = String(t || '').trim();
          if (trimmed) tagCounts[trimmed] = (tagCounts[trimmed] || 0) + 1;
        });
      }
    });

    var tags = Object.keys(tagCounts).sort();
    if (tags.length === 0) {
      bar.hidden = true;
      listEl.innerHTML = '';
      state.selectedTag = null;
      return;
    }
    // Drop a stale selection: if the selected tag no longer exists on any
    // profile, reset it so the grid isn't silently filtered to empty.
    if (state.selectedTag && tagCounts[state.selectedTag] == null) {
      state.selectedTag = null;
    }

    bar.hidden = false;
    listEl.innerHTML = '';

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

  function buildNewCard() {
    var card = el('button', 'card new-card');
    card.type = 'button';
    card.title = t('newCardTitle');
    card.appendChild(el('span', 'new-plus', '＋'));
    card.appendChild(el('span', 'new-title', t('newCardTitle')));
    card.appendChild(el('span', 'new-desc', t('newCardDesc')));
    card.addEventListener('click', function () { openProfileModal('create', null); });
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

    var dot = card.querySelector('.color-dot');
    if (dot) dot.style.background = p.color || '#4f8cff';
    var nameEl = card.querySelector('.profile-name');
    if (nameEl) { nameEl.textContent = p.name || (currentLang === 'en' ? 'Untitled' : 'بدون نام'); nameEl.title = p.name || ''; }

    var isRunning = state.activeIds.indexOf(p.id) !== -1;
    var badge = card.querySelector('[data-active-badge]');
    if (badge) {
      badge.hidden = !isRunning;
      var count = state.activeCounts[p.id] || 1;
      if (currentLang === 'en') {
        badge.textContent = count > 1 ? ('● Active (' + count + ')') : '● Active';
      } else {
        badge.textContent = count > 1 ? ('● فعال (' + toFaDigits(count) + ')') : '● فعال';
      }
    }

    // Tags
    var tagsContainer = card.querySelector('[data-card-tags]');
    if (tagsContainer) {
      tagsContainer.innerHTML = '';
      if (Array.isArray(p.tags) && p.tags.length > 0) {
        tagsContainer.hidden = false;
        p.tags.forEach(function (tag) {
          var tPill = el('span', 'tag-pill', '#' + tag);
          tPill.addEventListener('click', function (e) {
            e.stopPropagation();
            state.selectedTag = (state.selectedTag === tag) ? null : tag;
            renderTagsFilterBar();
            renderProfiles();
          });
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
      var osFa = fp.os === 'mac' ? '💻 macOS' : (fp.os === 'linux' ? '💻 Linux' : (fp.os === 'windows10' ? (currentLang === 'en' ? '💻 Windows 10' : '💻 ویندوز ۱۰') : (currentLang === 'en' ? '💻 Windows 11' : '💻 ویندوز ۱۱')));
      osChip.textContent = osFa;
    }

    var tzChip = card.querySelector('[data-chip="tz"]');
    if (tzChip) {
      var tzName = fp.timezone || 'Europe/Berlin';
      var shortTz = tzName.replace(/^.*\//, '');
      tzChip.textContent = '🌍 ' + shortTz;
      tzChip.title = tzName;
    }

    var gpuChip = card.querySelector('[data-chip="gpu"]');
    if (gpuChip) {
      var gName = fp.webglGpuName || 'RTX 4070';
      gpuChip.textContent = '🎮 ' + gName;
      gpuChip.title = fp.webglRenderer || gName;
    }

    var hwChip = card.querySelector('[data-chip="hw"]');
    if (hwChip) {
      var cores = fp.hardwareConcurrency || 8;
      var ram = fp.deviceMemory || 8;
      hwChip.textContent = '⚡ ' + toDigits(cores) + ' ' + (currentLang === 'en' ? 'Cores' : 'هسته') + ' / ' + toDigits(ram) + 'GB';
    }

    var modeChip = card.querySelector('[data-chip="mode"]');
    if (modeChip) {
      var isPersist = p.saveData !== false;
      modeChip.textContent = isPersist ? t('persistentChip') : t('ephemeralChip');
      modeChip.className = 'chip chip-mode ' + (isPersist ? 'chip-persistent' : 'chip-ephemeral');
    }

    var proxyChip = card.querySelector('[data-chip="proxy"]');
    if (proxyChip) {
      if (p.proxy && p.proxy.enabled && p.proxy.host) {
        proxyChip.hidden = false;
        proxyChip.textContent = (currentLang === 'en' ? '🌐 Proxy: ' : '🌐 پروکسی: ') + p.proxy.host + ':' + p.proxy.port;
      } else {
        proxyChip.hidden = true;
      }
    }

    var notesEl = card.querySelector('[data-card-notes]');
    if (notesEl) {
      if (p.notes && p.notes.trim()) {
        notesEl.hidden = false;
        notesEl.textContent = '📝 ' + p.notes.trim();
        notesEl.title = p.notes.trim();
      } else {
        notesEl.hidden = true;
      }
    }

    var urlEl = card.querySelector('.startup-url');
    if (urlEl) {
      if (p.startupUrl) {
        urlEl.textContent = p.startupUrl;
        urlEl.title = p.startupUrl;
        urlEl.hidden = false;
      } else {
        urlEl.hidden = true;
      }
    }

    var meta = card.querySelector('.last-launched');
    if (meta) {
      meta.textContent = t('lastLaunched') + ': ' + timeAgoFa(p.lastLaunched);
      meta.title = formatFaDate(p.lastLaunched);
    }

    var isLaunching = !!state.launching[p.id];
    var isStopping = !!state.stopping[p.id];

    var launchBtn = card.querySelector('button[data-action="launch"]');
    var stopBtn = card.querySelector('button[data-action="stop"]');

    if (launchBtn && stopBtn) {
      if (isRunning) {
        launchBtn.hidden = true;
        stopBtn.hidden = false;
        stopBtn.disabled = isStopping;
        stopBtn.innerHTML = '⏹ <span data-i18n="stopBtn">' + (isStopping ? t('stopping') : t('stopBtn')) + '</span>';
        stopBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          handleStop(p.id);
        });
      } else {
        stopBtn.hidden = true;
        launchBtn.hidden = false;
        launchBtn.disabled = isLaunching;
        launchBtn.innerHTML = '▶ <span data-i18n="launchBtn">' + (isLaunching ? t('launching') : t('launchBtn')) + '</span>';
        launchBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          handleLaunch(p.id);
        });
      }
    }

    var menuBtn = card.querySelector('[data-action="toggle-menu"]');
    var menuDropdown = card.querySelector('.card-menu-dropdown');
    if (menuBtn && menuDropdown) {
      menuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var wasHidden = menuDropdown.hidden;
        closeAllDropdowns();
        menuDropdown.hidden = !wasHidden;
      });
    }

    card.querySelectorAll('button[data-action]').forEach(function (btn) {
      var action = btn.getAttribute('data-action');
      if (action === 'clone') {
        var spanClone = btn.querySelector('span');
        if (spanClone) spanClone.textContent = t('menuClone');
        else btn.textContent = t('cloneBtn');
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          closeAllDropdowns();
          handleClone(p.id);
        });
      } else if (action === 'edit') {
        btn.title = t('editBtn');
        var spanEdit = btn.querySelector('span');
        if (spanEdit) spanEdit.textContent = t('editBtn');
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          closeAllDropdowns();
          openProfileModal('edit', p);
        });
      } else if (action === 'randomize') {
        var spanRand = btn.querySelector('span');
        if (spanRand) spanRand.textContent = t('menuRandomize');
        else btn.textContent = t('randomizeBtn');
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          closeAllDropdowns();
          handleRandomize(p.id);
        });
      } else if (action === 'wipe') {
        var spanWipe = btn.querySelector('span');
        if (spanWipe) spanWipe.textContent = t('menuWipe');
        else btn.textContent = t('wipeBtn');
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          closeAllDropdowns();
          handleWipe(p.id);
        });
      } else if (action === 'delete') {
        var spanDel = btn.querySelector('span');
        if (spanDel) spanDel.textContent = t('menuDelete');
        else if (!btn.classList.contains('card-top-delete')) btn.textContent = t('deleteBtn');
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          closeAllDropdowns();
          handleDelete(p.id);
        });
      }
    });

    return card;
  }

  function renderProfiles() {
    var grid = $('profileGrid');
    var empty = $('emptyState');
    var noRes = $('noResults');
    var countEl = $('profilesCount');
    var activeCount = $('activeCount');
    if (!grid) return;

    grid.innerHTML = '';

    var list = filteredProfiles().slice().sort(function (a, b) {
      return (b.lastLaunched || b.createdAt || 0) - (a.lastLaunched || a.createdAt || 0);
    });

    if (countEl) {
      countEl.textContent = state.profiles.length === 0
        ? ''
        : toDigits(state.profiles.length) + ' ' + (currentLang === 'en' ? 'Profiles' : 'مرورگر ثبت‌شده');
    }
    if (activeCount) activeCount.textContent = toDigits(state.activeIds.length);

    var isSearching = state.query.trim().length > 0;

    if (state.profiles.length === 0 && !isSearching) {
      if (empty) empty.hidden = false;
      if (noRes) noRes.hidden = true;
      grid.appendChild(buildNewCard());
      return;
    }
    if (empty) empty.hidden = true;

    if (list.length === 0 && isSearching) {
      if (noRes) noRes.hidden = false;
      return;
    }
    if (noRes) noRes.hidden = true;

    list.forEach(function (p) { grid.appendChild(buildProfileCard(p)); });
    grid.appendChild(buildNewCard());
  }

  /* ---------- Chromium Status + Download ---------- */

  function renderChromiumStatus() {
    var badge = $('chromiumStatus');
    var dlBtn = $('btnDownloadChromium');
    var s = state.chromium || {};
    var pathEl = $('chromiumPath');
    var isEn = currentLang === 'en';

    if (pathEl) {
      pathEl.textContent = s.found ? 'jozmoz' : (isEn ? 'Not Found' : 'یافت نشد');
      pathEl.title = 'jozmoz Engine';
    }

    if (badge) {
      badge.classList.remove('status-ok', 'status-warn', 'status-info', 'status-checking');
      if (s.found) {
        badge.classList.add('status-ok');
        badge.textContent = t('engineReady');
        badge.title = 'jozmoz Engine Ready';
      } else {
        badge.classList.add('status-warn');
        badge.textContent = t('engineNotFound');
        badge.title = isEn ? 'Dedicated browser engine not installed — download required' : 'موتور اختصاصی مرورگر نصب نیست — دانلود اجباری است';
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
    if (pct) pct.textContent = (currentLang === 'en' ? String(Math.round(p)) : toFaDigits(Math.round(p))) + '٪';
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
        ? ('Downloading browser engine… ' + pct + '%')
        : ('در حال دانلود کرومیوم… ' + toFaDigits(pct) + '٪');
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
    toast(isEn ? 'Browser engine download started.' : 'دانلود نسخه کرومیوم آغاز شد.', 'info');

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
          toast(isEn ? 'Browser engine installed successfully.' : 'کرومیوم با موفقیت نصب شد.', 'success');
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
        toast((isEn ? 'Download error: ' : 'خطا در دانلود کرومیوم: ') + errMsg(err), 'error');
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
          toast(currentLang === 'en' ? 'Browser launched in isolated environment.' : 'مرورگر با موفقیت در محیط امن و بدون داده اجرا شد.', 'success');
          return loadProfiles();
        }
        if (res && res.error === 'NO_BROWSER') {
          // Inform only — never start a multi-hundred-MB engine download the
          // user did not ask for. The Download button is visible in the UI.
          toast(currentLang === 'en' ? 'Dedicated browser engine is required. Please download it first from the header.' : 'دانلود موتور مرورگر اجباری است. ابتدا آن را از بخش بالای صفحه دانلود نمایید.', 'error');
          renderProfiles();
          refreshChromiumStatus();
          return;
        }
        if (res && res.error === 'ALREADY_RUNNING') {
          toast(currentLang === 'en' ? 'This profile is already running.' : 'این مرورگر در حال حاضر در حال اجرا است.', 'error');
          renderProfiles();
          refreshActiveWindows();
          return;
        }
        renderProfiles();
        toast((currentLang === 'en' ? 'Launch failed: ' : 'اجرا ناموفق بود: ') + errMsg(res && res.error), 'error');
      })
      .catch(function (err) {
        delete state.launching[id];
        renderProfiles();
        toast('خطا در اجرا: ' + errMsg(err), 'error');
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
        toast('مرورگر متوقف شد و نشست آن منهدم گردید.', 'info');
        return refreshActiveWindows().then(renderProfiles);
      })
      .catch(function (err) {
        delete state.stopping[id];
        renderProfiles(); // release the "Stopping…" disabled button state
        toast('خطا در توقف مرورگر: ' + errMsg(err), 'error');
      });
  }

  function handleRandomize(id) {
    var a = api();
    if (!a) return;
    a.randomizeFingerprint(id)
      .then(function (updated) {
        if (updated) {
          toast('هویت دیجیتال تصادفی جدید با موفقیت اعمال شد.', 'success');
          return loadProfiles();
        }
        toast(currentLang === 'en' ? 'Randomization failed.' : 'تغییر هویت ناموفق بود.', 'error');
      })
      .catch(function (err) {
        toast('خطا در تغییر هویت: ' + errMsg(err), 'error');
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
          toast(currentLang === 'en' ? 'Profile data wiped successfully.' : 'تمامی فایل‌ها و نشست‌های مرورگر با موفقیت پاک‌سازی شدند.', 'success');
          return refreshActiveWindows().then(renderProfiles);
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
          toast(currentLang === 'en' ? 'All sessions and data wiped successfully.' : 'تمامی نشست‌ها متوقف و کلیه داده‌های موقت منهدم گردیدند.', 'success');
          return refreshActiveWindows().then(renderProfiles);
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
    var a = api();
    if (!a || !a.cloneProfile) return;
    a.cloneProfile(id)
      .then(function (cloned) {
        if (cloned) {
          toast('مرورگر با هویت و اثرانگشت تصادفی جدید با موفقیت تکثیر شد.', 'success');
          return loadProfiles();
        }
        toast(currentLang === 'en' ? 'Clone failed (profile missing or limit reached).' : 'تکثیر ناموفق بود (مرورگر یافت نشد یا به سقف تعداد رسیده‌اید).', 'error');
      })
      .catch(function (err) {
        toast('خطا در تکثیر مرورگر: ' + errMsg(err), 'error');
      });
  }

  function handleTestProxy() {
    var a = api();
    if (!a || !a.testProxy) return;
    var host = $('proxyHost').value.trim();
    var port = parseInt($('proxyPort').value.trim(), 10);
    var badge = $('proxyTestResult');
    var btn = $('btnTestProxy');

    if (!host || isNaN(port)) {
      toast('ابتدا آدرس سرور (هاست) و پورت پروکسی را وارد کنید.', 'error');
      return;
    }

    var proxyObj = {
      type: $('proxyType').value,
      host: host,
      port: port,
      username: $('proxyUser').value.trim(),
      password: $('proxyPass').value.trim()
    };

    if (btn) { btn.disabled = true; btn.textContent = currentLang === 'en' ? '⏳ Testing ping…' : '⏳ در حال تست پینگ…'; }
    if (badge) {
      badge.hidden = false;
      badge.className = 'proxy-test-badge checking';
      badge.textContent = currentLang === 'en' ? 'Testing ping…' : 'در حال تست پینگ…';
    }

    a.testProxy(proxyObj)
      .then(function (res) {
        if (btn) { btn.disabled = false; btn.textContent = t('btnTestProxy'); }
        if (!badge) return;
        if (res && res.ok) {
          badge.className = 'proxy-test-badge success';
          var latStr = currentLang === 'en' ? String(res.latencyMs || 0) : toFaDigits(res.latencyMs || 0);
          var txt = (res.flag ? res.flag + ' ' : '') + (currentLang === 'en' ? '✓ Connected (' : '✓ متصل (') + latStr + 'ms)';
          if (res.country) txt += ' • ' + res.country;
          badge.textContent = txt;
          toast(currentLang === 'en' ? ('Proxy is active (' + (res.latencyMs || 0) + 'ms).') : ('پروکسی فعال است (' + (res.latencyMs || 0) + 'ms).'), 'success');
        } else {
          badge.className = 'proxy-test-badge error';
          badge.textContent = (currentLang === 'en' ? '✕ Failed (' : '✕ ناموفق (') + (res && res.error ? res.error : (currentLang === 'en' ? 'No response' : 'عدم پاسخ')) + ')';
          toast((currentLang === 'en' ? 'Proxy connection failed: ' : 'اتصال به پروکسی ناموفق بود: ') + (res && res.error ? res.error : (currentLang === 'en' ? 'Timeout' : 'تایم‌اوت')), 'error');
        }
      })
      .catch(function (err) {
        if (btn) { btn.disabled = false; btn.textContent = t('btnTestProxy'); }
        if (badge) {
          badge.className = 'proxy-test-badge error';
          badge.textContent = currentLang === 'en' ? '✕ Network error' : '✕ خطای شبکه';
        }
        toast((currentLang === 'en' ? 'Proxy check error: ' : 'خطا در بررسی پروکسی: ') + errMsg(err), 'error');
      });
  }

  function handleOpenDataFolder() {
    var a = api();
    if (!a) return;
    try {
      a.openDataFolder();
    } catch (err) {
      toast('خطا در باز کردن پوشه: ' + errMsg(err), 'error');
    }
  }

  /* ---------- Proxy Manager Logic ---------- */

  function loadProxiesList() {
    var a = api();
    if (!a || typeof a.listProxies !== 'function') return Promise.resolve([]);
    return a.listProxies().then(function (list) {
      state.proxies = Array.isArray(list) ? list : [];
      updateProxyCounters();
      populateProfileProxyPicker();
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
    picker.innerHTML = '';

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
      opt.textContent = flag + ' ' + (p.type || 'http').toUpperCase() + ' - ' + p.host + ':' + p.port + ' (' + pingText + countryText + ')';
      picker.appendChild(opt);
    });

    picker.value = currentVal;
  }

  function parseBulkProxies(rawText, defaultType) {
    if (!rawText || typeof rawText !== 'string') return [];
    var lines = rawText.split(/\r?\n/);
    var defType = (defaultType === 'socks5' ? 'socks5' : 'http');
    var parsed = [];

    lines.forEach(function (line) {
      var l = line.trim();
      if (!l || l.startsWith('#') || l.startsWith('//')) return;

      var type = defType;
      if (/^socks5?:\/\//i.test(l)) {
        type = 'socks5';
        l = l.replace(/^socks5?:\/\//i, '').trim();
      } else if (/^https?:\/\//i.test(l)) {
        type = 'http';
        l = l.replace(/^https?:\/\//i, '').trim();
      }

      var host = '';
      var port = 0;
      var user = '';
      var pass = '';

      if (l.includes('@') && /@[a-zA-Z0-9.\-_[\]]+:\d+(\/.*)?$/.test(l)) {
        var lastAt = l.lastIndexOf('@');
        var authPart = l.slice(0, lastAt);
        var hostPart = l.slice(lastAt + 1);

        if (authPart.includes(':')) {
          var uParts = authPart.split(':');
          user = uParts[0];
          pass = uParts.slice(1).join(':');
        } else {
          user = authPart;
        }

        var hpParts = hostPart.split(':');
        host = hpParts[0].split('/')[0].trim();
        port = parseInt(hpParts[1] ? hpParts[1].split('/')[0].trim() : '', 10);
      } else {
        var parts = l.split(/[:|\t]/);
        if (parts.length >= 2) {
          var p1Num = parseInt(parts[1], 10);
          var p3Num = parts[3] ? parseInt(parts[3], 10) : NaN;

          if (!isNaN(p1Num) && p1Num >= 1 && p1Num <= 65535) {
            host = parts[0].split('/')[0].trim();
            port = p1Num;
            if (parts[2]) user = parts[2].trim();
            if (parts.length >= 4) pass = parts.slice(3).join(':').trim();
          } else if (!isNaN(p3Num) && p3Num >= 1 && p3Num <= 65535) {
            user = parts[0].trim();
            pass = parts[1].trim();
            host = parts[2].split('/')[0].trim();
            port = p3Num;
          }
        }
      }

      if (host && Number.isInteger(port) && port >= 1 && port <= 65535) {
        parsed.push({
          id: 'prx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
          type: type,
          host: host,
          port: port,
          username: user || '',
          password: pass || '',
          latencyMs: null,
          status: 'untested',
          country: '',
          countryCode: '',
          flag: '🌐',
          lastTested: null
        });
      }
    });

    return parsed;
  }

  function testSingleProxyItem(proxy) {
    var a = api();
    if (!a || typeof a.testProxyItem !== 'function') return Promise.resolve({ ok: false, error: 'API unavailable' });
    proxy.status = 'testing';
    renderProxyRow(proxy);

    // Watchdog: if the main process never answers, don't wedge the batch
    // queue forever — settle as a failed test after 25s.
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
        proxy.lastTested = Date.now();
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
      if (progressText) progressText.textContent = t('testingProgress', { current: String(completed), total: String(total) });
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
    var dead = state.proxies.filter(function (p) { return p.status === 'dead'; });
    if (!dead.length) {
      toast(t('noDeadProxies'), 'info');
      return;
    }
    var count = dead.length;
    state.proxies = state.proxies.filter(function (p) { return p.status !== 'dead'; });
    saveProxiesList();
    renderProxyTable();
    toast(t('deadProxiesRemoved', { count: toFaDigits(count) }), 'success');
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
        (p.host && p.host.toLowerCase().includes(q)) ||
        String(p.port).includes(q) ||
        (p.country && p.country.toLowerCase().includes(q)) ||
        (p.countryCode && p.countryCode.toLowerCase().includes(q)) ||
        (p.type && p.type.toLowerCase().includes(q))
      );
    });
  }

  function renderProxyRow(p) {
    var tr = $('proxy-row-' + p.id);
    if (!tr) return;

    var statusCell = tr.querySelector('.cell-status');
    if (statusCell) {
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
      var safeBadgeClass = ['ping-fast', 'ping-med', 'ping-slow', 'ping-dead', 'ping-testing'].includes(badgeClass) ? badgeClass : 'ping-untested';
      statusCell.innerHTML = '<span class="ping-badge ' + safeBadgeClass + '">' + escapeHtml(text) + '</span>';
    }

    var countryCell = tr.querySelector('.cell-country');
    if (countryCell) {
      var flag = p.flag || '🌐';
      var countryName = p.country || (p.status === 'alive' ? 'Unknown' : '—');
      countryCell.innerHTML = '<div class="country-cell"><span class="country-flag">' + escapeHtml(flag) + '</span><span class="country-name" title="' + escapeHtml(countryName) + '">' + escapeHtml(countryName) + '</span></div>';
    }
  }

  function renderProxyTable() {
    var tbody = $('proxyTableBody');
    var emptyEl = $('proxyEmptyState');
    if (!tbody) return;

    var list = getFilteredProxies();
    if (!state.proxies.length) {
      tbody.innerHTML = '';
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    tbody.innerHTML = '';
    list.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.id = 'proxy-row-' + p.id;

      // Status / Ping cell
      var tdStatus = document.createElement('td');
      tdStatus.className = 'cell-status';
      var badgeClass = 'ping-untested';
      var statusText = currentLang === 'en' ? 'Untested' : 'تست نشده';
      if (p.status === 'testing') {
        badgeClass = 'ping-testing';
        statusText = '⚡ ' + (currentLang === 'en' ? 'Testing...' : 'در حال تست...');
      } else if (p.status === 'alive' && typeof p.latencyMs === 'number') {
        if (p.latencyMs < 300) badgeClass = 'ping-fast';
        else if (p.latencyMs < 700) badgeClass = 'ping-med';
        else badgeClass = 'ping-slow';
        statusText = toFaDigits(p.latencyMs) + ' ms';
      } else if (p.status === 'dead') {
        badgeClass = 'ping-dead';
        statusText = currentLang === 'en' ? 'Dead / Error' : 'قطع / خطا';
      }
      var safeBadgeClass = ['ping-fast', 'ping-med', 'ping-slow', 'ping-dead', 'ping-testing'].includes(badgeClass) ? badgeClass : 'ping-untested';
      tdStatus.innerHTML = '<span class="ping-badge ' + safeBadgeClass + '">' + escapeHtml(statusText) + '</span>';
      tr.appendChild(tdStatus);

      // Protocol cell
      var tdProto = document.createElement('td');
      var isSocks = p.type === 'socks5';
      tdProto.innerHTML = '<span class="proto-badge ' + (isSocks ? 'proto-socks5' : 'proto-http') + '">' + escapeHtml((p.type || 'http').toUpperCase()) + '</span>';
      tr.appendChild(tdProto);

      // Host & Port cell
      var tdHost = document.createElement('td');
      tdHost.dir = 'ltr';
      tdHost.style.textAlign = 'start';
      tdHost.innerHTML = '<strong class="mono" style="font-size: 13px; color: #f1f5f9;">' + escapeHtml(p.host) + '</strong><span style="color: var(--text-muted);">:' + escapeHtml(p.port) + '</span>';
      tr.appendChild(tdHost);

      // Country cell
      var tdCountry = document.createElement('td');
      tdCountry.className = 'cell-country';
      var flag = p.flag || '🌐';
      var countryName = p.country || (p.status === 'alive' ? 'Unknown' : '—');
      tdCountry.innerHTML = '<div class="country-cell"><span class="country-flag">' + escapeHtml(flag) + '</span><span class="country-name" title="' + escapeHtml(countryName) + '">' + escapeHtml(countryName) + '</span></div>';
      tr.appendChild(tdCountry);

      // Auth cell
      var tdAuth = document.createElement('td');
      var hasAuth = !!(p.username || p.password);
      tdAuth.innerHTML = hasAuth ? '<span class="proxy-auth-badge has-auth">🔒 ' + escapeHtml(p.username || 'User') + '</span>' : '<span class="proxy-auth-badge">No Auth</span>';
      tr.appendChild(tdAuth);

      // Actions cell
      var tdActions = document.createElement('td');
      tdActions.className = 'proxy-actions-cell';
      tdActions.innerHTML =
        '<button type="button" class="btn-table-icon" data-prx-action="test" data-prx-id="' + escapeHtml(p.id) + '" title="Test Ping">⚡</button>' +
        '<button type="button" class="btn-table-icon" data-prx-action="copy" data-prx-id="' + escapeHtml(p.id) + '" title="Copy">📋</button>' +
        '<button type="button" class="btn-table-icon btn-table-danger" data-prx-action="delete" data-prx-id="' + escapeHtml(p.id) + '" title="Delete">🗑</button>';
      tr.appendChild(tdActions);

      tbody.appendChild(tr);
    });
  }

  function handleImportBulkProxies() {
    var area = $('proxyBulkInput');
    var defType = $('bulkDefaultType') ? $('bulkDefaultType').value : 'http';
    var text = area ? area.value.trim() : '';

    if (!text) {
      toast(currentLang === 'en' ? 'Please paste your proxy list.' : 'لطفاً لیست پروکسی‌ها را وارد نمایید.', 'error');
      if (area) area.focus();
      return;
    }

    var parsed = parseBulkProxies(text, defType);
    if (!parsed.length) {
      toast(t('noValidProxiesFound'), 'error');
      return;
    }

    var addedCount = 0;
    parsed.forEach(function (p) {
      var exists = state.proxies.some(function (x) {
        return x.host.toLowerCase() === p.host.toLowerCase() && String(x.port) === String(p.port);
      });
      if (!exists) {
        state.proxies.push(p);
        addedCount++;
      }
    });

    saveProxiesList();
    renderProxyTable();
    if (area) area.value = '';
    var bulkSec = $('proxyBulkImportSection');
    if (bulkSec) bulkSec.hidden = true;

    toast(t('proxiesImported', { count: toFaDigits(addedCount) }), 'success');
  }

  function openProxyManagerModal() {
    var modal = $('proxyManagerModal');
    if (modal) {
      showOverlay(modal);
      renderProxyTable();
      updateProxyCounters();
    }
  }

  function closeProxyManagerModal() {
    var modal = $('proxyManagerModal');
    if (modal) hideOverlay(modal);
  }

  /* ---------- Events & Setup ---------- */

  /* ---------- Internationalization (i18n) ---------- */

  function applyLanguage(lang) {
    currentLang = lang || 'en';
    localStorage.setItem('app_lang', currentLang);
    document.documentElement.dir = (currentLang === 'fa' ? 'rtl' : 'ltr');
    document.documentElement.lang = currentLang;

    var btnToggle = $('btnLangToggle');
    if (btnToggle) btnToggle.textContent = (currentLang === 'fa' ? '🌐 English' : '🌐 فارسی');

    // Dynamic data-i18n translation
    var translatables = document.querySelectorAll('[data-i18n]');
    translatables.forEach(function (node) {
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
      var groups = gpuSel.querySelectorAll('optgroup');
      groups.forEach(function (g) {
        var grp = g.getAttribute('data-group');
        if (grp === 'nvidia') g.label = currentLang === 'en' ? 'NVIDIA GeForce (RTX 40 & 30 Series)' : 'NVIDIA GeForce (سری ۴۰ و ۳۰)';
        else if (grp === 'amd') g.label = currentLang === 'en' ? 'AMD Radeon (RX 7000 & 6000 Series)' : 'AMD Radeon (سری RX 7000 و 6000)';
        else if (grp === 'intel') g.label = currentLang === 'en' ? 'Intel Graphics (Arc, Iris, UHD)' : 'Intel Graphics (Arc & Iris & UHD)';
        else if (grp === 'apple') g.label = currentLang === 'en' ? 'Apple Silicon (M3, M2, M1)' : 'Apple Silicon (macOS)';
      });
    }

    renderChromiumStatus();
    renderTagsFilterBar();
    renderProfiles();
  }

  function toggleLanguage() {
    applyLanguage(currentLang === 'fa' ? 'en' : 'fa');
  }

  function bindEvents() {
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

    var btnRandom = $('btnSmartRandomize');
    if (btnRandom) btnRandom.addEventListener('click', function () {
      randomizeFormFingerprint();
      updateHarmonyStatus();
    });

    var btnAutoIp = $('btnAutoDetectIp');
    if (btnAutoIp) btnAutoIp.addEventListener('click', handleAutoDetectIp);

    var btnGoogleSafe = $('btnGoogleSafePersona');
    if (btnGoogleSafe) btnGoogleSafe.addEventListener('click', generateGoogleSafePersona);

    var fpOsSelect = $('fpOs');
    if (fpOsSelect) {
      fpOsSelect.addEventListener('change', function () {
        var selectedOs = fpOsSelect.value;
        var gpuEl = $('fpGpu');
        if (!gpuEl) return;
        var curGpu = gpuEl.value || '';
        var isMacGpu = curGpu.indexOf('apple-') === 0;
        if (selectedOs === 'mac' && !isMacGpu) {
          gpuEl.value = 'apple-m3';
        } else if (selectedOs !== 'mac' && isMacGpu) {
          gpuEl.value = 'nvidia-rtx4070';
        }
        updateHarmonyStatus();
      });
    }

    // Bind harmony status updates on all fingerprint field changes
    var harmonyFields = ['fpGpu', 'fpTimezone', 'fpLanguage', 'fpCores', 'fpMemory', 'fpResolution'];
    harmonyFields.forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('change', updateHarmonyStatus);
    });
    var harmonyChecks = ['fpCaptchaSafe', 'fpCanvasNoise', 'fpAudioNoise', 'fpWebglNoise', 'fpWebrtcProtection', 'fpDnsProtection'];
    harmonyChecks.forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('change', updateHarmonyStatus);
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

    // Proxy Manager actions
    var btnTestAll = $('btnTestAllProxies');
    if (btnTestAll) btnTestAll.addEventListener('click', testAllProxiesBatch);

    var btnSortPing = $('btnSortProxiesByPing');
    if (btnSortPing) btnSortPing.addEventListener('click', sortProxiesByPing);

    var btnToggleBulk = $('btnToggleBulkImport');
    var bulkSection = $('proxyBulkImportSection');
    if (btnToggleBulk && bulkSection) {
      btnToggleBulk.addEventListener('click', function () {
        bulkSection.hidden = !bulkSection.hidden;
        if (!bulkSection.hidden) {
          var area = $('proxyBulkInput');
          if (area) area.focus();
        }
      });
    }

    var btnEmptyAdd = $('btnEmptyAddProxies');
    if (btnEmptyAdd && bulkSection) {
      btnEmptyAdd.addEventListener('click', function () {
        bulkSection.hidden = false;
        var area = $('proxyBulkInput');
        if (area) area.focus();
      });
    }

    var btnCancelBulk = $('btnCancelBulkImport');
    if (btnCancelBulk && bulkSection) {
      btnCancelBulk.addEventListener('click', function () {
        bulkSection.hidden = true;
      });
    }

    var btnImportPrx = $('btnImportProxies');
    if (btnImportPrx) btnImportPrx.addEventListener('click', handleImportBulkProxies);

    var btnClearDead = $('btnClearDeadProxies');
    if (btnClearDead) btnClearDead.addEventListener('click', removeDeadProxies);

    var btnClearAllPrx = $('btnClearAllProxies');
    if (btnClearAllPrx) btnClearAllPrx.addEventListener('click', clearAllProxies);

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

        if (action === 'test') {
          target.disabled = true;
          testSingleProxyItem(proxy).then(function () {
            target.disabled = false;
            saveProxiesList();
            updateProxyCounters();
          });
        } else if (action === 'copy') {
          var str = '';
          if (proxy.username && proxy.password) {
            str = (proxy.type || 'http') + '://' + encodeURIComponent(proxy.username) + ':' + encodeURIComponent(proxy.password) + '@' + proxy.host + ':' + proxy.port;
          } else {
            str = (proxy.type || 'http') + '://' + proxy.host + ':' + proxy.port;
          }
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

    // Profile Proxy Picker & Manager button from Profile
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

          // Auto-fill timezone from proxy geo data if available
          if (selected.timezone) {
            var tzSelect = $('fpTimezone');
            if (tzSelect) {
              var exists = false;
              for (var i = 0; i < tzSelect.options.length; i++) {
                if (tzSelect.options[i].value === selected.timezone) {
                  exists = true;
                  break;
                }
              }
              if (!exists) {
                var opt = document.createElement('option');
                opt.value = selected.timezone;
                opt.textContent = selected.timezone + ' (' + (selected.city || selected.country || '') + ')';
                tzSelect.appendChild(opt);
              }
              tzSelect.value = selected.timezone;
            }
            // Auto-match language based on country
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
    if (btnOpenPrxFromProf) {
      btnOpenPrxFromProf.addEventListener('click', function () {
        openProxyManagerModal();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        // Confirm dialog has top priority — it registers its own Escape
        // handler; do not let this global one close the modal underneath it.
        if (state._confirmOpen) return;
        var prxModal = $('proxyManagerModal');
        if (prxModal && !prxModal.hidden) {
          closeProxyManagerModal();
          return;
        }
        closeProfileModal();
      }
    });

    var btnEmpty = $('btnEmptyNew');
    if (btnEmpty) btnEmpty.addEventListener('click', function () { openProfileModal('create', null); });

    var btnNewCard = $('newProfileCard');
    if (btnNewCard) btnNewCard.addEventListener('click', function () { openProfileModal('create', null); });

    var btnHeaderNew = $('btnHeaderNew');
    if (btnHeaderNew) btnHeaderNew.addEventListener('click', function () { openProfileModal('create', null); });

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

    document.querySelectorAll('.modal-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchModalTab(btn.getAttribute('data-tab'));
      });
    });

    document.addEventListener('click', function () {
      closeAllDropdowns();
    });

    var btnTestProxy = $('btnTestProxy');
    if (btnTestProxy) btnTestProxy.addEventListener('click', handleTestProxy);

    var btnAdmin = $('btnContactAdmin');
    if (btnAdmin) {
      btnAdmin.addEventListener('click', function () {
        var a = api();
        if (a && typeof a.openExternal === 'function') a.openExternal('https://t.me/jozm0z');
        else window.open('https://t.me/jozm0z', '_blank');
      });
    }

    var linkAdmin = $('linkContactAdmin');
    if (linkAdmin) {
      linkAdmin.addEventListener('click', function (e) {
        e.preventDefault();
        var a = api();
        if (a && typeof a.openExternal === 'function') a.openExternal('https://t.me/jozm0z');
        else window.open('https://t.me/jozm0z', '_blank');
      });
    }

    var btnData = $('btnDataFolder');
    if (btnData) btnData.addEventListener('click', handleOpenDataFolder);

    var btnWipeAll = $('btnWipeAll');
    if (btnWipeAll) btnWipeAll.addEventListener('click', handleWipeAll);

    var btnDl = $('btnDownloadChromium');
    if (btnDl) btnDl.addEventListener('click', handleDownloadChromium);

    var btnBannerDl = $('btnBannerDownload');
    if (btnBannerDl) btnBannerDl.addEventListener('click', handleDownloadChromium);

    var btnBannerX = $('btnBannerDismiss');
    if (btnBannerX) btnBannerX.addEventListener('click', function () {
      var banner = $('noBrowserBanner');
      if (banner) banner.hidden = true;
    });

    var search = $('searchInput');
    if (search) {
      search.addEventListener('input', function () {
        state.query = search.value || '';
        renderProfiles();
      });
    }

    // Live reactive listener for browser process status
    var a = api();
    if (a && typeof a.onBrowserStatus === 'function') {
      try {
        a.onBrowserStatus(function (snapshot) {
          if (snapshot && Array.isArray(snapshot.running)) {
            state.activeIds = snapshot.running;
            state.activeCounts = snapshot.counts || {};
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
    loadProfiles();
    loadProxiesList();
    refreshChromiumStatus();
    setInterval(function () { refreshChromiumStatus(); }, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

