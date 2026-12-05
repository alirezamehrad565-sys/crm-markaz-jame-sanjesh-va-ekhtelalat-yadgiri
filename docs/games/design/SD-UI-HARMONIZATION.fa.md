# موج هم‌سازی UI تمرین‌های آرکید با زبان طراحی اپ وندور سیناپس‌دوجو

> نسخهٔ هدف: 1.27.138 · شاخه: main · تاریخ: 1404/آذر (2025-12)
> وضعیت: سند اجرایی این موج — منبعِ یگانهٔ حقیقت برای همهٔ عوامل (انسانی و ساب‌ایجنت) این موج.

## ۱. هدف و دامنه

ده تمرین بومی آرکید در `public/arcade/<slug>-fa/` امروز زبان بصری خودشان را دارند
(پالت کرم/سرمه‌ای/فیروزه‌ای «تراپی کودک» با کلاس‌های `--p-*` و فونت‌های متفرقه)،
در حالی که چهل تمرین وندور در `/play/sd/` با توکن‌های دیگری (`--accent` بنفش-نیلی،
سطح‌های `--surface`، شعاع ۱۸px و فونت وزیرمتن) رندر می‌شوند. نتیجه: دو خانوادهٔ
ناهمگون در یک محصول.

هدف این موج: **یک زبان مشترک** — همهٔ ده تمرین آرکید با همان توکن‌ها، همان فونت،
همان قواعد مؤلفه‌ها (کارت، دکمه، چیپ، نقشهٔ مراحل، ستاره) و همان واژه‌نامهٔ فارسی
اپ وندور بازنویسی *نمایشی* شوند؛ بدون هیچ تغییری در منطق بازی، موتور نتایج، پل
arcade و داده‌های قدیمی.

دامنهٔ فایل‌ها (فقط همین‌ها):
- `public/arcade/{2048-fa,alertness-fa,memory-match-fa,pursuit-rotor-fa,spatial-nback-fa,stop-signal-fa,tangram-fa,tower-fa,trail-fa,vigilance-fa}/` (فقط `index.html`، `style/*.css`؛ `js/*.js` فقط رشته‌های نمایشی)
- `public/assets/arcade/sd-shell.css` (تازه — پوستهٔ مشترک؛ این موج ساخته می‌شود)

## ۲. مرز تغییر (قواعد سخت — بدون استثنا)

1. **منطق بازی مقدس است.** در `js/*.js` فقط رشته‌های نمایشی فارسی (متن دکمه/پیام/برچسب) ممکن است تغییر کنند؛ هیچ تغییر در: زمان‌بندی، امتیازدهی، درجه‌بندی، ساختار DOM ساخته‌شده با JS، نام کلاس‌ها، شناسه‌ها، رویدادها، `buildPayload`، `begin(`، `report(`.
2. **پل arcade مقدس است.** تگ `<script src="/assets/arcade/bridge/arcade-bridge.js">` و فراخوانی‌های `begin(`/`report(` و `window.arcadeBridge` دست‌نخورده می‌مانند.
3. **هیچ کلاسی تغییر نام نمی‌کند.** نام کلاس‌ها (هم در HTML هم در JS) ثابت است؛ فقط سبکِ آن‌ها عوض می‌شود.
4. **هیچ `<style>` یا `<script>` درون‌خطی تازه** به HTML اضافه نمی‌شود (CSP و گیت هش).
5. **هیچ منبع بیرونی** (فونت، آیکون، CDN) — همه چیز هم‌مبدأ.
6. **ایموجی تازه ممنوع**؛ ایموجی‌های «رابط» موجود با SVG درون‌خطی هم‌سبک اطلس جایگزین می‌شوند. نمادهای محتوایی بازی (خال‌های کارت، مهره‌ها) و نشانه‌های تایپوگرافی (`← → ↻ ● ★ ✓ ✗`) دست‌نخورده می‌مانند — همان مرز موج un-slop قبلی.
7. **`sd-shell.css` در طول موج اجرا منجمد است** — فقط مالک موج (ناظر ادغام) آن را تغییر می‌دهد. اگر بازی به سبکی تازه نیاز دارد، آن سبک در CSS خودِ بازی نوشته می‌شود و «شکاف پوسته» در گزارش ثبت می‌گردد.
8. **RTL و فارسی حفظ می‌شود.** متن‌های تازه فقط از واژه‌نامهٔ بخش ۷.
9. `schema_version`، `metrics_version`، endpointها، `service.ts`، `routes.ts`، بانک‌های وندور — خارج از دامنه.

## ۳. توکن‌های طراحی — کپی عینی از اپ وندور (`nav-BMBFF7NN.css`)

### روشن
```css
--bg:#f4f5fb; --surface:#fff; --surface-2:#eef0f8; --text:#1b1d2a; --muted:#6b6f85;
--border:#e1e3ef; --accent:#5b5bf0; --accent-2:#14b8a6; --accent-soft:#e7e7fd;
--good:#16a34a; --bad:#e5484d; --c-red:#e5484d; --c-blue:#3b82f6; --c-green:#16a34a; --c-yellow:#d4a106;
--shadow:0 6px 24px #1b1d2a14; --radius:18px; --shadow-lift:0 12px 32px #1b1d2a1f;
```

### تیره (`prefers-color-scheme: dark`)
```css
--bg:#11121a; --surface:#1b1d29; --surface-2:#252838; --text:#eceef8; --muted:#9599b3;
--border:#2e3144; --accent:#8b8bff; --accent-2:#2dd4bf; --accent-soft:#2a2b4d;
--c-yellow:#facc15; --shadow:0 6px 24px #00000059; --shadow-lift:0 12px 32px #00000073;
```

### مشترک
```css
--ease-out:cubic-bezier(.2,.7,.2,1); --focus-ring:color-mix(in srgb, var(--accent) 70%, transparent);
color-scheme:light dark;
```

### پالت اطلس آیکون‌ها (از `sd-fa-ui.js` — برای هنر SVG درون‌خطی)
```css
--sd-ico-a:#E4AA46; --sd-ico-b:#63B37F; --sd-ico-r:#D96C6C; --sd-ico-p:#9B7EDE; --sd-ico-t:#438C89;
```
این پنج رنگ تنها رنگ‌های «تزئینی مجاز» خارج از توکن‌ها هستند (ستارهٔ طلا، هنر SVG). رنگ‌های پالت قدیمی کرم/سرمه‌ای (`#153E50 #438C89 #E4AA46 #F5F0E5 #5A6B74 #E3DCC9 #FFFDF8 #FFE2A8 ...`) در نقش‌های رابط باید حذف و با توکن‌ها جایگزین شوند؛ استثنا: `#E4AA46` فقط به‌عنوان مقدار `--sd-ico-a` یا fill ستاره مجاز است.

## ۴. فونت — وزیرمتن متغیر

سه face از `/assets/fonts/` (همان الگوی `sd-fa-font.css`):
`Vazirmatn` با وزن 400 و 700 ثابت + face متغیر `100 900` (`Vazirmatn-Variable.woff2`، `format('woff2-variations')`)، با `font-display:swap`.
انتخابگر غالب: `html, html body, html button, html input, html select, html textarea` با fallback: `'Vazirmatn', Nunito, system-ui, -apple-system, 'Segoe UI', sans-serif`.
تیترها با وزن واقعی ۸۰۰/۹۰۰ (بدون faux-bold). fallback بعد از وزیرمتن = همان ترتیب اپ وندور.

## ۵. نگاشت مؤلفه‌ها (سبک هدف، از اپ وندور)

| نقش | کلاس‌ها (همهٔ خانواده‌ها) | سبک هدف |
| --- | --- | --- |
| صفحهٔ کامل | `.play-open` `.play-finish` `.screen` `.overlay` `.vg-panel.vg-open` `.app` | پس‌زمینه `var(--bg)`؛ RTL |
| کارت | `.play-open__card` `.play-finish__card` `.play-card` `.panel` `.overlay-card` `.vg-card` `.vg-panel` | `background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); box-shadow:var(--shadow)` + پدینگ نقش‌محور |
| دکمهٔ اصلی | `.big-button` `.btn.primary` `.btn-primary` `.primary-btn` `.play-open__btn` `.play-finish__again` `.vg-btn` `.panel-action` `.respond-btn` `.start-btn` `.finish-btn` | `background:linear-gradient(135deg,var(--accent),#7c5cf0); color:#fff; border:1px solid transparent; border-radius:14px; padding:12px 22px; font-weight:700; min-height:52px` ؛ `:active{transform:scale(.97)}` ؛ hover-lift: `box-shadow:0 8px 22px color-mix(in srgb,var(--accent) 35%,transparent); transform:translateY(-1px)` |
| دکمهٔ خنثی/روحی | `.btn` `.ghost-btn` | `background:var(--surface-2); border:1px solid var(--border); color:var(--text); border-radius:14px; padding:12px 22px; font-weight:700` ؛ `:active{transform:scale(.97)}` |
| چیپ/نشانگر | `.play-kicker` `.open-kicker` `.chip` `.vg-kicker` `.badge` | `background:var(--accent-soft); color:var(--accent); border-radius:999px; padding:3px 12px; font-size:.75rem; font-weight:800` (بدون uppercase — فارسی) |
| عنوان | `.game-title` `.open-title` `.play-open__title` `.panel-title` `.overlay-title` `.title` `.subtitle` | وزن ۸۰۰؛ `color:var(--text)`؛ عنوان اصلی ≥1.5rem |
| متن/راهنما | `.game-intro` `.panel-text` `.open-hint` `.play-open__hint` `.hint` `.note` `.status` `.learn-hint` `.board-hint` `.vg-hint` `.vg-sub` | `color:var(--muted)`؛ `line-height:1.9` |
| ستاره | `.play-star` `.star` `.play-finish__star` `.vg-star` | fill `#E4AA46` (`--sd-ico-a`)، stroke متن یا حذف |
| نقشهٔ مراحل | `.play-map__node--done/--cur/--lock` `.map-dots` | done: `background:var(--accent-soft); border:2px solid var(--accent)` ؛ cur: `background:var(--accent); border:2px solid var(--accent); box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 25%,transparent)` ؛ lock: `background:var(--surface); border:2px dashed var(--border)` |
| متن فقط-صفحه‌خوان | `.play-sr` `.dots-sr` `.vg-sr` `.map-sr` | الگوی sr-only استاندارد |
| یادداشت منبع | `.source-note` | `color:var(--muted)`؛ کوچک؛ لینک `var(--accent)` |
| فوکوس | همهٔ دکمه‌ها/لینک‌ها | `:focus-visible{outline:3px solid var(--focus-ring); outline-offset:2px}` |

چیدمان‌های خاص هر بازی (بُرد، خانه‌ها، چراغ، جاده، مهره‌ها، HUD بازی) **در CSS خودِ بازی می‌ماند** و فقط رنگ‌هایش توکنیزه می‌شود (متن روی سطح = `var(--text)`/`var(--muted)`، سطح‌ها = `var(--surface)`/`var(--surface-2)`، خطوط = `var(--border)`، موفق/خطا = `var(--good)`/`var(--bad)`، تاکید = `var(--accent)`).

## ۶. ترتیب بارگذاری CSS (در هر `index.html`)

```html
<link href="style/<game>.css" rel="stylesheet">          <!-- یا فایل‌های فعلی بازی -->
<link href="/assets/arcade/sd-shell.css" rel="stylesheet"> <!-- همیشه آخر -->
```
- پوسته مشترک **آخر** لینک می‌شود تا در تساوی خاصیت، سبک وندور برنده شود؛ قواعد چیدمانی خاص بازی در فایل خود بازی حفظ می‌شود.
- استثنای ۲۰۴۸: لینک `style/shell.css` محلی (کپی پوستهٔ قدیمی) **حذف** می‌شود؛ `style/main.css` و `style/fa.css` می‌مانند.
- فایل قدیمی `/assets/arcade/shell.css` پس از موج بی‌لینک می‌شود؛ روی دیسک می‌ماند (بازگشت‌پذیری) و در گزارش ثبت می‌شود.

## ۷. واژه‌نامهٔ مشترک (فارسی رابط — هم‌سو با اپ وندور)

| مفهوم | اصطلاح یکتا | جایگزین‌های ممنوع |
| --- | --- | --- |
| خود تمرین | «تمرین» | «بازی» در متن رابط |
| شروع | «شروع» | «آغاز»، «بریم» |
| ادامهٔ بین‌دور | «ادامه» | «بریم مرحلهٔ بعد» |
| تکرار | «دوباره» | «از اول»، «مجدد» |
| سطح سختی | «مرحله» | «سطح»، «لِول» |
| واحد اجرا | «دور» | «راند» |
| امتیاز/نتیجه | «امتیاز» | «اسکور» |
| پایان | «تمرین تمام شد» | «آفرین! تموم شد» |
| رکورد | «بهترینِ تو» | «رکورد» |

لحن: جملهٔ کوتاه، خطاب به کودک، بدون علامت تعجب زنجیره‌ای. متن راهنمای هر تمرین یک جمله است؛ توضیح کامل در صفحهٔ راهنمای مرکز.

## ۸. سیاست ارقام

تمرین‌های آرکید بومی ارقام فارسی (۰-۹) دارند و **نگه داشته می‌شوند** — قرارداد تربیتی مرکز برای کودک. اپ وندور سیاست `nu-latn` دارد؛ این مغایرتِ آگاهانه و ثبت‌شده است و در این موج یکدست نمی‌شود (تغییر ارقام، تغییر محتواست نه نمایش).

## ۹. سیاست راستی‌آزمایی موج

هر عامل اجرا (دور ۲) پس از ویرایش:
1. `node scripts/check-ai-slop.mjs` → صفر نقض
2. `node scripts/check-csp-hash.mjs` → سبز
3. جست‌وجوی رنگ‌های پالت قدیمی در دو دایرکتوری خودش → صفر (به‌جز استثنای بخش ۳)
4. `git diff --stat` دو دایرکتوری خودش → فقط فایل‌های مجاز

ناظر ادغام (دور ۳):
1. QA سرِ زنده با Playwright روی هر ده تمرین (شروع تا پایان دور اول، کنسول بی‌خطا، وزیرمتن بارگذاری‌شده، RTL)
2. گیت‌های کامل: `qa:games`، `smoke:games`، `check:ai-slop`، `check:csp-hash`
3. ممیزی یکپارچگی: `git diff --name-only` فقط دامنهٔ بخش ۱؛ بدون تغییر نام کلاس؛ پل دست‌نخورده
4. بامپ نسخه در ۸ نقطه + مستندات حاکمیتی (STATUS لنگری، SESSION-LOG، CHANGELOG)

## ۱۰. خارج از دامنهٔ این موج

منطق بازی و درجه‌بندی، اسکیما و موتور نتایج، اپ وندور و بانک‌هایش، مسیر `/games` و باشگاه، مهاجرت‌های D1، نسخهٔ دسکتاپ، e2e مرورگر (طبق سیاست سرعت کارفرما، QA زندهٔ این موج جایگزین آن است).
