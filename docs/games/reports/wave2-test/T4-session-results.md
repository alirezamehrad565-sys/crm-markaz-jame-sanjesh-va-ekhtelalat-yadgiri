# T4 — تست انتها-به-انتهای «حالت جلسهٔ درمانگر (تحویل تبلت) + موتور محاسبهٔ نتایج»

دامنه: `public/assets/js/views/session-mode.js` · endpoint های `session-links`/`results`/`sessions/summary`/`revoke` (`src/domain/games/routes.ts:279-304`) · مایگریشن `0146_results_columns.sql` · `src/domain/games/results.ts` · پنل «مسیر جلسه» در بانک بازی‌ها.
روش: **A)** API زنده با curl (نسخهٔ 1.27.128، `http://localhost:8787`)، **B)** مرورگر واقعی Playwright 1.65.1/chromium با viewport تبلت 820×1180، **C)** رفرش وسط نشست.
هیچ تغییری در مخزن داده نشد؛ همهٔ اسکریپت‌ها در `/tmp/testwave/` (t4_play.py، t4b-debug-start.mjs، t4b-session.mjs، t4b-path-cta.mjs) و اسکرین‌شات‌ها در `/tmp/testwave/shots-t4/` (فایل‌های b2 تا b9 — ۸ عکس).

---

## خلاصهٔ اجرایی

زیرساخت سمت سرور (ساخت گروه نشست، صدور پیوند، نتایج گروه، خلاصهٔ ۰-۱۰۰ با خطوط فارسی، ابطال، نقش‌ها) **سالم و منسجم است و با curl موفق بود**؛ ستون‌های مایگریشن 0146 هم پر می‌شوند (results_json با نسخهٔ 1.0.0 در D1 محلی ثبت شد).

اما **مسیر تحویل تبلت در لایهٔ کلاینت در سه نقطهٔ مستقل می‌شکند** و در وضعیت فعلی عملاً غیرقابل‌استفاده است:
۱) `startSession` پوشهٔ `{data}` پاسخ سرور را باز نمی‌کند و `session_id/token/seq` همه `undefined` می‌شوند → iframe به `/m/undefined` می‌رود، ابطال و خلاصهٔ پایانی اجرا نمی‌شود و رفرش وسط نشست جلسه را از دست می‌دهد.
۲) همهٔ صفحات فعالیت (`/m/:token` و `/arcade/*`) با `frame-ancestors 'none'` + `X-Frame-Options: DENY` سرو می‌شوند در حالی که حالت جلسه همان صفحات را داخل iframe جاسازی می‌کند → مرورگر هر فریم را با `ERR_BLOCKED_BY_RESPONSE` بلاک می‌کند؛ حتی با اصلاح بند ۱، کودک فقط صفحهٔ خالی می‌بیند.
۳) قرارداد `ref` برای فعالیت‌های بسته‌ای ناسازگار است: UI «شناسهٔ بسته» می‌فرستد، سرور «mission_ref» می‌خواهد → هر شروع جلسهٔ pkg از UI با 400 فارسی شکست می‌خورد (با curl و فرستادن mission_ref همان درخواست 201 می‌شود).

با تزریق یک فیکسچر تست (بازکردن پوشهٔ `{data}` فقط در لایهٔ شبکهٔ تست)، بقیهٔ جریان UI — رندر iframe با آدرس درست، دکمهٔ «بعدی»، **بازیابی پس از رفرش از `gmk_session_live` ✓**، تأیید «پایان جلسه»، ابطال و **خلاصهٔ پایانی ✓** — سالم بود (عکس‌های b4 تا b8).

---

## A) API زنده با curl

### A-1) نقشهٔ مسیرها (routes.ts)
- `POST /api/games/session-links` (routes.ts:279) — اسکیما `SessionLinkCreateSchema` (items: min 2, max 4؛ slot اتحاد عدد/رشتهٔ `warmup|main|closing|closer|close` — routes.ts:96-117)
- `GET /api/games/session-links/:sid/results?queue=...` (routes.ts:286)
- `POST /api/games/session-links/:sid/revoke` (routes.ts:293)
- `POST /api/games/sessions/summary` (routes.ts:299) — `session_ids` ۱ تا ۴، یکتا (routes.ts:90-94)

### A-2) ساخت پیوند/جلسه با ۳ فعالیت — پاسخ واقعی (201)
پیش‌نیاز: برای کودک `c6bf0634-…` (آزمون تست‌سن) سه ارسال فعال ساختم (t2gonogo1/schulte1/stroop1) و سه مأموریت زمان‌بندی کردم؛ سپس:

```
POST /api/games/session-links {"child_id":"c6bf0634-…","items":[{"ref":"gonogo_t2_v1","slot":"warmup","order":0},{"ref":"schulte_m1","slot":"main","order":1},{"ref":"stroop_v1","slot":"closing","order":2}]}
→ 201 {"data":{"session_id":"bc7c2ba4-8226-…","token":"cf666047-…","seq":[
     {"index":0,"ref":"gonogo_t2_v1","slot":0,"type":"pkg","mission_id":"7e2a848c-…","session_id":"f42086c3-…",
      "url":"https://center-system.sanjeshm.workers.dev/m/cf666047-…","expires_at":"2026-12-04T06:39:04Z","no_record":false}, … ],
     "expires_at":"2026-12-04T06:39:04Z"}}
```
نکتهٔ منفی: `seq[].url` **مطلق** و روی دامنهٔ workers.dev است (یافتهٔ P2 شمارهٔ ۴). خودِ `GET /m/:token` و `GET /api/m/:token/state` روی همان‌میزبان سالم: `{"state":"parent_pre","missionRef":"gonogo_t2_v1","playGame":"gonogo"}`.

پاسخ‌های خطای بدنهٔ خراب (همه با request_id واقعی):
| بدنه | پاسخ |
|---|---|
| ۵ اسلات | `400 {"error":"VALIDATION_ERROR","message":"ورودی نامعتبر است","details":[{"path":"items","message":"Too big: expected array to have <=4 items"}]}` |
| اسلات خارج از بازه (7) | `400 … "details":[{"path":"items.0.slot","message":"Too big: expected number to be <=2"}]` |
| ref تکراری | `400 {"error":"VALIDATION_ERROR","message":"فعالیت تکراری در نشست مجاز نیست"}` |
| فعالیت ناموجود | `400 {"error":"VALIDATION_ERROR","message":"برای فعالیت «not_a_real_ref» مأموریت زمان‌بندی‌شده‌ای یافت نشد"}` |
| کودک ناموجود | `404 {"error":"NOT_FOUND","message":"کودک پیدا نشد"}` |

### A-3) نتایج و خلاصه — موتور محاسبه
هر سه فعالیت را با جریان عمومی کودک (`/api/m/:token/start → next-item → attempts → finish`) تا `child_done` راندم (۳/۱۲/۱۶ پاسخ).

`GET /results` قبل از بازی: ۳ آیتم `parent_pre`، صفر ستاره. بعد از بازی: ستارهٔ مرحله، `attempt_count` و متریک‌های هر پاسخ (accuracy/rt_ms/commission/…) برمی‌گردد.

`POST /sessions/summary {"session_ids":[سه جلسه]}` → **200**:
```json
{"session_result":{"composite_score":43.85,"validity":"valid","quality_verdict":"needs_caution",
  "activities":[{"kind":"gonogo","band_score":100},{"kind":"schulte","band_score":20},{"kind":"stroop","band_score":11.54}]},"activity_lines_fa":[
  "فعالیت «ماهی و خرچنگ» (گو/نوگو) — مرحلهٔ «گرم‌کردن»: گوهای درست ۱۰۰٪ · اُمیشن ۰٪ · میانهٔ زمان واکنش ۶۰۰ میلی‌ثانیه — ۰ ستاره از ۳، ملاک گذار هنوز کامل نشده.", …],
 "session_line_fa":"جلسهٔ ۱۳ آذر ۱۴۰۵ — ۳ فعالیت · ۳۱ آزمون · اعتبار: معتبر · کیفیت: نیازمند احتیاط — امتیاز مقیاس‌شدهٔ جلسه ۴۳٫۸۵ از ۱۰۰ (نیازمند تمرین بیشتر) باند سنی ثبت‌نشده — مبنای محاسبه: نردبان ۷ تا ۱۲ سال. …",
 "disclaimer_fa":"امتیاز و برچسب، توصیف اجرا نسبت به نردبان همین فعالیت است و ارزش تشخیصی ندارد؛ تفسیر با درمانگر است."}
```
امتیاز ۰-۱۰۰ ✓، ارقام فارسی ✓، تاریخ جلالی ✓، سلب مسئولیت ✓، روند خالی در جلسهٔ اول ✓. ماندگاری: `results_json`/`results_version='1.0.0'` در `game_sessions` هر ۳ جلسه با کوئری D1 محلی تأیید شد (طول JSON بین ۱۹۱۵ تا ۲۶۳۷ بایت).

خطاهای خلاصه:
| بدنه | پاسخ |
|---|---|
| id تکراری | `400 …"details":[{"path":"session_ids","message":"شناسهٔ جلسه تکراری است"}]` (فارسی ✓) |
| ۵ id | `400 … "message":"Too big: expected array to have <=4 items"` (انگلیسی — یافتهٔ ۵) |
| آرایهٔ خالی | `400 … "message":"Too small: expected array to have >=1 items"` (انگلیسی) |
| id ناموجود | `404 {"message":"جلسه پیدا نشد"}` |
| جلسات از دو کودک | `400 {"message":"جلسه‌های انتخابی به یک کودک تعلق ندارند"}` |
| جلسهٔ ناتمام | `400 {"message":"این جلسه هنوز پایان نیافته است"}` |

پیوستِ `queue` روی results هم تست شد: arcade (`2048-fa`) با `no_record:true` در جای صف درج شد و جلسات pkgِ خارج از صف در انتها اضافه شدند؛ `queue` نامعتبر → `INVALID_JSON`؛ ۵ آیتم → zod.

### A-4) ابطال
`POST /revoke` → `{"data":{"ok":true,"revoked":3}}`؛ بعدش `GET /api/m/:token/state` → `"state":"revoked"`؛ `start` روی توکن ابطالی → `409 {"message":"این پیوند باطل شده است"}`؛ **results بعد از ابطال همچنان 200 و کامل** (دادهٔ جلسه‌های تمام‌شده از بین نمی‌رود ✓)؛ ابطال دوم → `{"revoked":0}` (idempotent ✓).

### A-5) نقش‌سنجی
- توکن `ali` (درمانگر): results 200 ✓، summary 200 ✓، revoke 200 ✓، session-links با کودک ناموجود → 404 (از فیلتر نقش گذشت و به سرویس رسید ✓).
- بدون توکن: هر ۴ مسیر → `401` ✓. توکن جعلی → `{"error":"AUTH_ERROR","message":"توکن دسترسی موجود نیست"}` ✓.

---

## B) مرورگر واقعی (Playwright، تبلت 820×1180)

اسکریپت: `/tmp/testwave/t4b-session.mjs` (+ دیباگ `t4b-debug-start.mjs`). لاگ کامل: `/tmp/testwave/t4b-run.log` (بدون فیکسچر) و `/tmp/testwave/t4b-run2.log`/`t4b-run3.log` (با فیکسچر شبکه‌ای برای دورزدن یافتهٔ ۱).

گام‌های موفق UI: ورود → «بازی‌ها» → پنل «مسیر جلسهٔ پیشنهادی» باز می‌شود و CTA «چیدن این مسیر در جلسه» فعال است (b2) → تب «حالت جلسه» → جست‌وجوی دانش‌آموز و انتخاب (b3) → چیدن سه اسلات با مودال افزودن (مودال main با ظرفیت ۲ باز می‌ماند — رفتار درست) → خط اعتباری «صف معتبر است — ۳ فعالیت در نشست» → «شروع جلسه» → نمای اجرا با rail جمع‌شونده، نقاط پیشرفت و «فعالیت ۱ از ۳ — …» → دکمهٔ «بعدی» فعالیت ۲ → تأیید «پایان جلسه» (b7) → خلاصهٔ پایانی با کارت‌ها (b8).

**اما سه شکست اصلی در همین جریان ثبت شد:**

1. **بدون فیکسچر** (لاگ اول): `POST session-links` پاسخ 201، ولی iframe → `src="/m/undefined"`، `gmk_session_live` بدون `session_id/token` و با `"seq":[]` ذخیره شد → پس از پایان جلسه، خلاصهٔ پایانی **هرگز رندر نشد** (`.gmk-sess__summary` پیدا نشد).
2. **شروع جلسهٔ pkg از UI همیشه 400 است** (بدنهٔ واقعی درخواست/پاسخ در بخش یافتهٔ ۳).
3. **با فیکسچر**: iframe با آدرس درست `/arcade/alertness-fa/` رندر شد ولی مرورگر آن را بلاک کرد (یافتهٔ ۲)؛ console: `Framing 'http://localhost:8787/' violates … "frame-ancestors 'none'"` ×۳ و `net::ERR_BLOCKED_BY_RESPONSE` ×۳ (ب4/b5 فریم خالی).

خطاهای جمع‌شدهٔ console (فیلتر error/warning): یک 401 پیش از لاگین (پروب /api/auth/me — عادی)، دو هشدار preload برای `logo-192.png` (P3)، سه خطای CSP فریمینگ، یک 404 مربوط به POST revoke گروهِ فقط-arcade (P3).

## C) رفرش وسط نشست

- **با فیکسچر (session_id واقعی):** بازیابی ✓ — پس از reload روی فعالیت ۲، hash `#/games?session=1&s=run&sid=ee08bdf5-…&i=1`، `restoreLive` از `gmk_session_live` اجرا شد و نمای اجرا با همان iframe (`/arcade/memory-match-fa/`) و برچسب «فعالیت ۲ از ۳ — جفت‌یاب چهره‌ها» برگشت (عکس b6).
- **بدون فیکسچر (وضعیت فعلی مخزن):** بازیابی ✗ — چون `session_id` ذخیره‌شده undefined است، `restoreLive` شکست می‌خورد و کاربر به گام اسلات‌ها برمی‌گردد (`AFTER RELOAD: {"hash":"#/games?session=1&s=slots","rail":0,"slots":3}` — لاگ t4b-run.log). ریشه: یافتهٔ ۱.

---

## یافته‌ها

### P1-۱) `startSession` پوشهٔ `{data}` را باز نمی‌کند — کل نشست زنده با `undefined` راه می‌افتد
`public/assets/js/api.js:108` بدنهٔ خام (`{data:…}`) را برمی‌گرداند و بقیهٔ نماها خودشان `.data` را باز می‌کنند، ولی `session-mode.js:776-784` مستقیم `res.session_id/res.token/res.seq` می‌خواند:
```json
LIVE_KEY(before reload): {"seq":[],"items":[{"ref":"alertness-fa",…}]}   ← بدون session_id/token
IFRAME SRC #1: /m/undefined
```
پیامدها: iframe هر فعالیت به `/m/undefined` می‌رود (حتی arcade که آدرسش در `seq` هست، چون `seq` خالی ذخیره می‌شود)؛ `poll` انقضا هرگز ست نمی‌شود؛ `endSession` ابطال را رد می‌کند (`session-mode.js:938` شرط `live?.session_id`) و `renderSummary` با `sid=null` فقط به گام اسلات‌ها برمی‌گردد (`session-mode.js:946`) → **خلاصهٔ پایانی — خروجی اصلی درمانگر — دیده نمی‌شود**؛ رفرش وسط نشست هم جلسه را از دست می‌دهد (بخش C). شواهد تکرارشونده در موج قبلی هم هست: `/tmp/testwave/t4-browser.json` (`failedReqs: GET /m/undefined`). بازیابی `gmk_session_live` (session-mode.js:386-412) خودش درست است؛ فقط با sid واقعی کار می‌کند.

### P1-۲) CSP همهٔ صفحات فعالیت فریم‌شدن را بلاک می‌کند — الگوی iframe تحویل تبلت غیرممکن است
`session-mode.js:803-808` فعالیت را در `<iframe>` جاسازی می‌کند، ولی:
- `src/application/api-routing/middleware.ts:61` روی **همهٔ** پاسخ‌ها `X-Frame-Options: DENY` می‌گذارد (و `games-standalone/index.ts:50` در ورکر بازی‌ها)؛
- `src/core/shared/csp.ts:2` (`PUBLIC_PAGE_CSP`) با `frame-ancestors 'none'` روی `/m/:token` (`routes.ts:352`) و صفحهٔ arcade سرو می‌شود.
کُنُل زنده (هر سه فعالیت): `Framing 'http://localhost:8787/' violates … "frame-ancestors 'none'"` + `REQFAIL GET /arcade/alertness-fa/ :: net::ERR_BLOCKED_BY_RESPONSE` (عکس b4/b5 — فریم خالی). یعنی حتی با رفع یافتهٔ ۱، کودک هیچ فعالیتی را در حالت جلسه نمی‌بیند. جهت اصلاح باید یکی انتخاب شود: `frame-ancestors 'self'` + حذف DENY برای مسیرهای `/m/*` و `/arcade/*`، یا تحویل بدون iframe.

### P1-۳) ناسازگاری قرارداد `ref` فعالیت‌های بسته‌ای: UI شناسهٔ بسته می‌فرستد، سرور mission_ref می‌خواهد
`session-mode.js:296` برای بسته‌ها `ref: p.id` می‌سازد (مثل `t2gonogo1`) و `session-mode.js:765-768` همان را می‌فرستد؛ ولی `service.ts:1872-1878` دنبال مأموریتی با `m.mission_ref = ?` می‌گردد (مثل `gonogo_t2_v1`). درخواست واقعی UI و پاسخ:
```
REQ: {"child_id":"ea032fe0-…","items":[{"ref":"t2gonogo1","slot":"warmup","order":0},{"ref":"schulte1",…},{"ref":"stroop1",…}]}
→ 400 {"error":"VALIDATION_ERROR","message":"برای فعالیت «t2gonogo1» مأموریت زمان‌بندی‌شده‌ای یافت نشد","request_id":"req-4b54979a-…"}
TOAST: «نشست ساخته نشد — دوباره تلاش کنید.»
```
با curl و mission_ref درست همان بدنه 201 می‌شود → قرارداد API-به-API سالم است؛ فقط UI خراب است. **نتیجه: از مسیر رابط، هیچ جلسهٔ pkg قابل شروع نیست** و toastِ خطا هم علت را نمی‌گوید (گم‌شدن ریشه در «دوباره تلاش کنید»). نسخهٔ قبلی موج هم همین را دیده بود (عکس قدیمی `06-after-start-pkg-fail.png`).

### P2-۴) آدرس iframe بسته‌ای‌ها از `PUBLIC_BASE_URL` مطلق می‌آید — تبلت به دامنهٔ دیگر (workers.dev) می‌رود
`wrangler.toml:25` مقدار `PUBLIC_BASE_URL = https://center-system.sanjeshm.workers.dev` است و `service.ts:727` آدرس پیوند را با همین می‌سازد؛ `frameSrcFor` (session-mode.js:219-224) ترجیحاً همان `seq[].url` مطلق را می‌گذارد. برای نشست ساخته‌شده در محلی:
```
GET https://center-system.sanjeshm.workers.dev/api/m/<token-local>/state → 404 {"message":"این پیوند پیدا نشد پیدا نشد"}
GET http://localhost:8787/api/m/<همان توکن>/state → 200 {"state":"parent_pre"}
```
حتی اگر توکن آنجا بود، `onMessage` با شرط `event.origin !== location.origin` (session-mode.js:852) پیام `seq_done` فریم را دور می‌ریزد. این یافته روی هر استقراری که سایت و PUBLIC_BASE_URL یکی نباشند (یا پشت IP/دامنهٔ داخلی) برمی‌گردد.

### P2-۵) جزئیات خطای zod انگلیسی است — برای درمانگرِ فارسی‌زبان بی‌معنا
`routes.ts:460-466` پیام فارسی می‌دهد ولی `details[].message` پیش‌فرض انگلیسی zod است (بدون errorMap فارسی در کل مخزن — جست‌وجو انجام شد):
```json
{"error":"VALIDATION_ERROR","message":"ورودی نامعتبر است","details":[{"path":"items","message":"Too big: expected array to have <=4 items"}]}
```
دو مسیر «تعداد ۵ اسلات» و «۵ id خلاصه» و «slot=7» همه انگلیسی دادند؛ در حالی که خطاهای سرویس فارسی‌اند (تفاوت لایه‌ای). کمکی به UI هم نمی‌شود چون `startSession` فقط toast عمومی می‌دهد. همچنین `service.ts:2060` برای «هیچ id» هم پیام «بیشتر از ۴ جلسه…» می‌دهد (پیام نادرست برای کمینه).

### P3-۶) متن خطا «این پیوند پیدا نشد پیدا نشد»
`service.ts:1054/1070` رشتهٔ کامل را به‌عنوان «resource» به `NotFoundError` می‌دهند و `errors.ts:47` پسوند « پیدا نشد» را دوباره می‌چسباند (خروجی زنده در بخش P2-۴).

### P3-۷) ابطالِ گروهِ فقط-arcade همیشه 404 می‌دهد
`createSessionGroup` برای arcade ردیف `game_sessions` نمی‌سازد؛ پس `revokeSessionGroup` (service.ts:2035-2039) `NotFoundError('نشست')` می‌دهد. UI در `endSession` (session-mode.js:938-940) بدون شرط revoke می‌زند و `.catch(()=>{})` خطا و 404 کنسول را می‌بلعد (بخش B). بی‌ضرر ولی نویز شبکه/کنسول و بدون audit.

### P3-۸) ناسازگاری ظریف قرارداد draft «مسیر جلسه» برای ردیف‌های kind
`placePath` (games.js:705-716) برای ردیف‌های kind رِفِ kind (مثل `gonogo`) را در draft می‌گذارد؛ `prefillDraft` (session-mode.js:337) جست‌وجوی `ref === kind` در فعالیت‌های pkg (که refشان شناسهٔ بسته است) انجام می‌دهد → اگر برای اسلاتی فقط ردیف kind وجود داشت، هرگز پیش‌پر نمی‌شود و toast گمراه‌کنندهٔ «برخی فعالیت‌های ارسالی…» می‌آید. امروز چون arcadeها اول هر اسلات نشسته‌اند و ظرفیت‌ها ۱/۲/۱ است، مخفی مانده (تست زندهٔ CTA: toast «پیش‌پر شد» + hash → students — عکس b9). `resolveSuggestFlow` (session-mode.js:711-716) برعکس، kind را درست با `kinds.includes` حل می‌کند.

### P3-۹) موارد جزئی
- دو متن متفاوت برای `INVALID_JSON`: `routes.ts:468` «بدنهٔ درخواست…» در برابر خروجی واقعی results با queue نامعتبر از هندلر سراسری `error-handler.ts:49` «بدنه درخواست…».
- `sessionGroupResults` با queue: `order` آیتم‌ها را `items.length` می‌گذارد نه `q.order` (service.ts:1986) — با صف UI بی‌اثر ولی با صف دستی گمراه‌کننده.
- هشدار preload `logo-192.png` دو بار در هر مسیر (console).
- پیام «مشخص نبودن باند سنی» در خط جلسه («باند سنی ثبت‌نشده — مبنای محاسبه: نردبان ۷ تا ۱۲ سال») شفاف است؛ ولی وقتی کودک بدون تاریخ تولد باشد، برچسب band_score در کارت UI اصلاً نشان داده نمی‌شود (فقط ستاره‌ها) — ارتباط امتیاز ۰-۱۰۰ با درمانگر فقط از مسیر گزارش ممکن است، نه خلاصهٔ حالت جلسه (گپ نمایشی).

---

## چک‌لیست رفتارهای سالم (تأییدشده)
- 201 ساخت گروه ۳فعالیتی با slot رشته‌ای و تبدیل zod به ۰/۱/۲ ✓ (routes.ts:98-100)
- خطای فارسی سرویس برای ref تکراری/ناموجود و کودک ناموجود ✓
- results بعد از ابطال خواندنی می‌ماند؛ ابطال دوم idempotent ✓
- خلاصهٔ ۰-۱۰۰ + خطوط فارسی + جلالی + disclaimer + ماندگاری در `results_json` (مایگریشن 0146 در استفاده ✓)
- گیت نقش‌ها (therapist مجاز، بدون توکن 401، توکن جعلی AUTH_ERROR) ✓
- بازیابی وسط نشست از `gmk_session_live` وقتی sid واقعی است ✓ (عکس b6) و بازیابی index درست (فعالیت ۲) ✓
- مودال تأیید «پایان جلسه» و خلاصهٔ پایانی با برچسب «فعالیت مستقل — بدون ثبت نتیجه» برای arcade ✓ (b7/b8)

## پیشنهاد موج توسعه (اولویت‌دار)
1. **موج «تحویل‌پذیری تبلت» (هر سه P1 با هم):** در `session-mode.js` خواندن `res.data` در startSession؛ در CSP برای `/m/*` و `/arcade/*` اجازهٔ فریم same-origin (`frame-ancestors 'self'` + حذف `X-Frame-Options` روی همین دو مسیر)؛ هم‌ترازسازی قرارداد ref (پیشنهاد: سرور ref بسته را به mission_ref تبدیل کند — پرس‌وجوی مأموریت با JOIN بسته — یا UI مثل suggestFlow با `kinds`/mission_ref بفرستد).
2. **موج «آدرس عمومی»:** ساخت url در `seq` نسبی یا هم‌مبدأ با `location.origin` کلاینت؛ `PUBLIC_BASE_URL` فقط برای پیوندهای پیامکی/بات بماند (wrangler.toml:25 برای dev خالی/نسبی شود).
3. **موج «پیام‌ها»:** errorMap فارسی برای zod (یا نگاشت پیام‌های پرتکرار در routes)، اصلاح دو متن `INVALID_JSON`، «پیدا نشد پیدا نشد»، پیام کمینهٔ summary، و نمایش پیام خطای واقعی سرور در toast شروع نشست.
4. **موج «نمایش امتیاز»:** افزودن امتیاز مقیاس‌شدهٔ ۰-۱۰۰ و خط فارسی هر فعالیت به کارت‌های خلاصهٔ حالت جلسه (داده‌اش الان در `results_json` هست ولی UI فقط ستاره می‌گیرد) + پاک‌سازی revoke بی‌فایدهٔ گروه‌های فقط-arcade.

— عامل تست T4 · هیچ تغییری در مخزن اعمال نشد.
