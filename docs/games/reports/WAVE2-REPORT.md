# موج ۲ — تجمیع تست کل سایت (۶ عامل تست موازی) و طرح رفع

تاریخ: ۲۰۲۶-۱۲-۰۴ · مخزن: 1.27.128 · شاخهٔ تست: main · دامنه: کل سایت (بازی‌ها + ابزارها + حالت جلسه + امنیت)

## روش اجرا

شش عامل تست موازی روی مخزن 1.27.128 با سرور محلی (D1 با ۱۴۴ مایگریشن + دیتای نمونه) اجرا شدند؛ گزارش‌های کامل هر عامل در `docs/games/reports/wave2-test/` است (T1 بازی‌های سرویس‌محور، T2 کلاینت بازی‌ها، T3 مرورگر arcade، T4 حالت جلسه/نتایج، T5 ابزارهای سایت، T6 امنیت/دسترس‌پذیری).

## مبنا (گیت‌های پایه پیش از تست)

tsc صفر · vitest کامل **۳۶۳۸/۳۶۳۸** (۳۵۰ فایل) · qa:games صفر نقض · e2e مرورگر **۸/۸** · contrast صفر تخلف · ui-voice صفر قرمز · csp-hash/d1-compat ۱۳/۱۳/route-registry ۴۴۶/migrations-doc همه سبز · smoke:games و smoke:engine ۲۸/۲۸ سبز.

## خلاصهٔ یافته‌ها (۶۶ یافته → تجمیع ۱۷)

| شدت | شمار | مهم‌ترین‌ها |
|---|---|---|
| P1 | **۶** | حالت جلسه از پایه ناکارآمد (۳ ریشهٔ جدای P1) + دو نمای سایت کرش/بن‌بست |
| P2 | ۸ | نقض tone_rules (تایمر مرئی در ۶ kind)، اهرم بی‌اثر، گارد نتایج، دسترس‌پذیری |
| P3 | ۳+ | پولیش (ارقام لاتین، مودال دوباره، متن انگلیسی پوستهٔ arcade) |

### P1 — باید در همین موج رفع شود

1. **حالت جلسه — پوش `{data}` باز نمی‌شود** (`views/session-mode.js:776-784`): `startSession` پاسخ `api.js` را بدون بازکردن `data` می‌خواند → `session_id/token/seq` همه undefined → iframe به `/m/undefined`؛ خلاصهٔ پایانی هرگز رندر نمی‌شود؛ رفرش وسط نشست جلسه را از دست می‌دهد.
2. **حالت جلسه — CSP تحویل iframe را بلاک می‌کند** (`src/.../middleware.ts:61` + `csp.ts:2`): صفحات فعالیت با `frame-ancestors 'none'` و `X-Frame-Options: DENY` سرو می‌شوند؛ کنسول واقعی `ERR_BLOCKED_BY_RESPONSE ×۳` — حتی با رفع ۱ کودک فریم خالی می‌بیند. طرح: برای مسیر مأموریت `/m/*` فقط `frame-ancestors 'self'`/`SAMEORIGIN` (همان‌مبدا، بدون بازکردن به بیرون) و بقیهٔ صفحات با همان 'none'.
3. **حالت جلسه — ناسازگاری قرارداد `ref`/`mission_ref`** (UI: `session-mode.js:296,767` در برابر سرور `service.ts:1874`): هر شروع جلسهٔ pkg از UI با ۴۰۰ شکست می‌خورد. طرح: نرمال‌ساز دو-سر (سرور هر دو را می‌پذیرد، UI همان قرارداد سرور را می‌فرستد).
4. **`#/case-event-types` برای همهٔ نقش‌ها کرش** (`views/case-event-types.js:265` → خط ۳۸۹ `searchInput` تعریف‌نشده): کل بخش فرم‌ها + فرم‌ساز غیرقابل‌استفاده؛ خطا در catch روتر بلعیده می‌شود و کنسول تمیز می‌ماند (از گیت‌ها می‌گذرد).
5. **`/api/scoring/board` فقط Bearer، کوکی سشن رد** → تب «کارکنان» ۴۰۱ → پرت‌شدن به مسیر ۴۰۴ (بن‌بست).
6. **`crypto.randomUUID` بدون فالبک** (`play/engine/session.js` ×۱۱ موضع): روی زمینهٔ غیرامن (HTTP لوکال — سناریوی رسمی dev-lan تبلت) نخستین submit کرش با پیام گمراه‌کنندهٔ «اتصال قطع شد».

### P2 — در همین موج

- **تایمر مرئی نوار کوچک‌شونده در ۶ kind** (stroop/flanker/corsi/simon/span/scan + انیمیشن width→0 در session.js) — نقض صریح قاعدهٔ ۱۱ RULES و قرارداد `no_timer` بسته‌ها؛ جایگزین: همان نقطه‌های پیشرفت بی‌تایمر.
- **اهرم بی‌اثر ن‌پشت**: `response_window_ms` پله‌ای در registry ارسال ولی در `safeProtocol` حذف می‌شود؛ پنجرهٔ واقعی از بانک می‌آید — یا اهرم وصل شود یا پارامتر حذف/سند شود.
- **گارد نتایج**: ادعای «افت» در مقایسهٔ بی‌مرحله (shift=unknown) و `bandForAge` بدون سقف بالا (۱۳-۲۵/NaN بی‌هشدار روی نردبان ۷-۱۲) + گارد null در `summarizeAttempts`.
- **دقت دادهٔ علمی**: `isi_ms=0` ثبت می‌شود در حالی‌که فاصلهٔ واقعی محرک هست؛ پاسخ آخرین آیتم در قطعی شبکه بدون باف از بین می‌رود.
- **دسترس‌پذیری**: پاسخ‌ها فقط pointerdown (کیبورد Enter/Space بی‌اثر — WCAG 2.1.1) در kinds و stop-signal؛ ۲۰۴۸ رویداد pointer نمی‌پذیرد (ماوس دسکتاپ کور)؛ حباب بازخورد بدون aria-live؛ سه پوسته بدون prefers-reduced-motion (corsi/simon/span).
- **پایداری سرور**: `JSON.parse` بدون try/catch در `cp-link/body.ts:61` و `games/routes.ts:288` → 500؛ پیام‌های zod انگلیسی در میان متن فارسی (اسلات‌ها)؛ `seq[].url` مطلق روی دامنهٔ تولید → توکن محلی ۴۰۴ و چک origin پیام فریم را دور می‌ریزد.

### P3 — پولیش (اگر ظرفیت بود)

ارقام لاتین «وعدهٔ مایگریشن 0082» داشبورد و شناسه‌های ce-probe در طرح درمان؛ مودال دوبارهٔ خروج؛ CTA بن‌بست «پیکربندی ابری» روی وب؛ سطر کد انگلیسی پانوشت arcade/tower؛ تأخیر شمارندهٔ memory-match.

## مثبت‌های تثبیت‌شده (دست‌نخورده بماند)

- صفر خطای کنسول/شبکه در هر ۱۰ بازی arcade و هر ۱۰ kind؛ همه شروع‌پذیر و تعامل‌پذیر با لمس.
- صفر نشت کلید پاسخ در ۱۳۹ آیتم زندهٔ ۵ kind + لایهٔ خام درمانگر.
- موتور نتایج سمت سرور سالم: امتیاز ۰-۱۰۰ (کامپوزیت واقعی ۴۳٫۸۵ در تست)، خطوط فارسی و جلالی، ماندگاری results_json با نسخه، ابطال idempotent، گیت نقش‌ها.
- امنیت: 401/403 فارسی یکدست، کوکی HttpOnly+Secure+SameSite=Strict، XSS/SQLi زنده بی‌اثر، alg:none ۴۰۱، صفر راز هاردکد.
- ۲۶ از ۳۰ نمای سایت سالم؛ سناریوهای دانش‌آموز/تمرین/نوبت/سنجش سبز با پاک‌سازی کامل رکورد تستی.
- tower-fa در موبایل‌نما هم سالم؛ هیچ هدف لمسی <۴۸px.

## طرح اجرای موج توسعه (مالکیت فایل جداشده)

| مجری | دامنه | فایل‌ها (انحصاری) |
|---|---|---|
| D1 حالت جلسه | P1-1،P1-2،P1-3 + P2 سرور جلسه | views/session-mode.js · src/domain/games/routes.ts · src/domain/games/service.ts (وصلهٔ کوچک) · middleware/csp · e2e/browser/arcade-session.spec.ts |
| D2 کلاینت بازی‌ها | P1-6 + تایمر مرئی + باف پاسخ + isi_ms | play/engine/session.js · play/kinds/*.js (۶ kind) · play/skins/*.css (۳ پوسته) · public/assets/js/play.js · تست‌های پین مرتبط |
| D3 دامنهٔ سرور | گاردهای نتایج/باند/پروتکل + JSON.parse | src/domain/games/results.ts · protocol.ts · scoring.ts · src/application/cp-link/body.ts · تست‌های مرتبط |
| D4 نماها/سایت | P1-4، P1-5 + P3 نماها | views/case-event-types.js · مسیر authLostRedirect/api.js · app.js (مودال خروج، CTA) · نقطهٔ auth کیبورد scoring-board |
| D5 arcade | P2 ۲۰۴۸/stop-signal + P3 پولیش arcade | public/arcade/2048-fa/** · stop-signal-fa/** · tower-fa (پانوشت) · memory-match-fa (تأخیر شمارنده) |

قاعدهٔ مالکیت: هر مجری فقط فایل‌های ردیف خودش را می‌زند؛ منطقهٔ گرم (registry.ts/stages.ts/pure.ts) دست‌نخورده — اهرم بی‌اثر ن‌پشت با وصلهٔ کوچک در session.js (سمت مصرف) حل می‌شود نه با تغییر registry.
گیت بستن موج: tsc صفر + vitest کامل سبز + qa:games صفر + e2e مرورگر سبز + بامپ 1.27.129 + بازسازی باندل‌ها + گزارش موج.


---

# گزارش پایانی موج ۲ — نتیجهٔ توسعه و گیت‌های بستن (1.27.129)

## وضعیت بندهای طرح

| بند | مجری | وضعیت |
|---|---|---|
| P1 پوش {data} حالت جلسه | D1 | انجام — dataOf پوش-safe + گارد صادق + خروج fullscreen |
| P1 CSP iframe | D1 | انجام — EMBEDDABLE_ACTIVITY_PAGE_CSP ('self' فقط /m/* و /arcade/*) + قاعدهٔ unset/set در _headers |
| P1 قرارداد ref/mission_ref | D1 + coordinator | انجام — fallback package_id در service + nullish Schema + تأیید زندهٔ ۲۰۱ |
| P1 کرش case-event-types | D4 | انجام — بازسازی ساختار فیلتر + تست محتوایی تازه |
| P1 auth سشن scoring-board | D4 | انجام — پذیرش کوکی + اصلاح authLostRedirect |
| P1 randomUUID فالبک | D2 | انجام — sessionIdemKey با دو فالبک |
| P2 تایمر مرئی ۶ kind | D2 | انجام — حذف کامل + هم‌ترازی تست‌های پین |
| P2 علمی نتایج/باند/null/JSON.parse | D3 | انجام — پرچم age_out_of_band + خط خنثی + گاردها |
| P2 اهرم ن‌پشت + isi_ms + باف پاسخ + url هم‌مبدا | D2 | انجام — وصلهٔ سمت مصرف، بدون تغییر registry |
| P2 zod فارسی + reduced-motion + کیبورد | D1/D2/D5 | انجام — faZodIssueMessage + سه پوسته + Enter/Space + aria-live |
| P2 ۲۰۴۸ pointer + stop-signal کیبورد | D5 | انجام — با گارد دوبار-لمس |
| P3 پولیش نماها و arcade | D4/D5 | انجام — مودال خروج، CTA، ارقام فارسی، پانوشت tower، شمارندهٔ memory-match |
| P3 توکن در querystring (MED×8 audit:sec) | — | **باقی‌مانده برای موج ۳** — نیاز به تصمیم معماری (فرگمنت/POST) |
| P3 قفل ورود ۴۲۹ به‌عنوان ابزار آزار | — | **باقی‌مانده برای موج ۳** |

## گیت‌های بستن موج (واقعی، روی 1.27.129)

tsc صفر · vitest کامل **۳۶۷۴/۳۶۷۴** (۳۵۲ فایل؛ ۳۶ آزمون تازه) · qa:games صفر نقض · e2e مرورگر **۸/۸** · کنتراست ۶۸ سنجش صفر تخلف · ui-voice ۳۴۱۰۳ رشته صفر قرمز · csp-hash سبز · d1-compat ۱۳/۱۳ · route-registry ۴۴۶ · migrations-doc سبز · smoke:games سبز · smoke:engine ۲۸/۲۸.

## تأیید زنده (سرور محلی 1.27.129)

- POST /api/games/session-links با بدنهٔ واقعی UI (ref بسته + mission_ref:null، دو اسلات) → **۲۰۱** با session_id/token/seq کامل.
- هدرهای /arcade/tower-fa/ → X-Frame-Options: SAMEORIGIN و CSP با frame-ancestors 'self'؛ بقیهٔ صفحات 'none'.
- پیام zod فارسی («نشست با دست‌کم دو فعالیت ساخته می‌شود») به‌جای انگلیسی.
- health → {"ok":true,"version":"1.27.129"}.

## مالکیت فایل‌های تغییرکردهٔ موج

۵۵ فایل (۴۴ کد + ۸ تست + ۳ سند) — توزیع مطابق طرح WAVE2-TEST-AGGREGATE؛ بدون تعارض مالکیت؛ منطقهٔ گرم registry.ts/stages.ts/pure.ts دست‌نخورده ماند.
