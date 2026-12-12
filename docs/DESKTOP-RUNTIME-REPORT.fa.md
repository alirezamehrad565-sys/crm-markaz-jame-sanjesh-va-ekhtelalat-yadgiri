# گزارش باندل نسخهٔ Rust/دسکتاپ — @1.29.1 (2026-12-12)

دستور مالک: «نسخهٔ Rust و شاخهٔ دسکتاپ با همهٔ قابلیت‌های جدید سایت + کامیت‌های اختصاصی خودش مثل پنل سلامت باندل بشه و تکمیل بشه». این سند اثبات کامل‌بودن باندل در نسخهٔ 1.29.1 است؛ کامپایل نهایی `.exe` (نیازمند cargo/ویندوز) روی دستگاه مالک انجام می‌شود — در سندباکس زنجیرهٔ Rust نصب نیست.

## ۱. رانتایم مونت‌شده در نصاب — همه @1.29.1

مونتاژ: `node scripts/desktop/build-installer-runtime.mjs` — اجرا در 2026-12-12T16:25:26Z پس از موج دور ۷؛ راستی‌آزمایی `--check` (همهٔ هش‌ها) سبز. مقصد: `desktop/src-tauri/resources/engine/` — پاک‌سازی کامل پیش از کپی (rmSync) و ثبت در `engine-runtime-manifest.json` که PRECHECK سمت Rust (lib.rs) روی آن سدِ سخت می‌زند.

| جزء | اندازه | sha256 (۱۶ رقم اول) |
| --- | --- | --- |
| کل resources/engine | 21٫5MB (22,532,495B) | — |
| SPA سایت — public (۴۲۱ فایل، همهٔ قابلیت‌های موج‌های 1.28.x→1.29.1) | 9٫9MB (10,339,156B) | — |
| باندل ورکر اصلی (worker.js) | 4,706,312B | c9cb0656b35c9a11 |
| باندل ورکر بازی‌ها (games.js) | 1,555,440B | e0e612ac8cce8585 |
| engine-server (سایدکار موتور محلی) | 118,822B | dc7775066c7b35aa |
| ورکر مرکزی + schema.sql تجمیعی | 1,032,594B + 2,377,886B | 521d6574c2da64cd · 7c5e987f4b23e455 |
| سید D1 (163/163 مایگریشن + ۳ کاربر + ۸ کودک نمایشی mark‌دار «نمونه — » + ۹۱ نتیجهٔ چندهفته‌ای — تازه @1.30.0) | 2,445,312B | 896d59ca2a48487d |
| سایدکار node پین‌شده v22.23.5 (win-x64) | 87,077,704B | 247e9693d316da98 |

هم‌خوانی نسخه‌ها: `src/core/version.ts` و `worker/bundle.js` (APP_VERSION=1.29.1) و `desktop/src-tauri/Cargo.toml` و `tauri.conf.json` — همه 1.29.1 (بامپ ۳۰ جایگزینی).

## ۲. قابلیت‌های اختصاصی شاخهٔ دسکتاپ — همگی در باندل و سیم‌شده

- **پنل سلامت دو لایه:** (لایهٔ ۱) پنجرهٔ بوت `boot-dist/index.html` — pill وضعیت FSM (Ready/Degraded/Failed/Booting/Validating/Starting/Recovering/Restarting) با رویداد `engine:status` + poll `engine_status`، خودآزمایی ناهم‌نسخه‌ای موتور/پوسته، کارت شکست با سه کنش (تلاش دوباره/پوشه داده/کپی گزارش) و لینک پیکربندی ابری؛ (لایهٔ ۲) نمای `#/health-panel` در SPA (`views/health-panel.js` — فقط مدیر و فقط دسکتاپ) — پاکت engine_status با پورت‌ها و appVersion، هشدار واکنشی گپ نسخهٔ موتور/اپ، شش درگاه CP و سلامت D1؛ پین رفتاری `e2e-health-panel.test.ts` در دیوار سبز.
- **FSM و نگهبان:** حالت‌ها و `games_unhealthy` در lib.rs + watchdog با بازیابی خودکار و `engine_restart`.
- **install-manifest.json در پوشهٔ داده:** نسخه، زمان نصب، sha مانیفست رانتایم، فهرست فایل‌های گم‌شده — خوراک پنل سلامت و پشتیبانی.
- **پیوند ابری از بوت:** لینک کم‌رنگ `#/cloud-setup` فقط در حالت «موتور آماده» — نصب تازه هنوز ابر ندارد.
- **ابزارهای اختصاصی:** `update-verify.mjs` (راستی‌آزمایی به‌روزرسانی) · `installer-sim.mjs` (شبیه‌سازی نصاب) · `installer-hooks.nsh` (قلاب‌های NSIS) · capabilities پیش‌فرض · آیکون‌ها · حذف workerd بومی از نصاب (externalBin فقط node — تصمیم پایدارسازی ثبت‌شده).

## ۳. راستی‌آزمایی انجام‌شده

- `build-installer-runtime.mjs --check` — همهٔ خروجی‌ها و هش‌ها معتبر ✓
- `desktop:check` — همهٔ وارسی‌های ساختاری سبز (نسخه‌ها هم‌گام، NSIS فعال، resources سیم، فونت‌ها باندل، workerd حذف) — 11 گیت سبز در اجرای `gates:parallel --skip vitest` پس از اصلاح یک اموجی اسنادی (گیت ضد-slop آن را گرفته بود؛ متن‌ها پیش از دیوار صبح نوشته شده بودند).
- vitest کامل صبح @1.29.1 سبز (۴۱۱ فایل) — شامل پین‌های health-panel و e2e-clinical و بقیه.

## ۴. گام‌های بیلد نهایی روی دستگاه مالک (ویندوز)

```bash
npm ci
npm run build:client && node scripts/build-worker-bundle.mjs
npm run build:games-worker && npm run build:engine-server && npm run build:selfhost
node scripts/desktop/build-installer-runtime.mjs          # مونت + مانیفست
node scripts/desktop/build-installer-runtime.mjs --check  # راستی‌آزمایی هش‌ها
npm run gates:parallel                                    # دیوار کامل
cargo tauri build                                          # NSIS .exe روی ویندوز
```

## ۵. نکته‌های شناخته‌شده

- در `public/assets/dist` سه فایل boot وجود دارد (باقی‌ماندهٔ بیلدهای قبلی esbuild بدون پاک‌سازی)؛ `index.html` فقط boot آخرین بازسازی را اشاره می‌کند و مجموعهٔ ارجاع‌شده کامل و منسجم است — فقط وزن مردهٔ چند ده کیلوبایتی؛ پاک‌سازی dist در build-client به بعد ارائه موکول شد تا پیش از ارائه هیچ دست‌خوردی زنجیرهٔ بیلد ریسک نپذیرد.
- کامپایل Rust و امضای NSIS در این سندباکس ممکن نیست (cargo نصب نیست) — بستهٔ نهایی `.exe` با گام‌های §۴ روی دستگاه مالک ساخته می‌شود؛ رانتایم و پیکربندی تا آخرین بایت آماده و هش‌ثبت است.

## ۷. کراس‌کامپایل ویندوز در سندباکس — انجام شد (@1.30.0، 2026-12-12)

بند پیشین (Cargo نصب نیست) با زنجیرهٔ بدون-sudo به‌روز شد:

- **زنجیره:** Rust stable 1.100.1 (rustup در toolchain محلی) + تارگت `x86_64-pc-windows-gnu` + mingw-w64 استخراج‌شده از `.deb` دبیان بدون نصب (binutils + gcc-posix 14 + dev + common) — لینکر در `cargo/config.toml` سمت toolchain ثبت شد.
- **سه گلوهٔ ترمیم‌شده:** (۱) symlinkهای هدر dev به `share/mingw-w64/include` که بستهٔ `mingw-w64-common` را می‌خواستند؛ (۲) wrapperهای `stddef/stdint` GCC کراس؛ (۳) OOM لینک نهایی با `--no-keep-memory` و `--reduce-memory-overheads` (۴GB رم سندباکس).
- **نتیجه:** `cargo build --release --target x86_64-pc-windows-gnu` سبز در ~۳ دقیقه — `center-desktop.exe` (5,198,336B) با PE32+ GUI x86-64 معتبر؛ WebView2Loader.dll در زمان اجرا کنار exe بارگذاری می‌شود (در imports ثابت نیست — پویا).
- **بستهٔ قابل‌حمل تحویل‌شده:** `Markaz-Jame-Desktop-1.30.0-win64-portable.zip` (42,262,084B · sha256 2caf912f…5f44d74 · ۴۳۲ فایل): exe + `node.exe` (سایدکار v22.23.5) + WebView2Loader.dll + `resources/engine/` کامل @1.30.0 (۴۲۱ فایل public، باندل worker/games، سید mark‌دار 896d59ca) + README فارسی.
- **نصاب NSIS:** همچنان روی دستگاه مالک (§۴) — makensis/tauri-cli در سندباکس نیست؛ بستهٔ قابل‌حمل برای ارائه کافی است.

## ۶. پروب تک‌تک بازی‌ها در رانتایم نصاب — ۵۳/۵۳ سبز (@1.29.2)

اسکریپت دائمی `scripts/desktop/probe-installer-games.mjs` (موج ۱.۲۹.۲ — قبولی مرحلهٔ ۳ رودمپ). برای هر بازی سه ادعا:

1. **هم‌بایتی سورس↔مونت:** شمار فایل و مجموع بایت دیرِ بازی در `public/arcade/<slug>` با مونت نصاب یکسان است + هیچ فایلی یک‌سو گم/اضافه نیست.
2. **وضوح ارجاع‌ها:** همهٔ href/src محلی `index.html` در مونت حل می‌شوند (شامل `/assets/arcade/bridge/arcade-bridge.js` و پوستهٔ sd).
3. **پذیرش نتیجه:** اسلاگ بازی در ورکر مونت‌شده (bundles/worker.js یا games.js) حاضر است — نتیجه از پل arcade ثبت می‌شود.

پوشش: ۵۲ دیر arcade (۱۳ نیمهٔ جلسه + ۳۹ دیپ‌لینک sd) + **باشگاه ذهن (rehacom.js)** با پل نتیجهٔ خودش = ۵۳/۵۳ سبز؛ رجیستری جلسه (`SESSION_ARCADE_GAMES`) از سورس واقعی types.ts پارس و با مونت تطبیق داده می‌شود؛ خروجی JSON در `logs/probe-installer-games.json`. اجرای مجدد بعد از هر مونتاژ الزامی است (الگوی `--check` مانیفست).

## ۷. قفل انتشار @1.30.0 — پرواز کلی و شواهد (مراحل ۸–۱۰ رودمپ ارائه، 2026-12-12)

- **بازسازی و بازمونت کامل @1.30.0:** بامپ ۳۰ جایگزینی (1.29.3→1.30.0) + client dist + هر دو باندل ورکر + engine-server + selfhost + مونت رانتایم نصاب (۴۲۱ فایل؛ سید تازه با فیکسچرهای mark‌دار: 896d59ca2a48487d — 2,445,312B).
- **پروب ۵۳/۵۳ سبز** روی مونت @1.30.0 (دو اجرا) — هم‌بایتی/ارجاع/پذیرش نتیجه.
- **دیوار کامل ۱۳ گیت سبز در ۳۳۱٫۵ ثانیه** — گیت سیزدهم `presentation-ux` (ratchet پیلود ۲۳۴KB.gz) داخل دیوار؛ vitest کامل (۴۲۰ فایل، ۴٬۶۷۵+ تست) شامل ۳۳ تست تازهٔ موج ارائه.
- **دموی محلی از صفر:** `node scripts/reset-demo.mjs` → ۸ کودک، همه با پیشوند «نمونه — » (صفر ردیف غیرنمونه) · ۹۱ نتیجه · ۲ فاکتور فعال + ۱ ابطال‌شده · ۴ حضور · ۱ کمک.
- **قفل نسخهٔ زنده:** `/health` از قبل `version: APP_VERSION` می‌دهد — سلامت ×۳ با `version:1.30.0` طبق سند دیپلوی دقیقه‌ای، قفل «نسخهٔ زنده = نسخهٔ پروازشده» را ثبت می‌کند (گام مالک‌سو).
- **هم‌خوانی نسخه‌ها @1.30.0:** `src/core/version.ts` + `worker/bundle.js` + `Cargo.toml` + `tauri.conf.json` + `engine-runtime-manifest.json` (appVersion) — همه 1.30.0.
