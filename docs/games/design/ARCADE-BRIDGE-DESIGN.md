# طراحی پل نتیجهٔ بازی‌های arcade — موج ۵ سند PIVOT (سطح یک نردبان همگرایی)

نسخهٔ سند: ۱٫۰ · تاریخ: ۲۰۲۶-۱۲-۰۴ · مالک: تیم طراحی · وضعیت: قرارداد قطعی برای پیاده‌سازی — نخستین بازی: «ترمز» (stop-signal-fa)
مکمل: PIVOT-REHACOM-CAPTAINSLOG.md (بند ۵، سطح یک) و RESULTS-ENGINE-DESIGN.md (بندهای ۰ و ۲-۱ و ۲-۲ و ۶)

## ۰) هدف و تصمیم‌های قطعی

پل نتیجه، خروجی هر دور بازی کپی‌شده را در «حالت جلسهٔ درمانگر» به سرور می‌برد و در خلاصهٔ جلسه و پروفایل دانش‌آموز می‌نشیند. دامنهٔ سطح یک: فقط مدت، امتیاز خام، پایان موفق/بی‌حرکت و چند سنجهٔ اختصاصی — بدون بانک آیتم، بدون تجویز، بدون نمره‌دهی سروری. بازی مستقل بیرون جلسه فقط localStorage می‌نویسد و هیچ ارسالی ندارد. تصمیم‌های قطعی: پل مشترک فایل‌محور `arcade-bridge.js` با API سه‌تابعی روی window؛ endpoint عمومی توکن‌محور `POST /api/arcade/:token/results` در `registerGamesPublicRoutes`؛ ذخیره‌سازی با جدول افزودهٔ تازهٔ `arcade_results` به‌همراه `arcade_bridge_tokens`، نه استفاده از زنجیرهٔ game_sessions/game_attempts؛ مایگریشن پیشنهادی ۰۱۴۷ (تخصیص شماره با coordinator).

## ۱) پل مرورگر — `public/assets/arcade/bridge/arcade-bridge.js`

- فایل مشترک هم‌مبدا، بدون وابستگی؛ هر بازی با تگ `<script src="/assets/arcade/bridge/arcade-bridge.js" defer></script>` پیش از اسکریپت خودش بارش می‌کند.
- حالت جلسه فقط از نشانی قاب خوانده می‌شود؛ سرور در `createSessionGroup` برای آیتم‌های arcade به فیلد `url` همین دو پارامتر را می‌افزاید: `/arcade/<slug>/?bridge=<توکن کوتاه‌عمر>&ai=<ایندکس فعالیت>`. بدون `bridge` = بازی مستقل: پل شنوندهٔ خاموش است؛ هیچ fetch، هیچ نگهداری توکن.
- API توزیع‌شده روی window — همهٔ متدها بدون پرتاب استثنا و با پاسخ نتیجه:

```ts
interface ArcadeReportPayload { /* بند ۲ */ }
interface ArcadeBridgeApi {
  begin(): void;   // آغاز دور؛ مُهر شروع duration_ms را می‌گیرد
  report(payload: ArcadeReportPayload): { sent: boolean; queued: boolean };
  context(): { in_session: boolean; game_slug: string | null; activity_index: number | null };
}
window.ArcadeBridge = ...; // بازی فقط با «window.ArcadeBridge?.» صدا می‌زند
```

- ارسال: `fetch('POST /api/arcade/<token>/results')` با هدر `Content-Type: application/json`، `credentials: 'omit'` و `keepalive: true`؛ پاسخ ۲xx یعنی sent. شکست شبکه یا سرور → یک رکورد معلق در کلید localStorage `__arcade_bridge_pending` (فقط payload و هش SHA-256 توکن با crypto.subtle؛ رشتهٔ خام توکن هرگز localStorage نمی‌رود) و تلاش دوباره در نخستین بارگذاری بعدیِ پل با همان توکن. پس از report با end_state «completed»، پل به والد `parent.postMessage({ type: 'seq_done', index: <ai> }, location.origin)` می‌فرستد تا دکمهٔ «بعدی» حالت جلسه آماده شود — همان قرارداد فعلی session-mode.
- پایان بی‌حرکت: با `visibilitychange`→hidden یا `pagehide` (یک‌بار، با latch) اگر begin شده و reportِ کامل نرسیده، پل خودش `end_state: 'abandoned'` را با duration اندازه‌گرفته می‌فرستد؛ بازی هیچ کد ابطالی نمی‌نویسد.
- `duration_ms` را خودِ پل می‌سازد (فاصلهٔ begin تا report/pagehide)؛ بازی آن را ارسال نمی‌کند. slug بازی از `location.pathname` استخراج می‌شود، نه از پیکربندی.

## ۲) بارنامهٔ payload — قرارداد دقیق

کلیدها snake_case لاتین ثابت‌معنا؛ بدون هیچ کلید پاسخ یا دادهٔ خام آزمون (payload فقط تجمیع criterion است). سن به‌صورت `age_years` می‌آید و «باند سنی» در لبهٔ نمایش از AGE_BANDS ساخته می‌شود — باند در بارنامه و DB ذخیره نمی‌شود تا دو جدول باند پدید نیاید.

```json
{
  "schema_version": 1,
  "game_slug": "stop-signal-fa",
  "level_index": 2,
  "end_state": "completed",
  "score_raw": 2,
  "age_years": 8,
  "duration_ms": 214350,
  "metrics": {
    "ssrt_ms": 187,
    "ssrt_valid": 1,
    "stop_rate": 0.727,
    "go_count": 41,
    "stop_count": 12,
    "final_ssd_ms": 300,
    "median_go_rt_ms": 487,
    "stars": 2,
    "passed": 1
  }
}
```

| فیلد | واحد/دامنه | منبع |
|---|---|---|
| duration_ms | ms، صحیح ۰ تا ۳٬۶۰۰٬۰۰۰ | پل (begin تا report/pagehide) |
| end_state | completed یا abandoned | بازی (completed) / پل (abandoned) |
| score_raw | امتیاز خام دور؛ برای ترمز = ستاره ۰ تا ۳، در abandoned null | criterion.stars |
| level_index | شمارهٔ مرحلهٔ LEVELS، ۱ تا ۱۶ | levelIndex+۱ |
| age_years | سال کامل، ۳ تا ۱۵؛ نامعلوم null | CHILD_AGE |
| ssrt_ms | ms صحیح؛ ssrt_valid=۰ یعنی null | criterion.ssrt |
| ssrt_valid | ۰ یا ۱ (شرط حداقل ۸ گوی معتبر) | criterion.ssrtValid |
| stop_rate | نسبت ۰ تا ۱ با سه رقم اعشار | criterion.stopRate |
| go_count | شمار آزمون‌های گوی بخش اصلی = درست+منقضی+اشتباه | شمارش‌های session |
| stop_count | شمار آزمون‌های ایست = موفق+ناموفق | stopSuccess+stopFail |
| final_ssd_ms | ms، آخرین مقدار نردبان SSD (۵۰ تا سقف مرحله) | session.ssd پس از آخرین ایست |
| median_go_rt_ms | ms، میانهٔ RT گوهای معتبر؛ بدون داده null | criterion.medianGo |
| stars / passed | ۰ تا ۳ / ۰ یا ۱ | criterion |

بارنامهٔ abandoned حداقلی است؛ سرور با superRefine روی end_state دو شاخه می‌سازد.

نکتهٔ بازی «ترمز»: امروز wrongGo و noResponseGo در بخش تمرین هم شمرده می‌شوند؛ در پیاده‌سازی شمارش این دو فقط برای بخش اصلی اعمال می‌شود تا go_count دقیق باشد.

## ۳) سمت سرور — endpoint، اعتبارسنجی، ذخیره‌سازی

- جای endpoint: فایل `src/domain/games/routes.ts`، داخل `registerGamesPublicRoutes` کنار مسیرهای `/api/m/:token/*` — همان الگوی پروژه برای API عمومی نشستی. متد سرویس تازه در `service.ts`؛ خطاها با `publicError` موجود و `Cache-Control: no-store`.

```ts
app.post('/api/arcade/:token/results', async (c) => {
  const body = ArcadeResultReportSchema.parse(await c.req.json<unknown>());
  return c.json({ data: await service.arcadeResultReport(c.req.param('token'), body) }, 200, jsonHeaders);
});
```

- اعتبارسنجی zod: schema عین ساختار بند ۲ (schema_version: z.literal(1)، end_state: enum، اعداد صحیح با کف‌وسقف جدول، metrics هر بازی زیر‌schema خودش). `game_slug` باید با slug ردیف توکن برابر باشد؛ تخلف → VALIDATION_ERROR با پیام فارسی از `faZodIssueMessage`. احراز توکن: SHA-256 هگز و مقایسه با `token_hash`، سپس چک انقضا و ابطال — بدون cookie و بدون لاگین، هم‌تراز `/api/m/:token/*`.

انتخاب ذخیره‌سازی — مقایسه و رأی قطعی:
- گزینهٔ الف، استفاده از زنجیرهٔ موجود game_sessions/game_attempts: رد می‌شود. arcade مأموریت و نسخهٔ بسته ندارد و game_sessions با mission_id و تجویز گره خورده است (پیوند NOT NULL)؛ ساختن ردیف‌های تجویز مصنوعی، قرارداد سطح یک («بدون بانک آیتم، بدون تجویز») و مسیر re-score موتور نتایج را می‌شکند.
- گزینهٔ ب، جدول افزودهٔ تازه: انتخاب می‌شود. فقط-افزودنی، صفر اثر جانبی بر مسیرهای فعلی، و با `group_id` به گروه تبلت می‌پیوندد بدون دست‌زدن به game_sessions.

مایگریشن پیشنهادی (شمارهٔ ۰۱۴۷ — تخصیص نهایی با coordinator؛ فقط-افزودنی):

```sql
CREATE TABLE IF NOT EXISTS arcade_bridge_tokens (
  token_hash TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  child_id TEXT NOT NULL REFERENCES students(id),
  game_slug TEXT NOT NULL,
  activity_index INTEGER NOT NULL,
  issued_by TEXT NOT NULL REFERENCES staff(id),
  expires_at TEXT NOT NULL, revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS arcade_results (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  child_id TEXT NOT NULL REFERENCES students(id),
  game_slug TEXT NOT NULL,
  activity_index INTEGER,
  end_state TEXT NOT NULL CHECK (end_state IN ('completed','abandoned')),
  duration_ms INTEGER, score_raw INTEGER, age_years INTEGER,
  metrics_json TEXT NOT NULL, metrics_version TEXT NOT NULL DEFAULT '1',
  updated_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (group_id, game_slug)
);
CREATE INDEX IF NOT EXISTS idx_arcade_results_child ON arcade_results(child_id, created_at);
```

- عمر توکن = SESSION_LINK_TTL_MINUTES (۱۲۰ دقیقه). نوشتن دوبارهٔ همان گروه+بازی همان ردیف را به‌روزرسانی می‌کند — **از موج ۱.۲۷.۱۷۸ با قاعدهٔ «نخستین run کامل نشست»**: upsert فقط تا پیش از نخستین `end_state='completed'` باز است (`WHERE arcade_results.end_state <> 'completed'`)؛ پس از نخستین run کاملِ نشست، هیچ گزارش تمرینی/بررسی/راه‌افتاده‌ای خط پایهٔ همان گروه+بازی را رونویسی نمی‌کند و گزارش کاملِ دوم پذیرفته می‌شود ولی بی‌اثر می‌ماند (آخرین‌نویسِ برنده فقط میان runهای ناتمام). ابطال گروه در `revokeSessionGroup` توکن‌های arcade همان گروه را نیز ابطال می‌کند؛ هر گزارش ثبت audit با action «game_arcade_result_report».
- `sessionGroupResults` برای آیتم‌های arcade به‌جای «بدون ثبت»، ردیف arcade_results همان گروه را می‌خواند و در فیلد تازهٔ `result` برمی‌گرداند؛ `no_record: true` فقط وقتی می‌ماند که ردیفی وجود نداشته باشد.

## ۴) نمایش — خلاصهٔ جلسه و پروفایل

- خلاصهٔ پایانی حالت جلسه (`renderSummary` در session-mode.js)، کارت arcade:
  - پایان موفق: «ترمز — زمان ایست ۱۸۷ میلی‌ثانیه · نرخ ایست ۷۳ درصد · ستاره‌ها ۲ از ۳»
  - بی‌حرکت/ناتمام: «ترمز — ناتمام؛ در این جلسه فقط اجرا شد»
  - بدون ردیف نتیجه (وضع موجود): «بدون ثبت نتیجه — فقط اجرا»
- پروفایل دانش‌آموز (student-profile.js، تب «تمرین‌ها و بازی‌ها»): بخش تازهٔ «فعالیت‌های مستقل» با یک خط برای هر ردیف arcade_results کودک: «۲۰۲۶-۱۲-۰۵ · ترمز · زمان ایست ۱۸۷ میلی‌ثانیه · نرخ ایست ۷۳ درصد».
- همهٔ ارقام با `fa()` فارسی می‌شوند؛ درصد از `Math.round(stop_rate * 100)`؛ رشتهٔ فارسی فقط در لبهٔ نمایش ساخته می‌شود — همان قاعدهٔ موتور نتایج؛ هیچ رشتهٔ فارسی در payload یا DB نیست.

## ۵) قرارداد CSP

- arcade و پل فقط اسکریپت هم‌مبدا فایل‌محور: `script-src 'self'` — inline و eval و CDN ممنوع؛ شنونده‌ها فقط با addEventListener؛ هیچ تغییر در PUBLIC_PAGE_CSP و EMBEDDABLE_ACTIVITY_PAGE_CSP لازم نیست.
- ارسال نتیجه تحت `connect-src 'self'` مجاز است (POST هم‌مبدا).
- فریم‌بندی `/arcade/*` با همان قاعدهٔ موجود ورکر (SAMEORIGIN با frame-ancestors self) می‌ماند.
- توکن فقط در query نشانی قاب هم‌مبدا جابه‌جا می‌شود؛ چون CSP هیچ منبع بیرونی (img/connect/form) به مبدا دیگر نمی‌دهد، مسیر نشت Referer بیرونی وجود ندارد.

## ۶) مالکیت پیاده‌سازی و آزمون‌ها

ساخته‌شدنی: `public/assets/arcade/bridge/arcade-bridge.js`؛ `migrations/0147_arcade_results.sql` (پیشنهادی). تغییرپذیر: `public/arcade/stop-signal-fa/index.html` (یک تگ script)؛ `public/arcade/stop-signal-fa/js/stop-signal.js` (begin در startSession، report در finishSession، شمارش بخش اصلی)؛ `src/domain/games/types.ts` (نوع payload و result)؛ `src/domain/games/routes.ts` (schema و endpoint)؛ `src/domain/games/service.ts` (صدور/ابطال توکن، arcadeResultReport، result در sessionGroupResults)؛ `public/assets/js/views/session-mode.js` (خط نتیجهٔ arcade)؛ `public/assets/js/views/student-profile.js` (بخش فعالیت‌های مستقل).

آزمون‌های هدفمند پیشنهادی:
- `src/__tests__/arcade-bridge.test.ts`: تجزیهٔ استاتیک criterion→payload با مقادیر طلایی، حالت مستقل بدون هیچ fetch، واحدها (سه‌اعشاری stop_rate، سقف duration).
- e2e سرویس: صدور توکن برای آیتم arcade در گروه، POST موفق/منقضی/ابطال‌شده، upsert آخرین‌نویس، ظهور result در sessionGroupResults، ثبت audit.
- گونهٔ فرانت: حفظ bridge/ai در frameSrcFor، رندر خطوط فارسی با ارقام فارسی، گیت ratchet پین‌های فرانت. گیت‌های پیش از انتشار: typecheck، qa:games، smoke:games، check:csp-hash، تست مرورگر واقعی تبلت (اجرای ترمز داخل حالت جلسه و دریافت نتیجه در خلاصه).

## گام بعدی برای تیم توسعه

۱. تخصیص شمارهٔ مایگریشن (۰۱۴۷ پیشنهادی) و اجرای جدول‌های arcade_results و arcade_bridge_tokens.
۲. ساخت arcade-bridge.js با قرارداد بند ۱ و آزمون بارنامه.
۳. اتصال ترمز: تگ script، begin در startSession، report در finishSession با payload بند ۲.
۴. endpoint عمومی و سرویس گزارش، افزودن result به sessionGroupResults، ابطال توکن‌ها در revoke.
۵. دو لبهٔ نمایش (خلاصهٔ جلسه و پروفایل) با خطوط بند ۴؛ سپس تعمیم پل به بقیهٔ arcadeها — سنجهٔ تازهٔ هر بازی فقط با افزودن کلید تازه به schema، هرگز تغییر معنای کلید موجود.
