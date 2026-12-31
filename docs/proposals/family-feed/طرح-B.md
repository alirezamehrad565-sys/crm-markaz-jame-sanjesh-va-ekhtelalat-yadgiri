# طرح B — «رویدادمحور داده‌ای» (ستون فقرات کانونی فید خانواده)

مسابقه طراحی گام ۲ «فید خانواده» · رقیب B · مخزن ۱.۳۰.۲۱ (سه مرکز زنده)

- **لنز:** «با فرزند من چه گذشت» باید یک *رویداد کانونی* باشد، نه چند پیام پراکنده. امروز هر مسیر ارسال، خودش پیام می‌سازد و خودش dedup می‌کند و تاریخچه‌اش از سه منبع ناهمگون (ردیف‌های `notifications`، `audit_log` با شناسه‌های مرکب، و جدول‌های منبع) دوخته می‌شود. این طرح یک جدول رویداد (`family_feed_events`) و یک نقطه صدور (`emitFamilyEvent`) می‌سازد و همه مسیرهای ارسال خانواده را به همان یک مسیر وصل می‌کند؛ پیام ربات از روی رویداد رندر می‌شود، نه کنار آن.
- **اصل سبکی مهاجرت:** فقط-افزودنی (الگوی 0146/0162/0166/0167)، پیوندهای نرم بدون `REFERENCES`، فقط دو ایندکس، بدون هیچ بک‌فلی — تاریخ پیش از انتشار با مسیرهای فعلی (تایم‌لاین و تب ارتباطات) سر جایش می‌ماند و فقط رویدادهای تازه وارد spine می‌شوند.
- **سکوت واژگانی:** در UI فقط «فید خانواده»، «رویداد» و برچسب‌های فارسی رویدادها اضافه می‌شود؛ «event_type» و «dedup_key» هرگز به فارسیِ رابط نمی‌آیند. هیچ ایموجی هیچ‌جا.
- **سیاست شکست:** صدور رویداد «تلاش-خوب» است — شکستش هرگز مسیر ارسال را نمی‌شکند (همان الگوی هوک نتیجه بازی: `src/domain/games/service.ts:2441-2445`)، ولی چون رویداد قبل از صف‌شدن پیام درج می‌شود، هیچ ارسال موفقی هم بی‌رویداد نمی‌ماند.

---

## ۱) خلاصه تصمیم — چرا ستون فقرات، نه استخراج سمت خواندن

امروز «تاریخچه پیام به خانواده» چهار ضعف ساختاری دارد که با کوئری هوشمندتر سمت خواندن حل نمی‌شود:

| ضعف امروز | شاهد در کد | پیامد |
|---|---|---|
| رویدادِ بی‌پیام گم می‌شود | ارسال بازی با صفر چت متصل فقط `{ sent:false }` برمی‌گرداند (`src/domain/games/session-send.ts:196-199`) | خانواده بات را وصل می‌کند ولی گذشته را نمی‌بیند؛ هیچ ردی از تلاش ارسال باقی نمی‌ماند |
| dedup فقط سطح پیام و به‌ازای هر چت است | ایندکس جزئی `dedup_key` روی `notifications` (`migrations/0002_notifications.sql:20`) و چک SELECT در `src/core/notify/service.ts:83-89` | بازپخش همان گزارش نتیجه، سطح رویداد idempotent نیست؛ «یک رخداد = یک ردیف» تضمینی ندارد |
| تاریخچه از دوختن منابع ناهمگون ساخته می‌شود | تایم‌لاین `notifications` را با برچسب ثابت برمی‌گرداند (`src/application/student-timeline/service.ts:372-381`) و audit را با پارس رشتهٔ `resource_id` (`parseCompositeRef` در `pure.ts:177-181`) | قالب شکننده است؛ ضمناً برچسب قالب‌های `homework_assigned/homework_graded/homework_returned` در `NOTIFICATION_TITLES_FA` (`pure.ts:32-43`) نیست و همه به «پیام به خانواده ارسال شد» می‌افتند |
| خلاصه/دایجست و آمار، اتحاد ندارند | دایجست خانواده فقط از نوبت‌ها ساخته می‌شود (`src/application/notify/digest.ts:130-176`)؛ آمار «چند تکلیف/بازی/نتیجه این هفته» باید پنج جدول را union کند | صفحه‌بندی پایدار (cursor) و شمارش رویدادی ممکن نیست |

**تصمیم:** یک جدول `family_feed_events` با یونیک `dedup_key` و ستون‌های پیوند نرم، یک تابع صدور واحد `emitFamilyEvent()` که هر هشت مسیر ارسال خانواده صدا می‌زند، یک تابع رندر خالص `familyEventMessageLines()` که متن ربات را از روی ردیف رویداد می‌سازد، و یک اندپوینت خواندنی `GET /api/students/:id/family-feed`. دایجست و آمار رویدادی فاز بعد همین spine هستند (پیمایش پایدار با `occurred_at, id`).

**چرا استخراج سمت خواندن رد شد:** خواندنیِ derived نمی‌تواند (الف) رخدادهایی را که پیام نداشته‌اند ثبت کند، (ب) یونیک بودن سطح رویداد را تضمین کند (یونیک همیشه مال DB است، نه کوئری)، (ج) cursor پایدار برای صفحه‌بندی بدهد، (د) بدون دوختنِ شکنندهٔ audit_log، آمار رویدادی بدهد. spine فقط با یک INSERT هر چهار مشکل را می‌بندد و هزینه‌اش دو ایندکس است.

---

## ۲) جدول spine و قرارداد dedup

### ۲.۱ مهاجرت 0168 — فایل کامل `migrations/0168_family_feed_events.sql`

```sql
-- 0168 — فید خانواده: ستون فقرات رویدادمحور (گام ۲ «فید خانواده» — طرح B) — فقط-افزودنی
-- ردیف‌های کهن بک‌فیل نمی‌شوند؛ تاریخ پیش از انتشار با مسیرهای فعلی (تایم‌لاین/ارتباطات) دیده می‌شود.
-- پیوندها نرم‌اند (بدون REFERENCES — الگوی ستون‌های افزودنی 0146/0162/0166/0167)؛ حذف ردیف مبدأ هرگز spine را نمی‌شکند.
CREATE TABLE IF NOT EXISTS family_feed_events (
  id                 TEXT PRIMARY KEY,
  student_id         TEXT NOT NULL,
  event_type         TEXT NOT NULL,        -- واژگان بستهٔ §۲.۲
  occurred_at        TEXT NOT NULL,        -- ISO UTC؛ نمایش با jalali/تهران در لایهٔ رندر
  payload            TEXT NOT NULL,        -- JSON مینیمال؛ هرگز توکن/لینک/دادهٔ تماس در آن نیست
  dedup_key          TEXT NOT NULL,        -- قرارداد §۲.۳ — یونیک سطح رویداد
  actor_staff_id     TEXT,                 -- پیوند نرم: صادرکنندهٔ انسانی (درمانگر/منشی)
  appointment_id     TEXT,                 -- پیوند نرم: جلسهٔ مرتبط (0167 سازگار)
  exercise_batch_id  TEXT,                 -- پیوند نرم: بستهٔ تمرین ارسالی
  game_result_id     TEXT,                 -- پیوند نرم: ردیف arcade_results
  family_visible     INTEGER NOT NULL DEFAULT 1,  -- صفر = فقط تاریخچهٔ کارکنان (مثلاً تلاش ارسال بی‌چت)
  created_at         TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_family_feed_events_dedup ON family_feed_events(dedup_key);
CREATE INDEX IF NOT EXISTS idx_family_feed_events_student ON family_feed_events(student_id, occurred_at DESC, id DESC);
```

- دقیقاً دو ایندکس: یونیک dedup و خواندن فید (پرس‌وجوی تب فید و دایجست آینده همیشه `student_id + بازه` است؛ هیچ ایندکس سومی لازم نیست).
- `family_visible` فیلد دید است نه حذف: رویداد «ارسال تکلیف تلاش شد ولی ولیّ متصل نبود» برای کارکنان قابل مشاهده و برای خانواده نامرئی است.
- پس از ساخت فایل: ردیف ۱۶۸ در `docs/MIGRATIONS.md` (گیت `check-migrations-doc`) و SHA-256 در `docs/migrations-manifest.json` (گیت `check-migrations-manifest`) — شمارهٔ بعدی آزاد دقیقاً 0168 است (`docs/MIGRATIONS.md:249`).

### ۲.۲ واژگان بستهٔ event_type (فاز ۱)

| event_type | مبدأ | family_visible |
|---|---|---|
| `session_scheduled` / `session_moved` / `session_cancelled` | چرخهٔ نوبت (بند ۳، ردیف ۸) | ۱ برای دانش‌آموزانِ اعلان‌گرفته |
| `session_attendance` | ثبت غیبت | ۱ |
| `exercise_sent` | ارسال بستهٔ تکلیف | ۱ |
| `exercise_graded` | تصحیح تکلیف | ۱ |
| `exercise_returned` | برگشت تکلیف از بات | ۱ |
| `game_sent` | ارسال نشست بازی | ۱ (تلاش بی‌چت: ۰) |
| `game_result` | هوک نتیجه arcade | ۱ |
| `family_message` | پیام آزاد به خانواده | ۱ |

`session_report` و `report_snapshot` (اسنپ‌شات گزارش دوره) برای فاز ۲ رزرو شده‌اند و در این شماره مصرف نمی‌شوند؛ افزودن عضو جدید واژگان فقط با تست نگهبانِ پیشوند مجاز است.

### ۲.۳ قرارداد dedup — یک قاعده برای همه

```
dedup_key = 'ff:' + event_type + ':' + anchor + [':' + attempt]
```

- `anchor` شناسهٔ پایدار ردیف مبدأ است (نه زمان): `batchId`، `resultId`، `appointmentId:studentId`، `submissionId`.
- `attempt` فقط برای رخدادهایی که تکرارشان *عمداً* رخداد تازه است — همان معنای سطل دقیقهٔ امروز، بدون تغییر رفتار: `exercise_sent` و `game_sent` سطل دقیقه می‌گیرند (سازگار با `hwb:` و `gs:` فعلی)، `family_message` سطل دقیقه (سازگار با ISOزمانِ امروز در `senders.ts:95`).
- رویدادهای پایدار بدون attempt: `game_result` = `ff:game_result:<resultId>` (دقیقاً همان تضمین `ff:game:<id>` امروز در `session-send.ts:246` — بازگشت همان گزارش هرگز رویداد تازه نمی‌سازد)، `exercise_returned` = `ff:exercise_returned:<submissionId>`، `session_attendance` = `ff:session_attendance:<appointmentId>:<studentId>`.
- **تفاوت ریشه‌ای با امروز:** رویداد یک ردیف است، نه به‌ازای هر چت؛ تکثیرِ چت‌ها (چند ولیّ/چند کارمند) مالِ لایهٔ `notifications` می‌ماند که خودش dedup به‌ازای چت دارد (`core/notify/service.ts:83-89`). بدین ترتیب «یک رخداد = یک ردیف spine» و «یک پیام = یک ردیف notifications» دو سطح مستقل idempotency می‌شوند.
- تست نگهبان: جدول ثابتِ پیشوندها (`ff:` + نوع) در یک تایپ‌فایل و آزمون آن — دو نوع نباید هم‌anchor با هم‌attempt تولید کنند.

### ۲.۴ خوانش‌های مرجع روی spine — همان کوئری‌هایی که فید/دایجست/آمار را می‌بندند

```sql
-- فید صفحه‌بندی‌شده (اندپوینت §۵) — cursor پایدار با (occurred_at, id)
SELECT id, event_type, occurred_at, payload, appointment_id, exercise_batch_id, game_result_id, family_visible
  FROM family_feed_events
 WHERE student_id = ? AND family_visible = ?
   AND (? IS NULL OR occurred_at >= ?) AND (? IS NULL OR occurred_at <= ?)
 ORDER BY occurred_at DESC, id DESC
 LIMIT ? OFFSET ?;

-- پنجرهٔ دایجست خانواده (فاز ۲) — یک اسکن روی همین ایندکس دوم، بدون union پنج جدول
SELECT event_type, COUNT(*) AS n FROM family_feed_events
 WHERE student_id = ? AND family_visible = 1 AND occurred_at BETWEEN ? AND ?
 GROUP BY event_type;
```

هر دو خوانش فقط با ایندکس دوم §۲.۱ پوشش داده می‌شوند (`student_id, occurred_at DESC, id DESC`) — دلیل اینکه هیچ ایندکس سومی لازم نیست. خوانش «آمار هر جلسه» هم با join نرم روی `appointment_id` ممکن است که دقیقاً هم‌الگوی آمار مجازی 0167 است (`src/application/__tests__/e2e-virtual-ed.test.ts:109-121`).

---

## ۳) emitFamilyEvent و نقاط اتصال (file:line واقعی)

### ۳.۱ کمکی واحد — `src/core/family-feed/emitter.ts` (پروندهٔ تازه، خالص و تست‌پذیر)

```ts
export interface FamilyEventInput {
  studentId: string;
  eventType: FamilyEventType;            // union بستهٔ §۲.۲
  payload: Record<string, unknown>;      // مینیمال — بدون توکن/لینک
  dedupKey: string;
  occurredAt?: string;                   // پیش‌فرض now
  actorStaffId?: string | null;
  appointmentId?: string | null;
  exerciseBatchId?: string | null;
  gameResultId?: string | null;
  familyVisible?: boolean;               // پیش‌فرض true
}
export function buildFamilyEvent(input: FamilyEventInput, nowIso: string): FamilyEventRow;  // خالص: JSON.stringify، پیش‌فرض‌ها، اعتبارسنجی پیشوند dedup
export async function emitFamilyEvent(db: DbClient, input: FamilyEventInput): Promise<{ id: string | null; duplicate: boolean }>;
```

- درج با همان الگوی صف اعلان: SELECT روی `dedup_key`، سپس INSERT و گرفتن خطای یونیک در مسابقه (`src/core/notify/service.ts:80-118`) — `ON CONFLICT(dedup_key) DO NOTHING` در D1 رفتار بازگشت پایدار ندارد، پس الگوی دوپله‌ای موجود انتخاب شد.
- `emitFamilyEvent` مستقیماً `db` می‌گیرد و وابستگی سازندهٔ سرویس‌ها را تغییر نمی‌دهد؛ الگوی `setSendObserver` برای «اعلان» می‌ماند، ولی spine یک *واقعهٔ دامنه* است نه اعلان، پس ایمپورت مستقیم از `@core/family-feed` درست‌ترین مالکیت است (دامنه‌ها همین امروز `@core/db` را ایمپورت می‌کنند — `session-send.ts:14`).
- صدور همیشه در `try/catch` با `log.warn('family_feed.emit_failed', …)` — شکست emit هرگز مسیر ارسال را نمی‌شکند (بند ۷).

### ۳.۲ هشت نقطهٔ اتصال — همهٔ مسیرهای ارسال خانواده

| # | نقطهٔ اتصال (واقعی) | event_type | anchor / attempt | نکتهٔ سازگاری |
|---|---|---|---|---|
| ۱ | ارسال بستهٔ تکلیف: `src/domain/exercise-bank/service.ts:1719-1726` — جایی که امروز `hwb:${batchId}:${minuteBucket}` می‌رود | `exercise_sent` | `ff:exercise_sent:<batchId>:<minuteBucket>` | ردیف بسته `appointment_id` دارد (0167) → ستون پیوند نرم پر می‌شود؛ رفتار ارسالِ دوباره همان امروز می‌ماند |
| ۲ | ارسال نشست بازی: `src/domain/games/session-send.ts:209-216` — جای `gs:${clean}:${minuteBucket}` | `game_sent` | `ff:game_sent:<sessionId>:<minuteBucket>` | پیام لینک/توکن تازه در لحظهٔ ارسال صادر می‌شود (`session-send.ts:137-173`) و فقط شمارش/انقضا در payload می‌نشیند |
| ۳ | خبر نتیجه بازی: هوک در `src/domain/games/service.ts:2441-2445` به `notifyGameResultOf` (`session-send.ts:232-248`) | `game_result` | `ff:game_result:<resultId>` | کلید پایدار `ff:game:` امروز به‌صورت موقت به spine کپی می‌شود؛ لایهٔ notifications همان `ff:game:<id>:<chatId>` قدیمی را نگه می‌دارد تا هیچ تکراری در دورهٔ گذار ساخته نشود |
| ۴ | تصحیح تکلیف: `src/application/notify/senders.ts:377-421` (`notifyHomeworkGraded`، کلید امروز خط 407) | `exercise_graded` | `ff:exercise_graded:<assignmentId>:<tehranTodayYmd>` | معنای «حداکثر یک خبر تصحیح در روز برای هر تکلیف» حفظ می‌شود |
| ۵ | برگشت تکلیف از بات: `src/application/notify/exercise-submission-bot.ts:122-140` (کلید امروز خط 135) | `exercise_returned` | `ff:exercise_returned:<submissionId>` | امروز به‌ازای هر گیرنده کلید دارد؛ سطح رویداد یک ردیف |
| ۶ | غیبت: `src/application/notify/senders.ts:317-375` (`notifyAttendanceMarked`، کلید امروز خط 361) | `session_attendance` | `ff:session_attendance:<appointmentId>:<studentId>` | فقط `absent` و نوبتِ غیرلغوشده — همان گاردهای خطوط 318 و 323 |
| ۷ | چرخهٔ نوبت: `notifyLifecycle` در `senders.ts:200-295` با برنامه‌ساز خالص `lifecycle.ts:54-148` (کلیدهای `lc:` در 95/117/143) | `session_scheduled/moved/cancelled` | `ff:session_<event>:<appointmentId>:<studentId>[:<previous.startAt>]` | فقط دانش‌آموزانی که اعلان خانواده گرفتند؛ سهم کارمند/کلاس spine نمی‌گیرد (خانواده‌محور است) |
| ۸ | پیام آزاد به خانواده: `senders.ts:62-110` (`sendReportToStudentFamily`، کلید امروز خط 95) | `family_message` | `ff:family_message:<studentId>:<minuteBucket>` | `teacher_report` (خط 18-60) عمداً spine نمی‌گیرد — فیدِ ولیّ است نه معلم |

نقطهٔ اتصال‌ها از سیم‌کشی‌های موجود تغذیه می‌شوند: مشاهده‌گرهای `composition.ts:320-324` (چرخهٔ نوبت)، `326-331` (حضور)، `335-343` (تصحیح)، `390-401` (ارسال تکلیف) و `443-454` (بازی‌ها) دست‌نخورده می‌مانند؛ emit در همان تابع‌های ارسالِ مبدأ و *قبل از* `notify.enqueue` درج می‌شود تا هیچ ارسال موفقی بی‌رویداد نماند.

### ۳.۳ ترتیب عملیات مشترک هر نقطهٔ اتصال (یک مسیر، یک قرارداد)

```
۱. گاردهای موجودِ همان مسیر (مالکیت/اعتبارسنجی/چت‌های متصل) — دست‌نخورده
۲. emitFamilyEvent(db, buildFamilyEvent(...))        ← try/catch، شکست فقط log.warn
۳. notify.enqueue / enqueueToMany (الگوی موجود)      ← متن از familyEventMessageLines(رویداد)
۴. dispatchPending + audit.log (الگوی موجود)         ← بدون تغییر
```

دو قاعدهٔ ثابت: (الف) payload رویداد قبل از ساخت پیام نهایی بسته می‌شود تا رندر تابع خالص رویداد باشد؛ (ب) هیچ نقطهٔ اتصالی رویداد را مستقیم در `family_feed_events` INSERT نمی‌کند — همه از `emitFamilyEvent` می‌روند تا قرارداد dedup یک‌جا اجرا شود.

### ۳.۴ مالکیت و خوانش

- تایم‌لاین دانش‌آموز (`student-timeline/service.ts`) در این فاز دست نمی‌خورد — تاریخ کهن از `notifications` می‌آید و تاریخ نو از هر دو منبع در تب فید دیده می‌شود. پیوند رویداد به نوبت با ستون‌های نرم یک SELECT ساده است؛ no-op بودن حذف ردیف مبدأ با الگوی 0166 (`migrations/0166_game_session_link_refs.sql:4`) هم‌سو است.
- ثبت‌های «تلاش بی‌چت» (`family_visible=0`) در تب ارتباطاتِ کارکنان دیده می‌شوند ولی هرگز به ربات خانواده نمی‌روند — قابلیتی که امروز به‌کل وجود ندارد.

### ۳.۵ استراتژی بدون بک‌فیل — قرارداد «فقط رویدادهای نو»

- هیچ UPDATE یا INSERT انبوهی روی ردیف‌های کهن اجرا نمی‌شود؛ تاریخِ پیش از انتشار فقط از مسیرهای فعلی (تایم‌لاین از `notifications`، آمار مجازی از ستون‌های 0167) خوانده می‌شود. کارت فید با سطر توضیحی «رویدادهای پس از راه‌اندازی فید» شروع می‌شود تا کاربر شگفت‌زدهٔ «تاریخ خالی» نشود.
- ملاک پذیرش، ردیفِ spine است نه ردیف اعلان: ارسالِ موفق پس از انتشار همیشه یک رویداد دارد (چون emit قبل از enqueue است)؛ ارسالِ موفقِ پیش از انتشار رویداد ندارد و همین را صادقانه نشان می‌دهیم، نه بازسازی قمارآمیز از audit_log.
- اگر روزی اتحاد کامل لازم شد، پیوستِ طبیعی همین طرح است: تایم‌لاین می‌تواند رویدادهای spine را با اولویت بالای ردیف‌های کهن merge کند — بدون تغییر اسکیمای spine.

---

## ۴) قالب پیام ربات از روی رویداد

### ۴.۱ اصل: متن ربات تابع خالصِ ردیف رویداد است

```ts
// src/core/family-feed/messages.ts — خالص، بدون I/O
export const FAMILY_EVENT_TITLES_FA: Record<FamilyEventType, string>;
export function familyEventMessageLines(event: FamilyEventRow, opts: { clinicName: string }): string[];
```

- سرِ پیام برچسب فارسی رویداد است («تکلیف «دقت شنیداری» برای فرزند شما ارسال شد»، «نتیجهٔ بازی «نگهبان سیاره»: کامل شد») و بدنه از `payload` ساخته می‌شود — تاریخ‌ها با `jalaliFullLabel(tehranYmdOf(...))` و اعداد با `faDigits` (`src/core/shared`)، ساعت تهران؛ هیچ متن فارسی در دامنه ساخته نمی‌شود، همه در همین دو تابع.
- قالب اعلان جدید `family_feed` به رجیستری قالب‌ها اضافه می‌شود (`src/core/notify/templates.ts` — پروندهٔ switch خط 526 و 700-712 هم‌سنگ) و مسیرهای مهاجرت‌شده payload را `{ lines }` می‌فرستند. مسیرهای هنوز مهاجرت‌نشده قالب‌های قدیمی خود را دارند — مهاجرت قالب به‌ازای هر نقطهٔ اتصال است، نه big-bang.
- **سلسله‌مراتب امنیتی payload:** ردیف spine هرگز توکن پل، لینک بازی و URL فایل را ذخیره نمی‌کند (توکن یک‌بارمصرفِ هش‌شده است و از زمان صدور بازسازی‌شدنی نیست — تعهد مستند `session-send.ts:6-7`)؛ فقط `itemCount` و `expiresAt` می‌نویسد. متن نهاییِ پیام با لینک‌ها فقط در `payload` ردیف `notifications` می‌نشیند — همان رفتار امروز، نه بیشتر.
- برچسب‌های تایم‌لاین: `NOTIFICATION_TITLES_FA` (`pure.ts:32-43`) با کلیدهای `homework_assigned/homework_graded/homework_returned/game_result/...` کامل می‌شود تا ردیف‌های مهاجرت‌شده در تایم‌لاین هم عنوان درست بگیرند (رفع خودکار ضعف جدول §۱).

### ۴.۲ نمونهٔ خروجی (پیام ربات، RTL، بی‌ایموجی)

```
مرکز «راهبی» — پیام خانواده
تکلیف «روخوانی واژه‌ها» برای علی ارسال شد
۳ تمرین — مهلت استفاده: تا ۱۴۰۵/۰۸/۲۱
یادداشت درمانگر: روی خط دوم مکث بیشتر کند
```

دقت: نتیجهٔ بازی فقط «کامل شد/نیمه‌کاره» و امتیاز عددی می‌گوید (همان سنجیدگی `session-send.ts:243-244`) — نه بیش‌وعدهٔ درمانی، نه ذکر متریک خام.

---

## ۵) اندپوینت(های) تازه + تغییرات تب ارتباطات

### ۵.۱ اندپوینت — دقیقاً یکی: `GET /api/students/:id/family-feed`

- پارامترها: `limit` (پیش‌فرض ۵۰، سقف ۲۰۰ — الگوی `paginateTimeline` در `pure.ts:133-138`)، `offset`، `from/to` (ISO)، `types` (اختیاری، کاماگرفته از واژگان بسته)، `include_staff_only` (پیش‌فرض false — فقط کارکنان می‌توانند true بگیرند).
- مالکیت: `assertStudentScope` (همان گارد `routes.ts` اعلان‌ها در `src/application/notify/routes.ts:101`)؛ ثبت در ماژول موجود `src/application/notify/routes.ts` — **ماژول تازه‌ای ساخته نمی‌شود** تا شمار ۵۵ ماژول رجیستری نشکند.
- اسکیمای Zod: `FamilyFeedQuerySchema` به‌صورت افزودنی در `src/core/shared/schemas.ts` (کنار `NotificationListQuerySchema`)؛ پاسخ با نگاشت خالص `toFeedItem(event)` — `id/type/titleFa/subtitle/occurredAt/ref/visibility`.
- **گیت رجیستری (۴۵۲):** شمار از ۴۵۲ به **۴۵۳** می‌رود و لایهٔ application از ۹۴ به ۹۵؛ به‌روزرسانی متن و ثابت‌های `src/__tests__/route-registry.test.ts:17-27` و بازتولید `docs/route-registry.json` با `scripts/check-route-registry.mjs`. هیچ اندپوینت دومی (نوشتن دستی رویداد، پاک‌سازی، آمار) در این فاز مجاز نیست — آمار رویدادی خروجی جانبی همین اندپوینت در فاز ۲ می‌شود.
- چرا اندپوینت جدا و نه گسترش `/timeline`: تایم‌لاین امروز چندمنبعیِ دوخته است و قراردادش را نباید سنگین‌تر کرد؛ فید به cursor پایدار و فیلتر نوع نیاز دارد که مستقیم از spine می‌آید — و «۵ آخرین رویداد خانواده» در کارت داشبوردِ ولیّ آینده هم همین یک اندپوینت را می‌خواند.

### ۵.۲ تب ارتباطات — کارت «فید خانواده»

- در `renderCommsTab` (`public/assets/js/views/student-profile.js:975-1008`) پس از کارت‌های دعوت، کارت تازهٔ «فید خانواده» می‌آید: فهرست رویدادهای هم‌دانش‌آموز با برچسب فارسی نوع، تاریخ جلالی، و نشان «به بات رسید / نرسید» از `family_visible` و وجود ردیف اعلان؛ دکمه‌های ردیف هم‌ارز 44px.
- کارت «گزارش‌های ارسالی» موجود (خط 991-997) که امروز فقط به «همه ثبت‌های تاریخچه» ارجاع می‌دهد، به کارت فید وصله می‌شود — پیوند عمیق موجود `notification → ?tab=comms` (خط 805) دست‌نخورده می‌ماند و فید deep-link یکسان می‌گیرد.
- قراردادهای ظاهری (گیت no-slop/a11y): بدون گرادیان و درخشش، شعاع با توکن‌های radius موجود، ترنزیشن فقط رنگ/خط‌مرزی، کنتراست AA، RTL با همان گرید کارت‌های فعلی، بدون ایموجی — آیکن از مجموعهٔ موجود (`bot`).
- گیت پین فرانت: رندر فید به DOM کامل SPA نیاز دارد؛ منطق نگاشت (برچسب/مرتب‌سازی/برش) به‌صورت خالص export و در برگهٔ تازهٔ `front-family-feed-logic.test.ts` آزموده می‌شود تا پین سورس تازه‌ای به سقف ۱۱۹۲ (`src/__tests__/front-gate-hygiene.test.ts:32-38`) اضافه نشود.

---

## ۶) آزمون‌ها

| پرونده | سبک | پوشش |
|---|---|---|
| `src/__tests__/family-feed-emitter.test.ts` | واحدِ خالص — الگوی توابع export‌شدهٔ `student-timeline/pure.ts` | `buildFamilyEvent`: کلید dedup هر نوع (جدول §۳.۲)، پیشوند `ff:` و گارد واژگان بسته، `payload` بدون کلیدهای ممنوعه (`token/url/link`)، پیش‌فرض `family_visible` |
| `src/__tests__/family-feed-messages.test.ts` | واحدِ خالص | `familyEventMessageLines`: برچسب فارسی، جلالی/تهران/رقم فارسی، حالت «نیمه‌کاره» نتیجهٔ بازی، نبود ایموجی |
| `src/application/__tests__/e2e-family-feed.test.ts` | سرتاسری با هارنس — الگوی `e2e-virtual-ed.test.ts` (کاشت `bot_links` با `A.sql:91-96`) و خوانش مستقیم جدول‌ها — الگوی `notificationsOf` در `e2e-games-session-send.test.ts:95-99` | (الف) ارسال بستهٔ تکلیف → یک ردیف spine + یک ردیف `family_feed` در notifications؛ ارسال دوبارهٔ همان دقیقه → duplicate؛ (ب) گزارش نتیجهٔ arcade و بازپخش همان گزارش → دقیقاً یک رویداد؛ (ج) نتیجهٔ بازی با صفر چت → رویداد با `family_visible=0` و بدون ردیف اعلان؛ (د) غیبت نوبت لغوشده → بدون رویداد؛ (هـ) اندپوینت: صفحه‌بندی/فیلتر نوع، `include_staff_only` بدون نقش → ۴۰۳، همکار بیرون scope → ۴۰۳ (الگوی آزمون مالکیت `e2e-virtual-ed.test.ts:124-133`) |
| `src/__tests__/route-registry.test.ts` | گیت | ثابت ۴۵۲ → ۴۵۳ و لایهٔ application ۹۴ → ۹۵ (فقط این دو عدد) |
| `docs/MIGRATIONS.md` + `docs/migrations-manifest.json` | گیت CI | ردیف ۱۶۸ و SHA-256 — بدون آن‌ها دیپلوی قرمز است |

گیت‌هایی که صراحتاً نباید بشکنند: پین فرانت ۱۱۹۲ (فقط کاهش مجاز)، parity مایگریشن fresh-install، آزمون‌های موجود `e2e-games-session-send` (کلید `ff:game:` اعلان تغییر نمی‌کند) و `e2e-virtual-ed`.

---

## ۷) ریسک‌ها

| ریسک | شدت | مهار |
|---|---|---|
| **قفل‌شدن مسیرهای ارسال** — emit خراب، ارسال را هم می‌شکند | بالا | emit همیشه تلاش-خوب: `try/catch` + `log.warn` و ادامهٔ ارسال (الگوی هوک نتیجهٔ بازی `games/service.ts:2441-2445`)؛ emit قبل از enqueue درج می‌شود و write-once است — هیچ UPDATEای در مسیر داغ نیست و تأخیر افزوده یک INSERT کوچک است، نه تراکنش دور کل ارسال |
| دو منبع حقیقت در دورهٔ گذار — فید «تاریخ پس از انتشار» و تایم‌لاین «همه تاریخ» | متوسط | صادقانه برچسب می‌خورد: کارت فید با خط «رویدادهای پس از انتشار نسخهٔ جاری» شروع می‌شود؛ یکسان‌سازی کامل تایم‌لاین با spine فاز ۳ است، نه این شماره |
| رویدادِ درج‌شده ولی پیامِ نشده (شکست enqueue پس از emit موفق) | متوسط | حقیقتِ تحویل همچنان ردیف `notifications` است؛ فید فقط رخداد را می‌گوید و کارت فید نشانِ تحویل را از join نرم با notifications می‌گیرد — ادعای «رسید» فقط با ردیف اعلان صادر می‌شود |
| انحراف قرارداد dedup (دو نوع هم‌کلید) | متوسط | واژگان بسته + تست نگهبان پیشوندها؛ سطل دقیقه فقط برای سه نوعِ «تکرار عمداً مجاز» و در ثابت‌های همان تایپ‌فایل |
| رشد بی‌کران جدول | کم | ردیف مینیمال و دو ایندکس؛ سیاست نگهداشت/آرشیو فاز ۳ (همین امروز `notifications` بی‌کران رشد می‌کند — spine بدترش نمی‌کند) |
| نشت داده در payload | بالا اما مهرشده | payload بدون توکن/لینک/دادهٔ تماس — آزمون ممنوعه‌کلیدها در §۶؛ هویت دانش‌آموز فقط با `student_id`، نام‌ها هنگام رندر از جدول خوانده می‌شوند (الگوی `childNameOf` در `session-send.ts:99-105`) |
| گیت‌های شمارشی (رجیستری ۴۵۲، پین ۱۱۹۲، سند مایگریشن) | کم | فقط یک اندپوینت، فقط رندر خالص در فرانت، ردیف ۱۶۸ و SHA — هر سه با شمارهٔ دقیق در §۵ و §۶ فهرست شده‌اند |

---

## ۸) برآورد تلاش

| کار | برآورد |
|---|---|
| مهاجرت 0168 + ردیف سند + مانیفست + parity | ۰٫۵ روز |
| `emitter.ts` و `messages.ts` خالص + دو برگهٔ آزمون خالص | ۱ روز |
| هشت نقطهٔ اتصال (§۳.۲) با مهاجرت قالبِ `family_feed` به‌ازای هر نقطه | ۱٫۵ روز |
| اندپوینت + اسکیما + بازتولید رجیستری و ثابت آزمون | ۰٫۵ روز |
| کارت فید در تب ارتباطات + برگهٔ `front-family-feed-logic` | ۱ روز |
| آزمون سرتاسری، ردِ گیت‌ها، بازبینی diff | ۱ روز |
| **جمع** | **۵٫۵ روز کاری** — نیمی از راه آن، آزمون و گیت است؛ هیچ مسیر کهنه‌ای بازنویسی نمی‌شود |

---

## ۹) خودارزیابی — ۸۷ از ۱۰۰

| معیار | وزن | امتیاز | دلیل کوتاه |
|---|---|---|---|
| پوششِ همهٔ مسیرهای ارسال خانواده | ۳۰ | ۲۸ | هر هشت مسیر با file:line واقعی؛ `teacher_report` و اعلان کارمند/کلاس آگاهانه بیرون فیدند (اسپِک خانواده‌محور) |
| استحکام و ریسک | ۲۵ | ۲۲ | dedup یونیک سطح DB و تلاش-خوب؛ ریسک دو منبع حقیقتِ دورهٔ گذار صادقانه مانده (فاز ۳) |
| no-slop و a11y | ۱۵ | ۱۴ | کارت از توکن‌های موجود، بی‌ایموجی، لمس ۴۴px، AA؛ رندرِ رفتاری به SPA کامل نیاز دارد و آزمون خالص جایگزین پین شد |
| تست‌پذیری | ۲۰ | ۱۸ | سازندهٔ رویداد و رندر پیام خالص و export؛ سه برگهٔ آزمون با الگوهای موجود هارنس؛ نقطهٔ اتصال ۷ (چرخهٔ نوبت) پرشاخه‌ترین است و فقط با یک رویداد به‌ازای دانش‌آموزِ اعلان‌گرفته ساده شد |
| تلاش/حجم تغییر | ۱۰ | ۵ | ۵٫۵ روز، یک جدول، یک اندپوینت، دو پروندهٔ تازه؛ ولی هشت نقطهٔ اتصال یعنی هشت بازبینی مستقل |

**جمع: ۸۷/۱۰۰** — قوی‌ترین وجه این طرح، یونیک بودنِ «یک رخداد = یک ردیف» در سطح DB و ثبتِ رخدادهایی است که امروز بی‌پیام گم می‌شوند؛ ضعیف‌ترین وجه، دوبدنه‌شدن موقت تاریخ است که فقط با فاز ۳ (اتحاد تایم‌لاین با spine) بسته می‌شود.
