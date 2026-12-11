# گزارش تست ادغام موج ۱ — تیم تست (R1-T1)

- مخزن: /home/z/my-project/gh-work — شاخه main — کامیت سر 63beb5b (هر ۸ شاخهٔ wave1 ادغام‌شده)
- وضعیت کارگاه پیش از اجرا: سه فایل build خرده (public/index.html، worker/bundle.js، worker/games-bundle.js) از قبل تغییرکرده بودند؛ تیم تست هیچ فایل سورس/تستی را تغییر نداده و چیزی کامیت نکرده است.
- تاریخ اجرا: 2026-12-03

## ۱. جدول گیت‌ها — اعداد واقعی

| گیت | فرمان | کد خروج | نتیجهٔ واقعی |
|---|---|---|---|
| سوئیت کامل | npx vitest run | ۱ (سرخ) | ۳۵۹۸ آزمون = ۳۵۹۱ گذر / ۷ مردود در ۵ فایل (۳۴۱ فایل گذر از ۳۴۶)؛ مدت ۲۷۰٫۴۱ ثانیه |
| qa:games | npm run qa:games (با vitest داخلی کامل) | ۱ (سرخ) | passed:false — ۲۵ سناریو: ۱۹ گذر (۱۰ بوت، ۳ ری‌پلی، ۵ ناوردا)، ۱ مردود (vitest:full)، ۲ ثبت‌شده (schulte-replay و screenshot:kinds)؛ نقض قاعده: ۰ |
| کنتراست AA | npm run contrast-check | ۰ (سبز) | ۳۴ جفت × ۲ تم = ۶۸ سنجش؛ ۶۵ سبز + ۳ مجازِ ثبت‌شده؛ تخلف ۰ |
| زبان کاربر | npm run ui-voice-check | ۰ (سبز) | ۸۹ فایل، ۳۴۰۵۵ رشتهٔ رندرشونده؛ یافتهٔ قرمز ۰ |
| دود بازی‌ها | npm run smoke:games | ۰ (سبز) | ۴/۴ سبز (health 200، packages 401 و 200، me 200) |
| هش CSP | npm run check:csp-hash | ۰ (سبز) | ۱ بلاک inline ↔ ۱ هش ثبت‌شده |
| سازگاری D1 | npm run check:d1 | ۰ (سبز) | ۱۳/۱۳ سبز؛ اسکیمای ۱۴۴ مایگریشن؛ ۱۰۷ جدول + ۱۴۹ ایندکس؛ اجرای دوم ۹۹۴ دستور بی‌خطا |
| همگامی MIGRATIONS.md | npm run check:migrations-doc | ۱ (سرخ) | ۱ فایل بی‌سطر: 0146_results_columns.sql |
| رجیستری مسیرها | npm run check:route-registry | ۱ (سرخ) | ۲ مغایرت: ۴ مسیر افزوده در src/domain/games/routes.ts + totalEndpoints ۴۴۲→۴۴۶ |
| دود موتور | npm run engine:smoke | ۰ (سبز) | ۲۸ سبز / ۰ سرخ (فاز ۲ کامل) |
| adapter | npm run engine:adapter | — | این اسکریپت وجود ندارد (npm error: missing script در stderr؛ با 2>/dev/null خروجی تهی)؛ معادل واقعی smoke:engine:adapter: کد ۰، ۲۸ سبز / ۰ سرخ |

خلاصه: ۸ گیت سبز، ۳ گیت سرخ (vitest، check:migrations-doc، check:route-registry) و qa:games که به‌دلیل vitest داخلی سرخ است اما صفر نقض قاعده دارد. هیچ مردودی تازه‌ای فراتر از همان ۷ مورد معلوم پیدا نشد.

## ۲. فهرست کامل ۷ مردودی

| # | فایل | آزمون | ادعای مردود |
|---|---|---|---|
| ۱ | src/__tests__/front-ux-pro-max.test.ts | لمس: کنترل‌های فونت‌ریز scoped (sess-note/ot-skill) هم 16px روی لمس | tail views.css ندید به /\.sess-note__actions \.select[^}]*font-size:\s*16px/ |
| ۲ | همان فایل | لمس: wgrid__cell ≥24px | tail ندید به /\.wgrid__cell\s*\{\s*height:\s*2[4-9]px/ |
| ۳ | همان فایل | لمس: exb-dom__chev ≥24px | tail ندید به /\.exb-dom__chev\s*\{\s*width:\s*(2[4-9]\|3\d)px…/ |
| ۴ | src/application/__tests__/e2e-games-stages.test.ts | پایان کامل و درست: سه ستاره، گذار، و کارت پایان ستاره‌دار (سطر ۱۴۴) | HTML صفحهٔ /m/:token نداشت '<div class="stage-done">' — صفحه حالا '<div class="stage-done play-endcard">' دارد |
| ۵ | src/__tests__/front-12753-report-export.test.ts | 0122_report_snapshots.sql با سندگیت همگامی MIGRATIONS.md هم‌خوان است (سطر ۲۰) | سند نداشت «شمارهٔ بعدی = \`0147\`» — سند «شمارهٔ بعدی = \`0146\`» دارد |
| ۶ | src/__tests__/front-gate-hygiene.test.ts | سقف پین‌های متنِ سورس فرانت (ratchet) | ۹۹۵ پین شمرده شد > سقف ۸۲۹ |
| ۷ | src/__tests__/route-registry.test.ts | مانیفست با اسکن سورس هم‌گام است | خروجی گیت سرخ (همان ۴ مسیر + ۴۴۲→۴۴۶) |

## ۳. ریشه‌یابی دقیق (A تا E)

### A — سه گیت لمس front-ux-pro-max (ریشه: پنجرهٔ slice(-18000) از پشتِ سر گم شد؛ قواعد سالم‌اند)

- آزمون فقط ۱۸هزار کاراکتر انتهایی views.css را می‌بیند: `views.slice(-18000)` (سطرهای ۳۲، ۳۸، ۴۳). این قرارداد «قواعد لمسی تازه در انتهای فایل» است.
- قواعد موردادعا دست‌نخورده و درست‌اند؛ بلاک `@media (pointer: coarse)` با چهار گزینشگر (.wgrid و .wgrid__cell با height: 24px و .exb-dom__chev با 28×28 و .sess-note__actions .select و .ot-skill__prompt .select با font-size: 16px) در کاراکتر ۱۸۶٬۵۸۳ فایل است؛ طول فایل ۲۰۵٬۹۵۰ کاراکتر → فاصله از انتها ۱۹٬۳۶۷ کاراکتر.
- آغاز پنجرهٔ ۱۸هزارتایی روی کاراکتر ۱۸۷٬۹۵۰ است؛ یعنی بلاک ۱٬۳۶۷ کاراکتر بیرونِ پنجره مانده است.
- فرض «جابه‌جایی بلاک coarse» درست نبود؛ هیچ چیز جابه‌جا نشد. شاخهٔ bank-ui (کامیت 353a4eb روی شاخه، ادغام 2bfc1ba روی main) دقیقاً ۴٬۴۹۴ کاراکتر CSS گمک (gmk-agetabs، gmk-path، gmk-tier و یک بلاک pointer:coarse مخصوص گمک) را به انتهای فایل افزود؛ فایل از ۲۰۱٬۶۱۱ به ۲۰۶٬۱۰۵ کاراکتر رسید و بلاک قدیمی coarse را از «۱۴٬۸۷۳ تا انتها» به «۱۹٬۳۶۷ تا انتها» هل داد. پارسِر تست هم خراب نشده و قاعده‌ای هم از CSS حذف نشده است.
- راهکار حداقلی درست (تغییر فقط در views.css): همان بلاک ۳۰۹ کاراکتری `@media (pointer: coarse)` (چهار گزینشگر بالا) را به انتهای فایل، پس از بلاک pointer:coarse گمک، منتقل کنید. با این کار فاصلهٔ بلاک از انتها ≤۳۰۹ می‌شود و هر سه regex سبز می‌شوند؛ تداخل کاسکاد هم ندارد (گزینشگرهای گمک و این چهار گزینشگر ناهم‌نام‌اند).
- راهکار جایگزین (تغییر تست): پنجره را در front-ux-pro-max.test.ts از ۱۸۰۰۰ به ۲۰۰۰۰ ببرید. اما این گیت آگاهانه «تازه‌ترین‌ها در انتهای فایل» را قفل کرده و سه آزمون دیگر همین قرارداد را فرض می‌کنند؛ پس جابه‌جایی بلاک در CSS ترجیح دارد.

### B — «پایان کامل و درست» در e2e-games-stages (ریشه: پین HTML کهنه؛ نه پس‌رفت پیشرفت، نه خطای band_caps)

- مردود در سطر ۱۴۴ است: `expect(html).toContain('<div class="stage-done">')`. تمام ادعاهای منطقیِ پیش از آن گذر کرده‌اند: playStageResult.index=1، stars=3، passed=true، next_title_fa=«تمرین»، stars_total=3؛ و HTML نشان می‌دهد نشان «مرحلهٔ ۱ — گرم‌کردن» با سه ستارهٔ روشن، «این مرحله را کامل کردی!»، «مرحلهٔ بعدی: تمرین» و «مجموع ستاره‌های تو: ۳» همگی رندر شده‌اند. یعنی موتور پیشرفت کاملاً درست کار می‌کند.
- منبع تغییر: کامیت a508c71 (شاخهٔ child-visual) در src/domain/games/page.ts سطر ۱۸۰ کارت پایان را از `<div class="stage-done">` به `<div class="stage-done play-endcard">` (به‌همراه play-endcard__title و play-map و …) ارتقا داد و هم‌زمان front-play-gates.test.ts را با پین‌های play-endcard به‌روز کرد، اما سطر ۱۴۴ همین فایل e2e از قلم افتاد.
- دربارهٔ band_caps: کودک سناریو ۸ ساله است → باند «7-12» → در GONOGO_BAND_CAPS (registry.ts سطر ۵۲۰–۵۲۱) سقف این باند null است؛ cappedStageIndexOf با cap=null همان اندیس را برمی‌گرداند. پس نردبان سنی هیچ اثری در این مردود ندارد. قضاوت: اشتباه در سمتِ تست است (پین کهنه)، نه موتور.
- نکتهٔ مهندسی مهم: ادعاهای منفی سطر ۱۷۷ و ۱۹۸ (`not.toContain('<div class="stage-done">')`) با مارک‌آپ تازه «کور» می‌شوند — اگر روزی کارت پایان برای جلسهٔ ناقص رندر شود، رشتهٔ قدیمی دیگر هرگز تطبیق نمی‌کند. این پین‌های منفی هم باید به پیشوند '<div class="stage-done ' به‌روز شوند تا معنا بمانند.
- رفع: در src/application/__tests__/e2e-games-stages.test.ts سطر ۱۴۴ به `toContain('<div class="stage-done play-endcard">')` یا `toContain('<div class="stage-done ')` و سطرهای ۱۷۷ و ۱۹۸ به `not.toContain('<div class="stage-done ')`.

### C — همگامی MIGRATIONS.md (ریشه: ردیف ۱۴۶ اصلاً نوشته نشد؛ برخلاف فرض مأموریت)

- واقعیت مخزن: docs/MIGRATIONS.md هیچ ردیفی برای 0146 ندارد (فهرست جدول با ردیف ۱۴۵ تمام می‌شود) وCoordinator ادعای «افزودن ردیف ۱۴۶» محقق نشده است. فایل migrations/0146_results_columns.sql (چهار ستون فقط-افزودنی روی game_sessions + ایندکس گروه) موجود است؛ شمار واقعی فایل‌ها ۱۴۴ است.
- دو نقطهٔ شکست:
  - گیت اسکریپتی check:migrations-doc.mjs فقط وجود نام فایل را در سند می‌خواهد: «0146_results_columns.sql» پیدا نمی‌شود → سرخ.
  - آزمون front-12753 سطر ۲۰ بزرگ‌ترین شمارهٔ فایل‌ها را می‌گیرد (۱۴۶) و می‌خواهد سند «شمارهٔ بعدی = \`0147\`» را داشته باشد؛ سند در بند ۱ بخش شماره‌گذاری (سطر ۲۳۵) هنوز «شمارهٔ بعدی = \`0146\`» می‌گوید → سرخ.
- «diff های +10/+114/+144» در خروجی فقط نمایش تفاوت vitest بین رشتهٔ کوتاه موردانتظار و کل سند است؛ هیچ ارتباطی به ردیف‌های ۱۰/۱۱۴/۱۴۴ ندارد. قالب ردیف هم مشکل ندارد — ردیفی وجود ندارد که قالبش خراب باشد.
- ویرایش دقیق سند که هر دو را سبز می‌کند:
  1. افزودن ردیف پس از ردیف ۱۴۵ با همان قالب چهارستونی جدول («| # | نام فایل | خلاصهٔ یک‌خطی هدف | وضعیت |»): «| 146 | \`0146_results_columns.sql\` | موتور محاسبهٔ نتایج بازی‌ها (R1-V3) — چهار ستون فقط-افزودنی روی game_sessions: results_json (خروجی موتور نتایج، جدا از summary_json)، results_version، session_group_id و activity_index برای نشست چندفعالیتی تبلت + ایندکس idx_game_sessions_group — بدون DELETE و بدون ستون تازه روی game_attempts و game_packages (قانون ۷ RULES.md) | در انتظار اعمال در چرخهٔ انتشار بعدی |»
  2. ویرایش بند ۱ بخش شماره‌گذاری (سطر ۲۳۵): «شمارهٔ بعدی = \`0146\`» → «شمارهٔ بعدی = \`0147\`» و روایت متن («جدیدترین شمارهٔ مصرف‌شده 0145 است …») به «جدیدترین شمارهٔ مصرف‌شده 0146 است (موتور محاسبهٔ نتایج بازی‌ها)؛ پیش از آن 0145 (retire موج ۰) …».

### D — رچت پین فرانت (ریشه: یک فایل تازه با ۱۷۰ پین)

- شمار واقعی با همان الگوریتم گیت: ۹۹۵ پین در ۷۴ فایل front-*.test.ts (پیام گیت همین را می‌گوید). مبنای پیش از موج ۱ (کامیت 1273c47) دقیقاً ۸۲۹ است — یعنی دلتای موج ۱ دقیقاً ۱۶۶+ است و به تفکیک:
  - front-session-mode.test.ts (فایل تازهٔ شاخهٔ session-mode): 0→۱۷۰ (۱۶۹ پین روی src=session-mode.js + ۱ پین روی gamesView=games.js) — تنها ریشهٔ اصلی.
  - front-games-ui.test.ts: ۸۴→۸۰ (بازنویسی بانک بازی‌ها ۴ پین کم کرد).
- جایی که ثابت زندگی می‌کند: src/__tests__/front-gate-hygiene.test.ts — عنوان آزمون («سقف پین‌های متنِ سورس فرانت: ۸۲۹ …»)، متن پیام (مبنای شمارشی) و `.toBeLessThanOrEqual(829)`.
- سازوکار مجاز: بله — پیام خودِ گیت تصریح می‌کند «اگر سقف را تغییر داده‌اید این ثابت را به همان عدد تازه تغییر دهید»؛ و الگوی ثبتِ قبلی (بامپ ۸۰۲→۸۲۹ در کامیت 63958a3، انتشار ۱.۲۷.۱۲۷) دقیقاً همین بود: سه‌تاییِ عنوان/پیام/ثابت با ثبت مبنا در متن پیام («مبنا ۸۰۲ از موج‌های قبلی + ۲۷ پین …»).
- بامپ پیشنهادی: به ۹۹۵ با متن «مبنا ۸۲۹ + ۱۷۰ پین حالت جلسهٔ درمانگر موج ۱ − ۴ پین بازنویسی بانک بازی‌ها». نکتهٔ کیفیت: ۱۷۰ پین در یک فایل دقیقاً همان الگوی «پین آرایشی» است که گیت می‌خواهد کم شود؛ فایل از قبل بخش رفتاری دارد (import مستقیم validateSlots و estimateLabel و queueItemsOf و frameSrcFor) و در انتشارهای بعد باید پین‌های متنی‌اش به ادعاهای رفتاری این same imports برسند و رچت پلکانی پایین بیاید.

### E — رجیستری مسیرها (چهار ثبت جامانده)

- مسیرهای واقعی از سورس src/domain/games/routes.ts (سطرهای ۲۶۷–۲۹۱) — همه با requireRole('manager', 'therapist'):
  - POST /api/games/session-links (ساخت گروه نشست تبلت؛ 201)
  - GET /api/games/session-links/:sessionId/results (خواندن نتایج؛ پارامتر واقعی :sessionId است، نه :id)
  - POST /api/games/session-links/:sessionId/revoke
  - POST /api/games/sessions/summary (zod + audit + persist)
- مانیفست فعلی docs/route-registry.json برای src/domain/games/routes.ts فقط ۳۰ ثبت دارد (GET ۱۳ / POST ۱۷) و summary: totalEndpoints=442، byLayer={domain:331، application:96، other:15}، byMethod={get:184، post:172، …}.
- پس از اجرای `node scripts/check-route-registry.mjs --update` مانیفست می‌شود: چهار ثبت بالا به endpoints ماژول بازی‌ها، counts همان ماژول GET ۱۴ / POST ۱۸، totalEndpoints=446، byLayer.domain=335، byMethod.get=185 و byMethod.post=173؛ شمار ماژول‌ها همان ۵۶ می‌ماند (ماژول تازه‌ای ساخته نشده).
- هشدار هم‌گامی: آزمون src/__tests__/route-registry.test.ts ثابت‌های ۴۴۲/۳۳۱/۹۶/۱۵/۵۶ را پین کرده (سطرهای ۱۷–۲۶). اجرای --update به‌تنهایی آزمون دوم را سرخ نگه می‌دارد؛ باید هم‌زمان پین‌های همین آزمون به ۴۴۶ و domain 335 بامپ شود (application و other و شمار ماژول‌ها بی‌تغییر).

## ۴. یافته‌های تازهٔ فراتر از فهرست معلوم

- اسکریپت npm با نام engine:adapter وجود ندارد؛ فرمان درستِ موجود smoke:engine:adapter است (هر دو ۲۸/۲۸ سبز). پیشنهاد: یا alias در package.json یا اصلاح فرمان گیت در سند تیم.
- جدول «وضعیت کلی» MIGRATIONS.md می‌گوید «تعداد فایل‌های مایگریشن ۱۳۹ (به‌روز ۲۰۲۶-۱۱-۳۰)»؛ شمار واقعی الان ۱۴۴ است — کهنه اما گیت‌نشده (بهداشت سند).
- qa:games گزارشش را در docs/qa می‌نویسد که git-ignored است (خودکار تمیز می‌ماند)؛ test-results/ خالی از playwright در کارگاه مانده.
- دود qa:games نشان داد replay شولته و screenshot:kinds فقط «ثبت‌شده»اند (زیرخط طلایی هنوز ضبط نشده) — وضعیت از پیش موجود، نه رگرسیون موج ۱.

## ۵. فهرست رفع دسته‌بندی‌شده

### P1 — مسدودکنندهٔ انتشار؛ مکانیکی و کم‌ریسک (باید پیش از هر بامپ انجام شود)

| کد | فایل(ها) | تغییر پیشنهادی | ریسک | راستی‌آزمایی |
|---|---|---|---|---|
| P1-1 | docs/MIGRATIONS.md | دو ویرایش بند C: افزودن ردیف «| 146 | `0146_results_columns.sql` | … | در انتظار اعمال در چرخهٔ انتشار بعدی |» پس از ردیف ۱۴۵ + تغییر بند ۱ به «شمارهٔ بعدی = \`0147\`» با روایت تازه | صفر — فقط سند | npm run check:migrations-doc و npx vitest run src/__tests__/front-12753-report-export.test.ts |
| P1-2 | docs/route-registry.json (تولید با اسکنر) و src/__tests__/route-registry.test.ts | اجرای node scripts/check-route-registry.mjs --update (افزودن ۴ ثبت: POST /api/games/session-links و GET /api/games/session-links/:sessionId/results و POST /api/games/session-links/:sessionId/revoke و POST /api/games/sessions/summary؛ totalEndpoints ۴۴۶) + بامپ پین‌های آزمون به 446 و domain:335 | کم — مانیفست خروجی خود اسکنر است؛ پین آزمون هم‌زمان بامپ شود تا سرخ دنباله‌دار نماند | npm run check:route-registry و npx vitest run src/__tests__/route-registry.test.ts |

### P2 — مردودی‌های گیت که تصمیمِ صاحب‌کار می‌خواهند (رفع پیشنهادی صریح داده شده)

| کد | فایل(ها) | تغییر پیشنهادی | ریسک | راستی‌آزمایی |
|---|---|---|---|---|
| P2-1 | public/assets/css/views.css | انتقال بلاک ۳۰۹ کاراکتری «@media (pointer: coarse)» حاوی .wgrid و .wgrid__cell (height: 24px) و .exb-dom__chev (28×28) و .sess-note__actions .select و .ot-skill__prompt .select (font-size: 16px) از جایگاه فعلی (کاراکتر ۱۸۶٬۵۸۳) به انتهای فایل، پس از بلاک pointer:coarse گمک | کم — CSS دست‌نخورده می‌ماند؛ فقط ترتیب؛ گزینشگرها ناهم‌نام‌اند و کاسکاد تغییری نمی‌کند؛ تست هم نباید تغییر کند | npx vitest run src/__tests__/front-ux-pro-max.test.ts (هر سه گیت لمس) و npm run contrast-check |
| P2-2 | src/application/__tests__/e2e-games-stages.test.ts | سطر ۱۴۴: به‌روزرسانی پین به '<div class="stage-done play-endcard">' (یا پیشوند '<div class="stage-done ')؛ سطرهای ۱۷۷ و ۱۹۸: پین منفی به 'not.toContain(\'<div class="stage-done \')' تا با مارک‌آپ تازه بی‌اثر نشود | کم — منطق پیشرفت سالم است (همهٔ ادعاهای playStageResult گذر می‌شوند)؛ فقط پین HTML همگام می‌شود | npx vitest run src/application/__tests__/e2e-games-stages.test.ts |
| P2-3 | src/__tests__/front-gate-hygiene.test.ts | بامپ رچت ۸۲۹→۹۹۵ در سه‌تاییِ عنوان (۹۹۵) و متن مبنا («مبنا ۸۲۹ + ۱۷۰ پین حالت جلسهٔ درمانگر موج ۱ − ۴ پین بازنویسی بانک») و toBeLessThanOrEqual(995) — طبق صلاح خود گیت و الگوی ثبت ۸۰۲→۸۲۹ | کم در کوتاه‌مدت؛ ریسک بلندمدت: تثبیت الگوی پین سنگین در session-mode — باید در انتشارهای بعد رفتاری و پایین کشیده شود | npx vitest run src/__tests__/front-gate-hygiene.test.ts |

### P3 — بهداشت و پیگیری (مسدودکننده نیست)

| کد | فایل(ها) | تغییر پیشنهادی | ریسک | راستی‌آزمایی |
|---|---|---|---|---|
| P3-1 | public/assets/js/views/session-mode.js و src/__tests__/front-session-mode.test.ts | در یک انتشار بعدی: کاهش پین‌های متنی با تبدیل به ادعاهای رفتاری روی همین importهای موجود (validateSlots و estimateLabel و queueItemsOf و frameSrcFor) و پایین‌کشیدن پلکانی رچت | متوسط — بازنویسی تست؛ باید بدون کاهش پوشش باشد | npx vitest run src/__tests__/front-session-mode.test.ts src/__tests__/front-gate-hygiene.test.ts |
| P3-2 | docs/MIGRATIONS.md | به‌روزرسانی جدول «وضعیت کلی»: تعداد فایل‌ها ۱۳۹→۱۴۴ با یادداشت 0146 | صفر | بازبینی چشمی سند |
| P3-3 | package.json یا سند گیت‌ها | افزودن alias «engine:adapter» معادل smoke:engine:adapter یا اصلاح فرمان مستند تا خروجی تهی گمراه‌کننده نباشد | صفر | npm run engine:adapter |
| P3-4 | مکانیزم ضبط طلایی qa:games | ضبط زیرخط طلایی برای replay:schulte و screenshot:kinds (الان recorded) | کم | npm run qa:games |
| P3-5 | کارگاه | سه فایل build خرده (public/index.html و worker/bundle.js و worker/games-bundle.js) پیش از تست‌ها تغییر کرده بودند: یا بازسازی و کامیت، یا بازگردانی؛ test-results/ خالی هم پاک شود | کم | git status و npm run build:client و npm run build:games-worker |

## ۶. جمع‌بندی تیم تست

موج ۱ هیچ پس‌رفت منطقی‌ای در موتور پیشرفت، موتور نتایج، باندل بازی‌ها، کنتراست، زبان کاربر، CSP، سازگاری D1 و دود موتور نشان نداد. هر ۷ مردود از جنس همگامی سند/رجیستری و پین‌های متن‌محور است: دو مورد P1 مکانیکی (سند مایگریشن و رجیستری مسیرها)، سه مورد P2 همگامی تست با فایل‌سورس (پنجرهٔ tail در CSS، پین کارت پایان کودک، رچت پین). هیچ تغییری در سورس/تست/سند توسط تیم تست اعمال نشده و هیچ کامیت یا pushی وجود ندارد.
