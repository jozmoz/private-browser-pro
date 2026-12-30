use super::*;
use maud::{DOCTYPE, Markup, html};
fn text<'a>(fa: bool, en: &'a str, ir: &'a str) -> &'a str {
    if fa { ir } else { en }
}
macro_rules! lang {
    ($fa:expr,$a:literal,$b:literal) => {
        text($fa, $a, $b)
    };
}
fn icon(what: &str) -> Markup {
    let d = match what {
        "home" => "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
        "stats" => "M2 12h5l3-8 4 16 3-8h5",
        "shield" => "M12 2 3 6v6q0 6 9 10 9-4 9-10V6z M8 12l3 3 5-6",
        "net" => "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
        "lock" => "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
        "add" => "M12 4v16M4 12h16",
        "play" => "M6 4 20 12 6 20z",
        "stop" => "M5 5h14v14H5z",
        "star" => "M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z",
        "edit" => "M14 6l4 4M4 20l5-1 12-12-5-5L4 14z",
        "down" => "M12 3v17M5 13l7 7 7-7",
        "up" => "M12 21V4M5 11l7-7 7 7",
        _ => "M4 4h16v16H4zM8 8h8M8 12h5",
    };
    html! {svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"{path d=(d){}}}
}
fn hidden(key: &str, value: &str) -> Markup {
    html! {input type="hidden" name=(key) value=(value);}
}
fn action(op: &str, id: &str, label: &str, glyph: &str) -> Markup {
    html! {form method="post" action="do"{(hidden("id",id)) button class=(op) name="op" value=(op) title=(label) aria-label=(label){@if !glyph.is_empty(){(icon(glyph))}@if glyph!="star"{(label)}}}}
}
fn input(key: &str, label: &str, val: impl std::fmt::Display) -> Markup {
    html! {label{(label) input name=(key) value=(val) dir="auto";}}
}
fn secret(key: &str, label: &str) -> Markup {
    html! {label{(label) input type="password" name=(key) autocomplete="new-password";}}
}
fn check(name: &str, label: &str, on: bool) -> Markup {
    html! {label.check{input type="checkbox" name=(name) value="yes" checked[on];(label)}}
}
fn bytes(b: u64) -> String {
    let (scale, unit) = if b >= 1 << 30 {
        (1u64 << 30, "GiB")
    } else if b >= 1 << 20 {
        (1u64 << 20, "MiB")
    } else {
        (1024, "KiB")
    };
    format!("{:.1} {unit}", b as f64 / scale as f64)
}
fn last(t: u64, fa: bool) -> String {
    chrono::DateTime::from_timestamp_millis(t as i64)
        .filter(|_| t > 0)
        .map(|v| v.with_timezone(&Local).format("%m/%d · %H:%M").to_string())
        .unwrap_or_else(|| lang!(fa, "Not opened", "باز نشده").into())
}
fn state(a: &App, id: &str) -> &'static str {
    let f = a.fa;
    if let Some(r) = a.running.get(id) {
        if r.stats["blocked"] == true {
            lang!(f, "Limit reached", "پایان سهمیه")
        } else if r.stats["failed"] == true {
            lang!(f, "Route unavailable", "اتصال قطع است")
        } else {
            lang!(f, "Running", "فعال")
        }
    } else if a.sleeping.contains(id) {
        lang!(f, "Sleeping", "در خواب")
    } else {
        lang!(f, "Ready", "آماده")
    }
}
fn chart(a: &App, idx: usize) -> Markup {
    let peak = a
        .history
        .iter()
        .map(|(x, y)| (*x).max(*y))
        .max()
        .unwrap_or(1)
        .max(1024);
    let line = a
        .history
        .iter()
        .enumerate()
        .map(|(i, (d, u))| {
            let v = if idx == 0 { *d } else { *u };
            format!(
                "{},{}",
                (40 - a.history.len() + i) * 10,
                61 - v.saturating_mul(55) / peak
            )
        })
        .collect::<Vec<_>>()
        .join(" ");
    html! {polyline fill="none" stroke=(if idx==0{"#72ebc7"}else{"#94adff"}) stroke-width="2" vector-effect="non-scaling-stroke" points=(line){}}
}
fn dashboard(a: &App, full: bool) -> Markup {
    let fa = a.fa;
    let (d, u) = a.history.back().copied().unwrap_or_default();
    let mem = a.running.values().map(|r| r.mem).sum::<u64>();
    let cpu = a.running.values().map(|r| r.cpu).sum::<f32>();
    html! {div.pulse{
    div.totals{
    div{small{span.dot{}(lang!(fa,"Open profiles","پروفایل‌های فعال"))} strong{(a.running.len()) " / " (a.rows.len())}}
    div{small{"CPU"} strong{(format!("{cpu:.1}%"))}}
    div{small{"RAM"} strong{(bytes(mem))}}
    }
    div.graph{div.traffic dir="ltr"{span.green{(icon("down"))(bytes(d))"/s"}span.blue{(icon("up"))(bytes(u))"/s"}}
    svg viewBox="0 0 390 66" preserveAspectRatio="none" width="100%" height="66" role="img" aria-label=(lang!(fa,"Transfer rates over the last 80 seconds","سرعت انتقال در ۸۰ ثانیهٔ اخیر")){
    path d="M0 17H390 M0 39H390 M0 61H390" stroke="#324948" stroke-dasharray="2 4"{}(chart(a,1))(chart(a,0))}
    }}
    @if full{
    div.scroller{table{thead{tr{@for title in [lang!(fa,"Profile","پروفایل"),"CPU","RAM","↓ / s","↑ / s",lang!(fa,"Today","امروز"),lang!(fa,"This month","این ماه")]{th{(title)}}}}
    tbody{@for p in &a.rows{
    @let id=s(p,"id");@let r=a.running.get(&id);
    @let stats=r.map(|x|x.stats.clone()).unwrap_or_else(||net::usage(&a.root,&id));
    tr{td{strong dir="auto"{(s(p,"name"))}small{(state(a,&id))}}
    td{(format!("{:.1}%",r.map_or(0.,|r|r.cpu)))}td{(bytes(r.map_or(0,|r|r.mem)))}
    td.green{(bytes(r.map_or(0,|r|r.down)))}td.blue{(bytes(r.map_or(0,|r|r.up)))}
    @for (time,k) in [("day","dailyMiB"),("month","monthlyMiB")]{
    @let used=n(&stats,time);@let cap=n(p,k).saturating_mul(1_048_576);
    td{(bytes(used))@if cap>0{small{"/ "(bytes(cap))}progress max=(cap) value=(used.min(cap)) {}}}
    }
    }
    }}}}
    }}
}
fn profiles(a: &App, query: &Form) -> Markup {
    let fa = a.fa;
    let q = field(query, "q").to_lowercase();
    let mut rows = a
        .rows
        .iter()
        .filter(|p| {
            ["name", "group", "notes", "status"]
                .iter()
                .any(|k| s(p, k).to_lowercase().contains(&q))
                || p["tags"].to_string().to_lowercase().contains(&q)
        })
        .collect::<Vec<_>>();
    rows.sort_by_key(|p| std::cmp::Reverse((p["pinned"] == true, n(p, "lastLaunched"))));
    html! {
    iframe src="pulse" title=(lang!(fa,"Live usage","مصرف لحظه‌ای")){}
    div.controls{form.search method="get" action="./"{input type="search" name="q" placeholder=(lang!(fa,"Find a profile, group or tag","جستجوی نام، گروه یا برچسب")) value=(field(query,"q"));button{(lang!(fa,"Search","جستجو"))} @if !q.is_empty(){a href="./"{"×"}}}
    a.btn.primary href="edit"{(icon("add"))(lang!(fa,"New profile","پروفایل جدید"))}}
    div.list{
    @if rows.is_empty(){p{(lang!(fa,"No matches. Try another name or create a profile.","موردی پیدا نشد. نام دیگری را جستجو کنید یا پروفایل بسازید."))}}
    @for p in rows{
    @let id=s(p,"id");@let live=a.running.contains_key(&id);@let name=s(p,"name");
    div.row.live[live]{
    input type="checkbox" name={"select-"(id)} form="bulk" value="yes" aria-label=(name);
    div.avatar{(name.chars().next().unwrap_or('J').to_uppercase().to_string())}
    div.identity{a href={"edit?id="(id)}{(name)}small{(s(p,"group")) @if p["proxy"].is_object(){" · "(lang!(fa,"Proxy","پروکسی"))} @if p["saveData"]==false{" · "(lang!(fa,"Temporary","موقت"))}}}
    div.status{(state(a,&id))small dir="ltr"{(last(n(p,"lastLaunched"),fa))}}
    div.tools{div.starred[p["pinned"]==true]{(action("pin",&id,lang!(fa,"Pin","سنجاق"),"star"))}
    a.btn.square href={"edit?id="(id)} title=(lang!(fa,"Edit","ویرایش")) aria-label=(lang!(fa,"Edit","ویرایش")){(icon("edit"))}
    @if live{(action("stop",&id,lang!(fa,"Stop","توقف"),"stop"))}@else{(action("launch",&id,lang!(fa,"Open","اجرا"),"play"))}
    }
    }
    }}
    details{summary{(lang!(fa,"Selected profiles","پروفایل‌های انتخاب‌شده"))}
    form id="bulk".wrap action="do" method="post"{(hidden("op","bulk"))
    button name="mode" value="launch"{(lang!(fa,"Open","اجرا"))}button name="mode" value="stop"{(lang!(fa,"Stop","توقف"))}
    input name="group" placeholder=(lang!(fa,"Group","گروه"));button name="mode" value="group"{(lang!(fa,"Move","انتقال"))}
    @if !a.proxies.is_empty(){select name="proxy"{@for p in &a.proxies{option value=(s(p,"id")){(s(p,"name"))" "(s(p,"host"))}}}button name="mode" value="assign"{(lang!(fa,"Assign proxy","تخصیص پروکسی"))}}
    }}
    }
}
fn proxy_fields(p: &V, fa: bool) -> Markup {
    html! {div.grid{
    (input("proxyname",lang!(fa,"Connection name","نام اتصال"),s(p,"name")))
    label{(lang!(fa,"Type","نوع"))select name="type"{@for t in ["http","https","socks5"]{option selected[p["type"]==t] value=(t){(t)}}}}
    (input("host",lang!(fa,"Host","میزبان"),s(p,"host")))
    (input("port",lang!(fa,"Port","پورت"),p["port"].as_u64().map(|n|n.to_string()).unwrap_or_default()))
    (input("username",lang!(fa,"Username","نام کاربری"),s(p,"username")))
    (secret("password",lang!(fa,"Proxy password","رمز پروکسی")))
    @if p.is_object(){(check("forget",lang!(fa,"Clear stored password","پاک کردن رمز ذخیره‌شده"),false))}
    }}
}
fn editor(a: &App, id: &str) -> Markup {
    let fa = a.fa;
    let fresh = id.is_empty();
    let mut empty = seed();
    empty["name"] = json!("");
    let p = a.rows.iter().find(|p| p["id"] == id).unwrap_or(&empty);
    let join = |k: &str, sep: &str| {
        p[k].as_array()
            .into_iter()
            .flatten()
            .filter_map(V::as_str)
            .collect::<Vec<_>>()
            .join(sep)
    };
    let fp = &p["fingerprint"];
    html! {
    @if !fresh{div.wrap{(action("shortcut",id,lang!(fa,"Create desktop shortcut","ساخت میانبر دسکتاپ"),""))
    (action("clone",id,lang!(fa,"Duplicate","کپی پروفایل"),""))
    (action("cache",id,lang!(fa,"Clear cache","پاک کردن کش"),""))}}
    form.panel action="do" method="post" autocomplete="off"{
    (hidden("id",id))(hidden("op","save"))
    h2{(lang!(fa,"Profile details","مشخصات پروفایل"))}
    div.grid{
    (input("name",lang!(fa,"Name","نام"),s(p,"name")))(input("group",lang!(fa,"Group","گروه"),s(p,"group")))
    (input("tags",lang!(fa,"Tags","برچسب‌ها"),join("tags",", ")))(input("status",lang!(fa,"Status","وضعیت"),s(p,"status")))
    label{(lang!(fa,"Color","رنگ"))input type="color" name="color" value=(s(p,"color"));}(input("notes",lang!(fa,"Notes","یادداشت"),s(p,"notes")))
    (check("pinned",lang!(fa,"Pin to top","سنجاق به بالا"),p["pinned"]==true))
    (check("temporary",lang!(fa,"Temporary session","نشست موقت"),p["saveData"]==false))}
    h2{(lang!(fa,"Downloads & sleep","دانلود و خواب خودکار"))}
    (input("downloadDir",lang!(fa,"Download folder · full local path, blank for default","پوشهٔ دانلود · مسیر کامل محلی، خالی برای پیش‌فرض"),s(p,"downloadDir")))
    (input("sleepMinutes",lang!(fa,"Minutes before sleep · 0 disables","زمان خواب به دقیقه · صفر برای غیرفعال کردن"),n(p,"sleepMinutes")))
    p{(lang!(fa,"Only minimized, persistent profiles with no network traffic close automatically. Open again to restore tabs.","فقط پروفایل ماندگار که کوچک شده و ترافیک ندارد بسته می‌شود. برای بازیابی تب‌ها دوباره آن را باز کنید."))}
    h2{(lang!(fa,"Speed & data limits","سرعت و سقف مصرف"))}
    div.grid{
    (input("download",lang!(fa,"Download · KiB/s","دانلود · KiB/s"),n(&p["bandwidth"],"download")))
    (input("upload",lang!(fa,"Upload · KiB/s","آپلود · KiB/s"),n(&p["bandwidth"],"upload")))
    (input("dailyMiB",lang!(fa,"Daily · MiB","روزانه · MiB"),n(p,"dailyMiB")))
    (input("monthlyMiB",lang!(fa,"Monthly · MiB","ماهانه · MiB"),n(p,"monthlyMiB")))}
    p{(lang!(fa,"0 means unlimited. Upload and download share each data cap. 1 GiB = 1024 MiB.","صفر یعنی نامحدود. مجموع دانلود و آپلود محاسبه می‌شود. هر گیگابایت برابر ۱۰۲۴ مگابایت است."))}
    h2{(lang!(fa,"Connection","اتصال"))}
    label{(lang!(fa,"Route","مسیر"))select name="route"{
    option value="system"{(lang!(fa,"Windows settings","تنظیمات ویندوز"))}option value="custom" selected[p["proxy"].is_object()]{(lang!(fa,"Custom proxy below","پروکسی دستی زیر"))}
    @for v in &a.proxies{option value=(s(v,"id")){(s(v,"name"))" · "(s(v,"host"))}}
    }}
    p{(lang!(fa,"Kill switch is always on for a dedicated proxy. If the proxy fails, traffic stops.","قطع خودکار هنگام خرابی پروکسی اختصاصی همیشه فعال است. اتصال مستقیم جایگزین نمی‌شود."))}
    details open[p["proxy"].is_object()]{summary{(lang!(fa,"Custom proxy","پروکسی دستی"))}(proxy_fields(&p["proxy"],fa))}
    details{summary{(lang!(fa,"Startup, extensions & device","صفحات آغازین، افزونه‌ها و دستگاه"))}
    label{(lang!(fa,"Startup URLs · one per line","نشانی‌های آغازین، هر خط یک نشانی"))textarea name="urls" dir="ltr"{(if join("startupUrls","").is_empty(){s(p,"startupUrl")}else{join("startupUrls","\n")})}}
    label{(lang!(fa,"Trusted extension folders · one per line","پوشهٔ افزونه‌های مورد اعتماد، هر خط یک مسیر"))textarea name="extensions" dir="ltr"{(join("customExtensions","\n"))}}
    div.grid{(input("language",lang!(fa,"Language","زبان"),s(fp,"language")))
    label{(lang!(fa,"Platform","سیستم عامل"))select name="os"{@for os in ["windows","windows10","mac","linux"]{option selected[fp["os"]==os]{(os)}}}}
    (input("screenWidth",lang!(fa,"Width","عرض"),n(fp,"screenWidth")))
    (input("screenHeight",lang!(fa,"Height","ارتفاع"),n(fp,"screenHeight")))}
    p{(lang!(fa,"Use your real operating system for consistent fonts. Latency depends on your connection.","برای نمایش یکسان فونت‌ها، سیستم‌عامل واقعی دستگاه را انتخاب کنید. تأخیر به مسیر اتصال بستگی دارد."))}
    }
    div.wrap.save{button.primary{(lang!(fa,"Save profile","ذخیره پروفایل"))}a.btn href="./"{(lang!(fa,"Cancel","انصراف"))}}
    }
    @if !fresh{details{summary{(lang!(fa,"Manage profile data","مدیریت داده‌های پروفایل"))}
    @if let Ok(r)=jozmoz::storage::StorageRoot::open(a.root.join("profiles_storage")).and_then(|r|r.report(jozmoz::ProfileId::parse(id).unwrap())){p{(lang!(fa,"On disk","فضای دیسک"))" · "(bytes(r.total))}}
    form action="do" method="post"{(hidden("id",id))
    label{(lang!(fa,"Staged cookies only · JSON or Netscape","فقط کوکی‌های واردشده · JSON یا Netscape"))textarea name="cookies" dir="ltr"{}}
    div.wrap{button name="op" value="cookies"{(lang!(fa,"Import","ورود"))}button name="op" value="cookies-json"{"JSON ↓"}button name="op" value="cookies-net"{"Netscape ↓"}}}
    form.wrap action="do" method="post"{(hidden("id",id))(check("confirm",lang!(fa,"Remove from this list","حذف از فهرست"),false))button.danger name="op" value="remove"{(lang!(fa,"Remove profile","حذف پروفایل"))}}}}
    }
}

fn security(a: &App) -> Markup {
    let f = a.fa;
    html! {
    section.panel{
    h2{(lang!(f,"Automatic backups","پشتیبان‌گیری خودکار"))}
    p{(lang!(f,"After changes, the last 10 encrypted snapshots of profile and proxy settings are kept for this Windows account. Website data and downloads are excluded.","پس از هر تغییر، ۱۰ نسخهٔ رمزگذاری‌شده از تنظیمات پروفایل‌ها و پروکسی‌ها برای این حساب ویندوز نگهداری می‌شود. داده‌های سایت و دانلودها در آن نیستند."))}
    div.wrap{strong{(lang!(f,"Last check","آخرین بررسی"))" · "(a.backup)}
    (action("backup","",lang!(f,"Back up now","پشتیبان‌گیری"),""))}
    details{summary{(lang!(f,"Restore & transfer","بازیابی و انتقال"))}
    form.wrap action="do" method="post"{(check("confirm",lang!(f,"Restore previous settings","بازگشت به تنظیمات قبلی"),false))button name="op" value="restore"{(lang!(f,"Restore","بازیابی"))}}
    form action="do" method="post"{(secret("pw",lang!(f,"Export password","رمز فایل خروجی")))button name="op" value="export"{(lang!(f,"Download .jozmoz backup","دریافت نسخهٔ پشتیبان"))}}
    form action="do" method="post"{(input("bundle",lang!(f,"Full path to .jozmoz file","مسیر کامل فایل .jozmoz"),""))(secret("pw",lang!(f,"File password","رمز فایل")))
    (check("confirm",lang!(f,"Merge these settings","ادغام این تنظیمات"),false))button name="op" value="import"{(lang!(f,"Import","ورود"))}}
    }}
    section.panel{
    h2{(lang!(f,"Browser engine","موتور مرورگر"))}
    p{"jozmoz · "(a.version)"  /  "(lang!(f,"Last update check","آخرین بررسی به‌روزرسانی"))" · "(a.update)}
    form.wrap action="do" method="post"{(check("auto",lang!(f,"Check for updates on launch and daily","بررسی به‌روزرسانی هنگام اجرا و هر روز"),a.auto))
    button name="op" value="auto"{(lang!(f,"Save","ذخیره"))}button name="op" value="update" disabled[a.engine_busy]{(lang!(f,"Check now","بررسی کن"))}a.btn href="security"{(lang!(f,"Refresh","تازه‌سازی"))}}
    }
    section.panel{
    h2{(lang!(f,"Master password","رمز اصلی"))}
    form action="do" method="post"{
    @if db::locked(&a.root){(secret("old",lang!(f,"Current password","رمز فعلی")))(check("disable",lang!(f,"Disable lock with current password","غیرفعال کردن قفل با رمز فعلی"),false))}
    (secret("pw",lang!(f,"New password","رمز جدید")))button name="op" value="password"{(lang!(f,"Save password","ذخیره رمز"))}}}
    details{summary{(lang!(f,"Local automation API","رابط اتوماسیون محلی"))}
    code dir="ltr"{"http://127.0.0.1:"(a.port)"/api/v1/profiles"}
    form action="do" method="post"{(check("enabled",lang!(f,"Enable local API","فعال‌سازی رابط محلی"),a.api.is_some()))
    (input("port",lang!(f,"Port","پورت"),a.port))(check("rotate",lang!(f,"Generate a new token","ساخت توکن جدید"),false))button name="op" value="api"{(lang!(f,"Save","ذخیره"))}}
    @if a.api.is_some(){details{summary{(lang!(f,"Show bearer token","مشاهده توکن"))}code dir="ltr"{(a.token)}}}}
    details{summary{(lang!(f,"Recent activity","رویدادهای اخیر"))}
    @if let Ok(V::Array(rows))=read_json(&a.root.join("audit.json")){@for item in rows.iter().take(50){p{(last(n(item,"timestamp"),f))" · "(s(item,"action"))"  "(s(item,"targetId"))}}}}
    }
}
fn proxies(a: &App) -> Markup {
    let fa = a.fa;
    html! {div.list{@for p in &a.proxies{
    @let id=s(p,"id");div.wrap{
    strong dir="auto"{(s(p,"name"))}span dir="ltr"{(s(p,"type"))" · "(s(p,"host"))":"(n(p,"port"))}
    small{(s(p,"status"))" "(s(p,"ip"))}
    (action("test",&id,lang!(fa,"Test","آزمایش"),"net"))(action("proxy-remove",&id,lang!(fa,"Remove","حذف"),""))
    }}}
    form.panel action="do" method="post"{h2{(lang!(fa,"Save a proxy","ذخیره پروکسی"))}(proxy_fields(&V::Null,fa))
    button.primary name="op" value="proxy-add"{(lang!(fa,"Add proxy","افزودن پروکسی"))}}
    details{summary{(lang!(fa,"Import a list","وارد کردن فهرست"))}form action="do" method="post"{textarea dir="ltr" name="list" placeholder="host:port:username:password"{}button name="op" value="proxy-import"{(lang!(fa,"Import","ورود"))}}}}
}
fn message(s: &str, f: bool) -> &str {
    match s {
        "SAVED" => lang!(f, "Changes saved", "تغییرات ذخیره شد"),
        "STARTED" => lang!(
            f,
            "In progress. Refresh to see the result.",
            "در حال انجام است. برای مشاهدهٔ نتیجه صفحه را تازه کنید."
        ),
        "SHORTCUT_READY" => lang!(f, "Desktop shortcut created", "میانبر دسکتاپ ساخته شد"),
        "STOP_FIRST" => lang!(
            f,
            "Close the profile before changing these settings.",
            "ابتدا پروفایل را ببندید."
        ),
        "VAULT_LOCKED" => lang!(f, "Check the password and try again.", "رمز را بررسی کنید."),
        "PASSWORD_REQUIRED" => lang!(
            f,
            "Set a password in Security first.",
            "ابتدا در بخش امنیت رمز بگذارید."
        ),
        "QUOTA" => lang!(
            f,
            "This profile has reached its data limit.",
            "سهمیهٔ این پروفایل تمام شده است."
        ),
        "INVALID_NUMBER" => lang!(
            f,
            "Use a non-negative whole number.",
            "یک عدد صحیح و غیرمنفی وارد کنید."
        ),
        "DOWNLOAD_PATH" => lang!(
            f,
            "Enter a local folder, such as D:\\Downloads.",
            "مسیر کامل یک پوشهٔ محلی را وارد کنید."
        ),
        _ => s,
    }
}
pub fn page(a: &App, page: &str, query: &Form) -> String {
    let fa = a.fa;
    let frame = matches!(page, "pulse" | "meter");
    let sections = [
        ("", "home", lang!(fa, "Profiles", "پروفایل‌ها")),
        (
            "dashboard",
            "stats",
            lang!(fa, "Live dashboard", "داشبورد زنده"),
        ),
        ("proxies", "net", lang!(fa, "Proxies", "پروکسی‌ها")),
        (
            "security",
            "shield",
            lang!(fa, "Security & backups", "امنیت و پشتیبان"),
        ),
    ];
    let title = sections
        .iter()
        .find(|row| row.0 == page)
        .map(|row| row.2)
        .unwrap_or(lang!(fa, "Profile settings", "تنظیمات پروفایل"));
    html!{(DOCTYPE)html dir=(if fa{"rtl"}else{"ltr"}) lang=(if fa{"fa"}else{"en"}){
 head{meta charset="UTF-8";meta name="viewport" content="width=device-width,initial-scale=1";title{"jozmoz · "(title)}
 link rel="stylesheet" href="app.css";link rel="icon" href="icon";
 @if frame{meta http-equiv="refresh" content="2";}}
 body.frame[frame]{
 @if a.locked{
 div.lockbox{h1{"jozmoz"}p{(message(&a.notice,fa))}
 form method="post" action="do"{(secret("pw",lang!(fa,"Master password","رمز اصلی")))button.primary name="op" value="unlock"{(lang!(fa,"Unlock","باز کردن قفل"))}}}
 }@else if frame{(dashboard(a,page=="meter"))}
 @else{
 aside{div.logo{img src="icon" alt="" width="30" height="30";"jozmoz"}
 nav{@for (path,glyph,label) in sections{a title=(label) aria-label=(label) class=(if path==page||(path.is_empty()&&page=="edit"){"on"}else{""}) href={ "./"(path)}{(icon(glyph))span{(label)}}}}
 div.foot{(action("lang","",if fa{"English"}else{"فارسی"},"net"))
 @if db::locked(&a.root){(action("lock","",lang!(fa,"Lock","قفل"),"lock"))}
 small{"jozmoz  3.1.0"}}}
 main{header{h1{(title)}@if !a.running.is_empty(){(action("stop-all","",lang!(fa,"Stop all","توقف همه"),"stop"))}}
 @if !a.notice.is_empty(){div.notice role="status"{(message(&a.notice,fa))}}
 @match page{
 "dashboard"=>{iframe.full src="meter" title=(title){}p{(lang!(fa,"Updates every two seconds. Includes browser processes and data through each profile’s connection.","به‌روزرسانی هر دو ثانیه. مصرف پردازش‌های مرورگر و ترافیک عبوری از اتصال هر پروفایل."))}},
 "proxies"=>{(proxies(a))},
 "security"=>{(security(a))},
 "edit" if field(query,"id").is_empty()||a.position(field(query,"id")).is_ok()=>{(editor(a,field(query,"id")))},
 _=>{(profiles(a,query))}
 }
 }
 }
 }}
 }.into_string()
}
pub fn new_tab(p: &V, fa: bool) -> String {
    html!{(DOCTYPE)html dir=(if fa{"rtl"}else{"ltr"}){head{meta charset="utf-8";title{"jozmoz · "(s(p,"name"))}link rel="icon" href="jozmoz.ico";
 style{"body{background:#102022 url(night.svg) center/cover fixed;color:#f1fffb;display:grid;min-height:90vh;place-items:center;font:16px 'Segoe UI',Tahoma;text-align:center}h1{font-size:46px;font-weight:500;margin:16px}small{color:#94f5dc;letter-spacing:2px}input{background:#101d21e8;border:1px solid #ffffff4d;border-radius:18px;width:min(640px,82vw);padding:17px;color:white;font:inherit}input:focus{outline:2px solid #8eead3}a{color:white;margin:10px;display:inline-block}"}}
 body{main{small{"jozmoz"}h1 dir="auto"{(s(p,"name"))}
 form action="https://www.google.com/search" method="get"{input name="q" type="search" placeholder=(lang!(fa,"Search the web","جستجو در وب")) autofocus;}
 @for u in p["startupUrls"].as_array().into_iter().flatten().filter_map(V::as_str).filter(|x|browser::allowed_url(x)).take(6){a href=(u){(url::Url::parse(u).unwrap().host_str().unwrap_or_default())}}
 }}}}.into_string()
}
