# 🛡️ مرورگر اختصاصی و ضدتشخیص jozmoz (Private Browser Pro)

> **مدیریت پیشرفته پروفایل‌های ضدتشخیص (Anti-Detect) با ایزولاسیون بدون ردپا (Zero-Data)**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version: 3.0.1](https://img.shields.io/badge/Version-v3.0.1-green.svg)](https://github.com/jozmoz/private-browser-pro/releases/tag/v3.0.1)
[![Electron](https://img.shields.io/badge/Electron-v33-blueviolet.svg)](https://www.electronjs.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64%20%2B%20Android-informational.svg)]()
[![Status](https://img.shields.io/badge/Status-Production%20Ready-success.svg)]()
[![Telegram: @jozm0z](https://img.shields.io/badge/Telegram-@jozm0z-2CA5E0?logo=telegram&logoColor=white)](https://t.me/jozm0z)

> 🌐 **زبان / Language:** **🇮🇷 فارسی (Persian)** | [🇬🇧 **English Documentation**](README.md)

**Private Browser Pro** یک نرم‌افزار دسکتاپ مدرن و سبک است که به شما امکان می‌دهد پروفایل‌های مرورگر کاملاً مجزا با هویت دیجیتال اختصاصی (شبیه‌سازی کارت گرافیک، بوم، صدا، مشخصات سخت‌افزاری)، حالت‌های وبگردی موقت و بدون ردپا (Zero-Data)، و تونل پروکسی اختصاصی با محافظت در برابر نشت DNS ایجاد و مدیریت کنید.

---

## 📥 لینک‌های مستقیم دانلود نسخه ۳.۰.۱ (ویندوز ۶۴ بیتی) — 🛡️ نسخه حرفه‌ای jozmoz + رفع مشکل کلودفلر

| نوع پکیج | توضیحات | لینک مستقیم دانلود |
| :--- | :--- | :--- |
| 💿 **نسخه نصبی (Setup)** | نصب استاندارد روی ویندوز ۱۰ و ۱۱ | [**دانلود فایل نصبی (Setup v3.0.1)**](https://github.com/jozmoz/private-browser-pro/releases/download/v3.0.1/Private.Browser.Pro.Setup.3.0.1.exe) |
| 🚀 **نسخه پرتابل (Portable)** | بدون نیاز به نصب (تک‌فایل و قابل حمل) | [**دانلود نسخه پرتابل (Portable v3.0.1)**](https://github.com/jozmoz/private-browser-pro/releases/download/v3.0.1/Private.Browser.Pro.3.0.1.portable.exe) |
| 📦 **صفحه انتشار ریلیز** | تمامی فایل‌ها و مشخصات نسخه | [**مشاهده انتشار v3.0.1 در گیت‌هاب**](https://github.com/jozmoz/private-browser-pro/releases/tag/v3.0.1) |

> نسخه‌های قبلی را می‌خواهید؟ [v2.3.3](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.3)، [v2.3.2](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.2)، [v2.3.1](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.1)، [v2.3.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.3.0)، [v2.2.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.2.0)، [v2.1.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.1.0)، [v2.0.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v2.0.0) و [v1.0.0](https://github.com/jozmoz/private-browser-pro/releases/tag/v1.0.0) همچنان در دسترس هستند.

### ✨ قابلیت‌های جدید نسخه ۳.۰.۱
- **گاوصندوق امن (Vault) و بسته رمزگذاری‌شده `.jozmoz`:** محافظت از پروفایل‌ها با رمز اصلی (`crypto.scrypt` + `crypto.timingSafeEqual`) و خروجی/ورودی رمزگذاری‌شده (`PBKDF2` + `AES-256-GCM`).
- **رفع کامل مشکل کلودفلر (Turnstile):** عبور طبیعی از چالش‌های Cloudflare Turnstile، hCaptcha و reCAPTCHA با همگام‌سازی کامل Client Hints.
- **مدیریت پیشرفته پروکسی:** امکان نام‌گذاری اختصاصی پروکسی‌ها، ایمپورت گروهی با فرمت‌های متنوع، تست پینگ و ISP و پل محلی ضد SSRF.
- **گروه‌بندی، تگ‌ها، پین و مدیریت کوکی:** دسته‌بندی پروفایل‌ها، پین کردن پروفایل‌های مهم، ایمپورت/اکسپورت کوکی (JSON و Netscape)، پاک‌سازی امن کش و دکمه Clear Data برای هر پروفایل.
- **API محلی اختیاری اتوماسیون:** به‌صورت پیش‌فرض غیرفعال؛ فقط روی `127.0.0.1:39145` با مسیر `/api/v1/profiles` و احراز هویت Bearer.
- **سخت‌گیرسازی نسخه اندروید:** نگهداری امن اطلاعات پروکسی در `AndroidKeyStore` (`AES-256-GCM`)، اعتبارسنجی دقیق URLها و هم‌ترازی اثرانگشت `jozmoz`.

### 🔐 حریم خصوصی به‌صورت پیش‌فرض
- **هیچ داده زنده‌ای در بسته نیست:** فایل نصبی و پرتابل فقط شامل یک قالب نمونه خنثی (`data/profiles.seed.json`) است؛ پروفایل‌ها و رمزهای پروکسی واقعی شما هرگز داخل فایل اجرایی قرار نمی‌گیرند.
- **تفکیک مسیر داده‌ها:** پروفایل‌ها، وضعیت Vault، لاگ ممیزی و نشست‌ها فقط به‌صورت محلی ذخیره شده و بسته‌بندی نمی‌شوند.
- **محافظت از مخزن:** فایل‌های `data/profiles.json`، `data/proxies.json`، `data/vault.json`، `data/audit.json`، `data/api-config.json`، فایل‌های بکاپ و بسته‌های `*.jozmoz` در `.gitignore` قرار دارند تا هرگز تصادفی push نشوند.

---

## 🌟 قابلیت‌های کلیدی

### ۱. 🛡️ جعل پیشرفته اثرانگشت و مشخصات سخت‌افزاری
- **شبیه‌سازی دقیق WebGL و کارت گرافیک:** پشتیبانی از پروفایل‌های واقعی کارت‌های گرافیک NVIDIA (سری‌های RTX 4090, 4080, 4070, 3080)، AMD Radeon (سری RX 7900 XTX, 6700 XT)، گرافیک‌های Intel Arc و تراشه‌های Apple Silicon.
- **تزریق نویز به بوم (Canvas) و صدا (AudioContext):** تزریق نویز نامحسوس برای جلوگیری از ردیابی هش اثرانگشت توسط وب‌سایت‌ها و ترکرها.
- **همگام‌سازی داینامیک Client Hints:** نسخه برند کرومیوم در `navigator.userAgentData` به صورت خودکار با User-Agent مطابقت پیدا می‌کند تا سایت‌های ضدبات به مرورگر مشکوک نشوند.
- **ماسک کردن Webdriver:** متغیر `navigator.webdriver` به صورت پیش‌فرض مقدار `undefined` دارد و توابع با شبیه‌سازی کدهای نیتیو محافظت می‌شوند.
- **سازگاری کامل با کلودفلر و کپچا:** تنظیم‌شده جهت عبور طبیعی از چالش‌های Cloudflare Turnstile، hCaptcha و reCAPTCHA.

### ۲. 🔒 ایزولاسیون داده‌ها و حالت یک‌بار مصرف (Zero-Data)
- **💾 حالت پایدار (Persistent Storage):** ذخیره امن تاریخچه، نشست‌ها و کوکی‌ها در پوشه ایزوله اختصاصی همان پروفایل.
- **⚡ حالت موقت و یک‌بار مصرف (Ephemeral):** راه‌اندازی نشست‌های کاملاً ایزوله که پس از بستن پنجره مرورگر، بدون باقی ماندن هیچ ردپایی به طور کامل از دیسک پاک می‌شوند.
- **🧹 پاک‌سازی با یک کلیک:** امکان پاکسازی نشست‌ها یا حذف کامل پوشه‌های موقت در هر زمان.

### ۳. 🌐 پل ارتباطی پروکسی (Proxy Bridge) و ضد نشت DNS
- **پل محلی شفاف:** پشتیبانی کامل از پروتکل‌های HTTP و SOCKS5 به همراه نام کاربری و کلمه عبور.
- **رزولوشن DNS روی سرور پروکسی:** ارسال درخواست‌های DNS از طریق خود پروکسی جهت جلوگیری قطعی از نشت DNS.
- **محافظت از نشت IP در WebRTC:** مسدودسازی اتصالات UDP بدون پراکسی برای جلوگیری از فاش شدن IP واقعی در تماس‌های صوتی و تصویری وب.

### ۴. ⚡ موتور رسمی و یکپارچه jozmoz
- **نسخه رسمی کاربران عادی:** مبتنی بر موتور دسکتاپ با برند اختصاصی `jozmoz`.
- **بدون هرگونه بنر تستی:** فاقد علائم تستی، اخطارهای فلگ خط فرمان (`kBadFlags`) و پیام‌های غیرضروری.
- **صفحه شروع مدرن و دارک:** تب جدید اختصاصی همراه با دسترسی سریع به سایت‌های پرکاربرد (Google, YouTube, GitHub, Telegram, ChatGPT) و نمایش زنده مشخصات سیستم.

### ۵. 🌍 رابط کاربری دوزبانه (انگلیسی و فارسی)
- زبان پیش‌فرض انگلیسی با قابلیت سوییچ فوری به زبان فارسی (با جهت‌بندی راست‌به‌چپ و فونت خوانا).
- پشتیبانی کامل بین‌المللی در تمامی پنجره‌ها، فرم‌ها و پیام‌های سیستم.

---

## 🚀 راهنمای راه‌اندازی و اجرا

### پیش‌نیازها
- نصب بودن [Node.js](https://nodejs.org/) (نسخه ۱۸ یا بالاتر پیشنهاد می‌شود)
- ویندوز ۱۰ یا ۱۱ (نسخه ۶۴ بیتی)

### مراحل نصب

۱. **کلون کردن مخزن:**
   ```bash
   git clone https://github.com/jozmoz/private-browser-pro.git
   cd private-browser-pro
   ```

۲. **نصب وابستگی‌ها:**
   ```bash
   npm install
   ```

۳. **اجرای برنامه:**
   ```bash
   npm start
   ```

> **نکته:** در اولین اجرا در صورت موجود نبودن کرومیوم، می‌توانید با کلیک روی دکمه دانلود در هدر برنامه، نسخه پرتابل را مستقیماً دریافت و آماده استفاده نمایید.

---

## 📂 ساختار فایل‌های پروژه

```
private-browser-pro/
├── data/
│   ├── profiles.json          # تنظیمات پروفایل‌ها و متادیتای پیش‌فرض
│   └── chromium/              # فایل‌های اجرایی کرومیوم پرتابل (دانلود خودکار)
├── index.html                 # رابط کاربری اصلی رندر Electron
├── main.js                    # پروسه اصلی، ایجاد پل پروکسی و لانچر کرومیوم
├── preload.js                 # پل ارتباطی امن Context Bridge
├── renderer.js                # کنترلر فرانت‌اند، موتور دوزبانه و مدیریت کارت‌ها
├── styles.css                 # استایل دارک‌مود، گرید واکنش‌گرا و انیمیشن‌ها
├── package.json               # اطلاعات پکیج و اسکریپت‌ها
├── README.md                  # مستندات انگلیسی
└── README_FA.md               # مستندات فارسی
```

---

## 💬 ارتباط با ادمین و پشتیبانی

جهت ارتباط با ادمین، پشتیبانی، ارسال پیشنهادات و گزارش باگ:
- 📱 **تلگرام:** [@jozm0z](https://t.me/jozm0z)
- 🌐 **لینک مستقیم تلگرام:** [https://t.me/jozm0z](https://t.me/jozm0z)

---

## ☕ حمایت مالی و دونیت (Donation)

اگر این پروژه برای شما مفید بوده و تمایل به حمایت از توسعه آن دارید، می‌توانید از طریق آدرس رمزارز زیر دونیت نمایید:

- **ارز:** USDT
- **شبکه:** BNB Smart Chain (BEP-20)
- **آدرس ولت:**
  ```text
  0x37489CD5817dBC8d4D15B4C6609A577b3481995f
  ```

از حمایت و همراهی شما سپاسگزاریم! ❤️

---

## 📄 لایسنس

این پروژه تحت مجوز [MIT License](LICENSE) منتشر شده است.
