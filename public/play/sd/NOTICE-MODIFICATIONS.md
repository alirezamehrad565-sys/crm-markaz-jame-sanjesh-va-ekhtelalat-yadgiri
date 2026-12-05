# NOTICE — تغییرات اعمال‌شده روی Synapse-Dojo (marked modifications)

مبنای وندور: `github.com/sedoglia/Synapse-Dojo` @ `e1f1a4b` (شاخهٔ main، کلون `--depth 1`)
لایسنس: PolyForm Noncommercial 1.0.0 (متن کامل در همین پوشه: `LICENSE`) — استفادهٔ غیرتجاری/آموزشی؛ فهرست کامل منابع در `docs/games/ATTRIBUTION.md` مخزن crm.
وضعیت: موج R1 (span) + موج R2 (flanker، corsi، span صوتی echo، بومی‌سازی fa) — قراردادها: `docs/games/sd-map/BRIDGE-DESIGN.md` و `docs/games/sd-map/PROTOCOL-V2.md`.

## فایل‌های تغییر یافته نسبت به upstream

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `src/bridge.ts` | جدید (R1، گسترش R2) | حالت headless با `?profile=clinic` روی game.html؛ مسیریابی `ex=<span|flanker|corsi>` + `variant=echo`؛ پروتکل postMessage (sd:ready/present/response/cancel) با گارد origin و تک‌ارسال؛ labels از والد (fallback کلیدهای fa خود SD)؛ بدون هیچ نوشتن در storage |
| `src/exercises/span.ts` | افزودن export (R1) + واریانت صوتی (R2) | `presentExternal(..., opts?)` — آزمایش با دنبالهٔ بیرونی؛ opts `{audio, digitMs}` → گفتن ارقام با speechSynthesis (voice فارسی با voiceschanged، سقف ~۱۲۰۰ms)؛ voice نبود ⇒ ارائهٔ دیداری داخل همان child و `evidence.audioUsed=false` |
| `src/exercises/flanker.ts` | افزودن export (R2) | `presentExternalFlanker(arrows, windowMs, labels, onDone)` — بستهٔ فلش بانک والد، پد دودکمه‌ای، نوار پنجرهٔ زمان، بدون بازخورد فوری در فاز assessment |
| `src/exercises/corsiGrid.ts` | جدید (R2) | `presentExternalCorsi(seq, flashMs, gapMs, windowMs, labels, onDone)` — شبکهٔ ۳×۳ row-major، چشمک توالی‌وار، جمع تپ مرتب؛ بدون نردبان/امتیاز |
| `src/gamePage.ts` | افزودن شرط (R1) | با `profile=clinic` فقط `import('./bridge')` می‌شود؛ منطق عادی صفحه دست‌نخورده |
| `src/style.css` | افزودن (R1+R2) | `direction:ltr` روی `.digits-display/.digits-slots` (فیکس RTL) + بلوک‌های چیدمان `.sd-bridge`، `.sd-flanker*`، `.sd-tiles/.sd-tile` |
| `src/locales/fa.ts` | اصلاح ۷ رشته (R1) + ۴۸ رشته (R2) | R1: واژگان span؛ R2: msit/matrix/echo/dualTask + fb.* — یکدستی رقم/عدد، لحن کودک، LRM برای رشته‌های الگویی؛ سیاست nu-latn محرک‌ها حفظ شد (سند: docs/games/sd-map/fa-review-R2.md) |

هیچ تغییر دیگری (فهرست بازی‌ها، امتیازدهی داخلی، دارایی‌ها، فایل‌های دیگر) اعمال نشده است. این پرونده باید کنار هر به‌روزرسانی وندور دوباره تولید/بررسی شود.

## 2026-12-05 — فعال‌سازی زبان فارسی و فونت وزیرمتن برای اجرای مستقیم روی سایت

برای آنکه کارفرما بتواند اپ را مستقیماً از سایت ما به‌صورت کامل فارسی (با فونت وزیرمتن) ببیند، این تغییرات کمینه اعمال شد. هیچ باندل فشرده یا منطق بازی تغییر نکرد؛ `lang` و `direction` سند را خود اپ برای زبان fa تنظیم می‌کند (بخش ui در باندل: `e.lang=i.data.settings.lang, e.dir=n().rtl?'rtl':'ltr'`).

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `assets/sd-fa-boot.js` | جدید | اسکریپت بیرونی هم‌مبدأ (سازگار با CSP `script-src 'self'`؛ بدون اسکریپت inline) که پیش از بوت ماژول اصلی اجرا می‌شود و `settings.lang` را روی `fa` در کلید localStorage `synapse-dojo/v1` تنظیم می‌کند تا رابط در همهٔ حالت‌ها (بازدید اول و بازدیدهای بعدی) فارسی شود |
| `assets/sd-fa-font.css` | جدید | `@font-face` وزیرمتن به فایل‌های هم‌مبدأ `/assets/fonts/vazirmatn-fa-regular.woff2` و `/assets/fonts/vazirmatn-fa-bold.woff2` + بازنویسی کمینهٔ `font-family` روی html/body/button/input/select/textarea با حفظ fallbackهای اصلی اپ |
| `index.html` | افزودن ۲ تگ | `<link rel="stylesheet" href="/play/sd/assets/sd-fa-font.css">` و `<script src="/play/sd/assets/sd-fa-boot.js"></script>` درج‌شده پیش از تگ ماژول اصلی؛ هیچ چیز دیگری تغییر نکرد |
| `game.html` | افزودن ۲ تگ | همان دو تگ، درج‌شده پیش از تگ ماژول بازی |

سازوکار انتخاب زبان در اپ: پارامتر `?lang=` فقط در اولین بازدید (نبودن پروفایل ذخیره‌شده) پذیرفته می‌شود و در غیر آن `settings.lang` پروفایل localStorage به کار می‌رود؛ به همین دلیل قفل‌سازی پیش از بوت روی کلید پروفایل انجام شده است. لینک پیشنهادی برای راه‌انداز: `play/sd/index.html?lang=fa` (پارامتر صرفاً حالت اولین بازدید را هم تضمین می‌کند و اپ آن را از نشانی پاک می‌کند).

## 2026-12-05 — موج un-slop نمایشی: آیکون برداری + فونت متغیر + لینک عمیق (لایهٔ نمایش، صفر تغییر منطق)

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `assets/sd-fa-ui.js` | جدید | جایگزینی نمایشیِ ایموجی‌های رابط (کارت تمرین‌ها، نشان‌ها، راهنما، HUD، فیدبک‌ها) با SVG داخلی هم‌مبدأ از طریق MutationObserver؛ نمادهای محتوایی بازی‌ها (استخر جفت‌ها/حافظه/…—حدود ۲۰۰ نویسهٔ استخریموجی) عمداً دست‌نخورده می‌مانند و نشانه‌های تایپوگرافی (← → ↻ ● ★ ✓ ✗) عوض نمی‌شوند؛ بخش دوم: پارامتر `?ex=<id>` → ناوبری نمایشی تا صفحهٔ معرفی همان تمرین (کلیک مصنوعی روی کارت باشگاه، بدون نوشتن در پروفایل؛ نیت در sessionStorage تا ۲۰ ثانیه) |
| `assets/sd-fa-font.css` | افزودن | face متغیر وزیرمتن (`Vazirmatn-Variable.woff2`، وزن ۱۰۰–۹۰۰) برای تیترهای ۸۰۰/۹۰۰ بدون faux-bold + قواعد اندازهٔ `.sd-ico` |
| `guide.html` | افزودن ۳ تگ | فونت + boot + ui — صفحهٔ راهنما پیش از این بدون وزیرمتن و قفل زبان بود |
| `index.html` / `game.html` | افزودن ۱ تگ | `<script src="/play/sd/assets/sd-fa-ui.js" defer>` |

## 2026-12-05 — موج اتصال به موتور نتایج arcade (صفر تغییر منطق، ناظر بیرونی روی پروفایل)

تمرین‌های سیناپس‌دوجو حالا از جلسهٔ درمانگر صادر می‌شوند و نتیجه‌شان به موتور ثبت نتایج arcade (`POST /api/arcade/:token/results` → جدول `arcade_results` → خلاصهٔ سشن و پروفایل دانش‌آموز) می‌نشیند. قرارداد کامل: `docs/games/SD-RESULTS-BRIDGE.fa.md`.

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `assets/sd-fa-results.js` | جدید | ناظر بیرونی: با `?bridge=<token>` (توکن جلسه) فعال می‌شود، نوشتنِ run تازهٔ وندور در پروفایل `synapse-dojo/v1` را می‌بیند و با `ArcadeBridge.report` بارنامهٔ `sd-<ex>-fa` می‌فرستد؛ بدون توکن کاملاً منفعل — اجرای مستقل صفر تماس arcade |
| `game.html` | افزودن ۲ تگ | `<script src="/assets/arcade/bridge/arcade-bridge.js">` + `<script src="/play/sd/assets/sd-fa-results.js">` پیش از تگ ماژول بازی |
| `assets/sd-redirect.js` | جدید | پرش هم‌مبدأ از مسیر یکنواخت `/arcade/sd-<id>-fa/` به `game.html` با حفظ `bridge/ai` + افزودن `ex` و `slug` |
| `public/arcade/sd-*-fa/index.html` | جدید (۴۰ صفحه) | صفحهٔ ریدایرکت یکنواخت مسیر arcade (مولد: `scripts/gen-sd-arcade-pages.mjs`) — سرویس سشن لینک فعالیت را همان `/arcade/<slug>/` می‌سازد |

هیچ باندل، اسکورینگ یا فایل بازی تغییر نکرد؛ `duration_ms` را پل استاندارد arcade می‌سنجد و «ناتمام» را خودش در pagehide می‌فرستد. سنجه‌های نتیجه: `sd_detail` (خلاصهٔ فارسی خود وندور) و اختیاری `sd_level` — اسکیمای سروری فقط دو کلید افزودنی (شاخهٔ `sd-*` در `arcade-schema.ts`).

## 2026-12-05 — موج پخش‌کنندهٔ درون‌اپ: اجازهٔ فریم هم‌مبدأ + تحمیل تم تیره و حالت embed

برای آنکه پخش‌کنندهٔ fullscreen اپ مرکز بتواند صفحات وندور را در iframe هم‌مبدأ باز کند و تم/کروم در حالت تعبیه کنترل شود، این تغییرات کمینه روی فایل‌های متعلق به ما اعمال شد؛ صفر تغییر در باندل‌های وندور.

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `_headers` (همین پوشه) | اصلاح ۲ مقدار | روی قاعدهٔ `/*`: `X-Frame-Options: DENY` → `SAMEORIGIN` و در CSP خودِ وندور `frame-ancestors 'none'` → `'self'`؛ فریم از مبدأ دیگر همچنان بسته است. سایر قواعد (کش، noindex و…) دست‌نخورده |
| `public/_headers` (ریشهٔ مخزن) | افزودن قاعده | قاعدهٔ اختصاصی `/play/sd/*` بلافاصله پس از بلاک `/arcade/*`: `X-Frame-Options: SAMEORIGIN` + CSP عیناً کپی‌شده از `_headers` وندور با تنها تغییرِ `frame-ancestors 'self'`. چون در Workers Assets تنها `_headers` ریشه اعمال می‌شود، این قاعده نسخهٔ اجرایی سیاست وندور است و برای هم‌خوانی، در هر دو فایل یکسان نگه داشته می‌شود؛ طبق درس «دقیقاً یک CSP/XFO برای هر مسیر» در همان فایل، بررسی شد هیچ قاعدهٔ دیگری روی `/play/sd/*` منطبق نیست |
| `assets/sd-fa-boot.js` | افزودن بلوک | پس از قفل زبان: خواندن `embed` و `theme` از `location.search`؛ با `theme=dark` یا `embed=1` نشانهٔ `data-sd-theme="dark"` و با `embed=1` نشانهٔ `data-sd-embed="1"` بلافاصله (پیش از رنگ‌شدن وندور) روی `<html>` ست می‌شود. کشف مستند: وندور هیچ `settings.theme` ندارد (تنها `settings.lang` و `settings.bigText` در باندل‌ها خوانده می‌شوند؛ رشتهٔ dark در هیچ باندلی نیست) و تم تیرهٔ وندور فقط با `@media (prefers-color-scheme: dark)` در `nav-BMBFF7NN.css` اعمال می‌شود — بنابراین forcing روی پروفایل ممکن نیست و با نشانهٔ `<html>` + CSS افزوده انجام شد |
| `assets/sd-fa-font.css` | افزودن ۲ بلوک | ۱) بلوک `html[data-sd-theme="dark"]` با مقادیر عیناً برابرِ توکن‌های تیرهٔ خود وندور (از بلاک تیرهٔ `:root` در nav-BMBFF7NN.css) + `color-scheme: dark` — انتخابگر از `:root` وندور خاص‌تر است و در هر دو حالت سیستم برنده می‌ماند؛ ۲) بلوک `html[data-sd-embed="1"]`: پنهان‌سازی فقط کروم وندور (`header.topbar` با دکمهٔ بازگشت، `.social-links`، padding صفحهٔ `.page`، سقف عرض `#app`) + پس‌زمینهٔ تیرهٔ بدنه ضد فلش سفید؛ سطح بازی هرگز پنهان نمی‌شود |
| `assets/sd-redirect.js` | افزودن دفاعی | passthrough کامل پرس‌وجو قبلاً `embed`/`theme` را حفظ می‌کرد (تأیید شد)؛ دو خط دفاعی افزود تا اگر پرس‌وجوی اصلی ناقص بود، هدف همیشه `&embed=1` و `&theme=dark` را داشته باشد. منطق پرش دست‌نخورده |

صفر تغییر منطقی در اپ وندور؛ هر دو نشانه صرفاً توسط CSS افزودهٔ ما مصرف می‌شوند. این پرونده باید کنار هر به‌روزرسانی وندور دوباره تولید/بررسی شود.

## 2026-12-05 — موج بازنشانه‌گذاری پرش arcade به دیپ‌لینک SPA + تزریق پل نتایج روی خود SPA

ممیزی زندهٔ موج ۱.۲۷.۱۳۹ نشان داد قالب `game.html` وندور در این مخزن بدنه ندارد (بدنه فقط `<!--seo-body-->` است که pipeline وندور per-exercise جایگزین می‌کند و ما هرگز جایگزین نکردیم)؛ پس `/play/sd/game.html?ex=<id>` صفحهٔ خالی می‌دهد. هدف پرش، مسیرهای arcade و سشن درمانگر، به دیپ‌لینک خود SPA بازنشانه‌گذاری شد؛ رابط تمرین داخل SPA با نیت `?ex=` (کلیک مصنوعی روی کارت تمرین در باشگاه — همان سازوکار موج un-slop) باز می‌شود.

| فایل | نوع تغییر | شرح |
| --- | --- | --- |
| `assets/sd-redirect.js` | اصلاح هدف | هدف پرش از `/play/sd/game.html?ex=…` به `/play/sd/?ex=<id>&locale=fa&<پرس‌وجوی حفظ‌شده>&slug=sd-<id>-fa`؛ اعتبارسنجی شناسه، passthrough کامل پرس‌وجو (bridge/ai/embed/theme)، دو خط دفاعی embed/theme و `location.replace` عیناً قبلی ماند — این ردیف، هدفِ ردیف موج ۱.۲۷.۱۳۷ (به game.html) را منسوخ می‌کند |
| `index.html` | افزودن ۲ تگ | همان دو تگ `game.html` (موج ۱.۲۷.۱۳۷) بلافاصله پس از تگ `sd-fa-ui.js` و پیش از ماژول اصلی: `<script src="/assets/arcade/bridge/arcade-bridge.js">` + `<script src="/play/sd/assets/sd-fa-results.js">` — تا سشن درمانگر و ناظر نتایج (با `?bridge=`/`?slug=`) روی خود SPA هم فعال باشند؛ تزریق هم‌کلاسِ تگ‌های boot/ui قبلی، صفر تغییر در باندل وندور |

هیچ باندل وندور (main-*/nav-*/ui-*/game-*) تغییر نکرد؛ `sd-fa-results.js` و `arcade-bridge.js` پارامترها را زمان اجرای تگ (پیش از بوت ماژول وندور) از `location.search` می‌خوانند و نظرسنجی پروفایل مستقل از نمای فعال SPA است. این پرونده باید کنار هر به‌روزرسانی وندور دوباره تولید/بررسی شود.
