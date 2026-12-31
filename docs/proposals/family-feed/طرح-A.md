# طرح A — فید خانواده، «مینیمال معتبر» (قرارداد سمت‌خواندن)

> گام ۲ از برنامهٔ ۷گانه. شعار: **فید خانواده جدول تازه نمی‌خواهد؛ دفترِ موجود کافی است.**
> جدول `notifications` از مهاجرت 0002 همین امروز «دفترِ کل» پیام‌های خانواده است (قالب، گیرنده، `student_id`، `sent_at`، کلید dedup یکتا). این طرح آن دفتر را با یک ماژول خالصِ مشتق‌کننده به یک جریان زمان‌مرتب و معتبرِ «با فرزند من چه گذشت» تبدیل می‌کند: **صفر مهاجرت، صفر اندپوینت تازه، صفر جدول تازه** — فقط سه قالب پیام تازه، یک فرمان بات و یک کارت در تب ارتباطات.
>
> همهٔ ارجاع‌های file:line در تاریخ نگارش از مخزن واقعی (v1.30.21، شاخهٔ main) خوانده و تأیید شده‌اند؛ این سند تنها خروجی این مأموریت است و هیچ کد/آزمون/پیکربندی تغییر نکرده است.

---

## ۱) خلاصه تصمیم

- **ادعا:** «فید خانواده» یک *قرارداد سمت‌خواندن* است، نه یک موجودیت ذخیره‌سازی. هر رویدادی که امروز برای خانواده پیام می‌رود، از قبل یک ردیف `notifications` با `student_id` می‌سازد (migrations/0002_notifications.sql:2-21؛ کلید dedup با ایندکس یکتای جزئی). رویدادهایی که پیام نمی‌روند نیز در ردیف‌های کسب‌وکار خودشان ثبت‌اند (حضور در `appointments`، ارسال تکلیف در `exercise_batches.sent_at`، گزارش قطعی در `report_snapshots`). پس جریان یکپارچهٔ خانواده از **اجتماع همین ردیف‌ها** مشتق می‌شود — ذخیرهٔ دوباره یعنی منبع دومِ حقیقت و دو نسخه‌شدن dedup.
- **آنچه اضافه می‌شود:** ماژول خالص `src/application/family-feed/` (pure.ts + service.ts)، سه قالب تازه (`session_held`، `report_published`، `feed_weekly_digest`)، فرمان بات «چه گذشت؟» برای ولیّ، و کارت «فید خانواده» در تب ارتباطاتِ پرونده.
- **آنچه دست‌نخورده می‌ماند:** رجیستری مسیرها (۴۵۲ اندپوینت — بند unchanged)، مهاجرت‌ها و manifest، الگوی guardianChatsOf، چرخهٔ cron ها، صف outbox و همهٔ مسیرهای اعلان فعلی.
- **تداوم خط قرمزها:** فارسی/Jalali/تهران در همهٔ خروجی‌ها، فقط-افزودنی، الگوی مشاهده‌گر (observer) موجود برای سیم اعلان، توابع خالص صادرموجود برای گیت pin.

## ۲) مفهوم فید خانواده

### ۲.۱ پرسش خانواده، پاسخ فید

ولیّ امروز پیام‌ها را «تک‌به‌تک» می‌گیرد؛ چیزی که نیست یک **جریان معتبر و ترتیب‌دار** است: «از آخرین جلسه تا امروز، با فرزند من چه گذشت؟» فید همان پاسخ است در دو کانال:

1. **کانال ولیّ (بات بله):** فرمان «چه گذشت؟» — ۱۲ رویداد اخیر هر فرزند، متن ساده، بدون صفحهٔ تازه و بدون وب‌ویو. + خلاصهٔ هفتگی خودکار صبح شنبه.
2. **کانال کارمند (پروفایل دانش‌آموز):** کارت «فید خانواده» در تب ارتباطات — آینهٔ همان جریان با نشانِ «پیام شد / ثبت‌شده بدون پیام».

### ۲.۲ رویدادهای فید (۱۳ گونه، همه از منابع موجود)

| گونه (snake_case، هم‌عرض TIMELINE_KINDS) | منبع داده | امروز پیام می‌رود؟ | عنوان فارسی در فید |
|---|---|---|---|
| `session_held` | appointments + appointment_students (attendance present/late) | **خیر — قالب تازه ۱** | «جلسهٔ درمان برگزار شد» |
| `session_absent` | همان + ردیف اعلان `attendance_absent` | بله (senders.ts:317-375) | «جلسه — عدم حضور» |
| `session_cancelled` | appointments.status | بله (appointment_cancelled) | «جلسه لغو شد» |
| `appointment_created` / `appointment_changed` | ردیف‌های اعلان | بله (لایف‌سایکل senders.ts:200-295) | «نوبت جدید ثبت شد» / «نوبت جابه‌جا شد» |
| `homework_sent` | exercise_batches (sent_at، پیوند نرم appointment_id از 0167) | بله (homework_assigned، dedup `hwb:<batchId>:<minute>`) | «تکلیف/درسنامه ارسال شد» |
| `homework_returned` | آودیت exercise.submitted / exercise.corrected (الگوی timeline/service.ts:427-460) | بخشی (homework_graded؛ رسیدِ `bot_submission_received` فقط reply است — بند ۳.۴) | «تمرین بازگشت / تصحیح شد» |
| `game_sent` | ردیف اعلان (session-send.ts:213) | بله | «بازی تمرینی ارسال شد» |
| `game_result` | ردیف اعلان (dedup `ff:game:<resultId>`) | بله | «نتیجهٔ بازی ثبت شد» |
| `message_free` | ردیف اعلان `family_report` (senders.ts:62-110) | بله | «پیام مرکز» |
| `appointment_reminder` | ردیف اعلان | بله | «یادآوری جلسه» |
| `report_published` | report_snapshots (report-export/service.ts:86) | **خیر — قالب تازه ۲** | «گزارش دوره صادر شد» |
| `feed_digest` | مشتق از خود فید (هفتگی) | **خیر — قالب تازه ۳** | «خلاصهٔ هفتهٔ فرزند شما» |
| `announcement` | ردیف اعلان | بله | «اطلاعیهٔ مرکز» |

- **اجباریِ حریم:** مجوزِ فید، کُردِ سفیدِ قالب‌هاست (`FAMILY_FEED_TEMPLATES`). قالب‌های کارمندی (`teacher_report`، `staff_*`، `digest_staff`…) و کل `case_events` (محتوای بالینی) هرگز وارد فید نمی‌شوند — ردیف‌های `digest_family` هم چون `student_id` ندارند طبیعتاً بیرون می‌مانند.
- **ترتیب:** نزولیِ `at` با تساوی‌شکن kind سپس refId — دقیقاً الگوی `mergeTimelineEvents` در student-timeline/pure.ts:97-114.
- **دقت زمان:** برچسب‌ها با `jalaliFullLabel(tehranYmdOf(iso))` و `tehranTimeLabel` ساخته می‌شوند؛ هیچ برشی از رشتهٔ ISO انجام نمی‌شود.
- **دو نشانِ صداقت:** هر آیتم `sent: boolean` دارد — «پیام شد» یعنی ردیف اعلان متناظر وجود دارد (تطبیق با `appointment_id` یا پیشوند dedup_key)، «ثبت‌شده بدون پیام» یعنی فقط ردیف کسب‌وکار هست. فید هرگز به گذشته پیام retrospect نمی‌فرستد (بند ۷).

### ۲.۳ چرا این سه رویدادِ مفقود؟

جریان امروز سه جای «سکوت» دارد که اعتبار فید را می‌شکند: جلسه‌ای که بچه حاضر بوده هیچ خبری نمی‌دهد (فقط غیبت پیام دارد)؛ گزارش قطعی که خانواده منتظرش است هیچ خبری نمی‌دهد؛ و هیچ چرخهٔ جمع‌بندیِ «چه گذشت» وجود ندارد (خلاصهٔ روزانهٔ فعلی فقط *برنامهٔ فردا* است، نه وقایع). سه قالب تازه دقیقاً همین سه سکوت را پر می‌کنند.

## ۳) مدل داده / ماژول — بدون جدول تازه

### ۳.۱ استدلال «صفر جدول»

- هر پیام خانواده = یک ردیف `notifications` با `student_id`/`appointment_id`/`staff_id`/`payload JSON`/`sent_at`/`dedup_key` یکتا (0002_notifications.sql). جدول فیدِ تازه فقط همین ستون‌ها را با یک اسم دیگر کپی می‌کرد.
- رویدادهای بدون پیام، منبع طبیعی خودشان را دارند: `appointments.attendance`، `exercise_batches.sent_at`، `report_snapshots.created_at`، `audit_log` (الگوی timeline). مشتق‌کردن از این‌ها همان کاری است که تایم‌لاین کارمندی امروز می‌کند (student-timeline/service.ts) — فید همان خوانش با فیلتر مخاطبِ خانواده است.
- نتیجهٔ گیت‌ها: docs/MIGRATIONS.md و docs/migrations-manifest.json دست‌نخورده می‌مانند (مهاجرتی نیست که ثبت شود)؛ رجیستری مسیرها روی ۴۵۲ می‌ماند.

### ۳.۲ ماژول خالص — `src/application/family-feed/pure.ts` (بدون I/O، صادرموجود برای گیت pin)

```ts
export const FAMILY_FEED_TEMPLATES = [ /* کُردِ سفید قالب‌های مجاز فید */ ] as const;
export type FamilyFeedKind = 'session_held' | 'session_absent' | /* … */ 'feed_digest';
export interface FamilyFeedItem {
  at: string;            // ISO UTC
  kind: FamilyFeedKind;
  titleFa: string;
  detailFa: string | null;
  refType: string; refId: string;
  sent: boolean;         // پیام به چت خانواده رفته یا ثبتِ بی‌پیام
  appointmentId: string | null;
}
export interface FamilyFeedInput {
  notifications: Array<{ id: string; template: string; sent_at: string;
    appointment_id: string | null; dedup_key: string | null }>;
  batches: Array<{ id: string; title: string; sent_at: string | null; appointment_id: string | null }>;
  appointments: Array<{ id: string; start_at: string; status: string; attendance: string; staff_name: string | null }>;
  submissionAudits: Array<{ at: string; action: string; exerciseTitle: string; refId: string }>;
  snapshots: Array<{ id: string; report_no: string; created_at: string }>;
}
export function deriveFamilyFeed(input: FamilyFeedInput, opts?: { nowIso?: string; limit?: number }): FamilyFeedItem[];
export function feedBotLineOf(item: FamilyFeedItem): string;          // «شنبه ۱۲ مهر — جلسهٔ درمان برگزار شد (حضوری)»
export function feedWeeklyWindowOf(nowIso: string): { start: string; end: string }; // هفتهٔ تهران، شنبه‌محور
```

- تطبیق «پیام شد» داخل تابع خالص و بر پایهٔ رشته است: اعلانِ جلسه با `appointment_id` برابر؛ تکلیف با پیشوند `hwb:<batchId>:` روی dedup_key؛ گزارش با `report-pub:<snapshotId>:` — هیچ منطق پنهانِ SQL در مشتق نیست.
- گونه‌های جلسه از `appointmentEventState` (student-timeline/pure.ts:63-84) الگو می‌گیرند تا عنوان کارمندی و خانوادگی هرگز واگرا نشوند.

### ۳.۳ سرویس مشتق — `src/application/family-feed/service.ts`

`familyFeedOf(db, studentId, limit = 60)` — پنج کوئری ایندکس‌دار (همه با ستون‌های موجود: `idx_notifications_student`، PK بسته‌ها، `appointment_students.student_id`، `audit_log.resource_id`، `report_snapshots.student_id`)، چانک‌شده با `inParamChunks` (الگوی timeline/service.ts:95-107)، سپس `deriveFamilyFeed`. مصرف‌کنندگان:

1. فرمان بات «چه گذشت؟» (بند ۴).
2. چرخهٔ خلاصهٔ هفتگی در digest.ts (بند ۴.۴).
3. تب ارتباطات فرانت از مسیر تایم‌لاینِ موجود تغذیه می‌شود (بند ۵) — سرورِ فید در مسیر HTTP جدید قرار نمی‌گیرد.

### ۳.۴ مصالحات پذیرفته‌شده (و چرا می‌ارزد)

1. **عمق فید ولیّ = ۱۲ رویداد**؛ صفحه‌بندی عمیق نمی‌دهیم — تاریخچهٔ معتبر در خود گفتگوی بله ماندگار است و خلاصهٔ هفتگی چرخه را می‌بندد. اگر بعداً لازم شد، یک اندپوینتِ واحد (تنها مجوزِ طرح) قابل افزودن است بدون تغییر مدل.
2. **آینهٔ کارمندی رویداد-سطح است نه چت-سطح** — جزئیات «به کدام چت‌ها رسید» در صفحهٔ outbox اعلان‌ها باقی می‌ماند؛ تکرارش در پرونده فقر اطلاعات نیست، شلوغی است.
3. **رسیدِ ارسال تمرین (`bot_submission_received`، exercise-submission-bot.ts:217) ردیف دفتر نمی‌شود** — جهتِ خانواده→مرکز است و برای کارمند از آودیت `exercise.submitted` در فید می‌نشیند؛ چون پیامِ صرفِ رسید برای خانواده «رویداد زندگی فرزند» نیست.
4. **دادهٔ کهنِ پیش از استقرار، `sent:false` رندر می‌شود** — جلسات گذشته از appointments می‌آیند و برچسب «ثبت‌شده بدون پیام» می‌گیرند؛ صداقتِ فید مقدم بر ظاهرِ کامل است.
5. **هزینهٔ خوانش:** پنج کوئری ایندکس‌دار فقط در فرمان بات و کرون هفتگی؛ فرانت از همان پاسخ تایم‌لاینی که امروز fetchProfileAuxData می‌گیرد (student-profile.js:1013-1024) استفاده می‌کند — صفر بارِ شبکهٔ تازه.

## ۴) پیام‌های ربات (قالب دقیق فارسی)

### ۴.۱ قالب تازهٔ `session_held` — در `renderTemplate` (templates.ts) و `NOTIFICATION_TEMPLATES` (constants.ts)

```
جلسهٔ فرزند شما برگزار شد

{studentName} در جلسهٔ {jalaliFullLabel(dateYmd)} ساعت {faDigits(timeLabel)} حضور داشت{ « — با کمی تأخیر» برای late}.
{حالت برگزاری: «این جلسه حضوری برگزار شد.» | «این جلسه به‌صورت مجازی برگزار شد و درسنامه و تکلیفش با همین ربات ارسال می‌شود.»}

— {clinicName}
```

- متغیرها از `TemplateVars` موجود (studentName/dateYmd/timeLabel/clinicName) + `extra` برای خط حالت برگزاری؛ payload شامل `delivery_mode` نوبت (0167).
- تریگر: گسترش `notifyAttendanceMarked` (senders.ts:317-375) — امروز زودتر از `status !== 'absent'` برمی‌گردد؛ بعد از گسترش برای `present` و `late` هم با همان حلقهٔ targets می‌فرستد. **کلید dedup:** `att-held:<appointmentId>:<studentId>:<chatId>` — همان الگوی `att-absent:…`.
- قالب‌های اعلان داخلی (internal channel) هم پشتیبانی می‌شوند تا در محیط بی‌توکن، جریان تست‌پذیر بماند.

### ۴.۲ قالب تازهٔ `report_published`

```
گزارش دوره صادر شد

گزارش دورهٔ مداخلهٔ {studentName} با شمارهٔ {reportNo} در تاریخ {jalaliFullLabel(dateYmd)} ثبت و امضا شد.
دریافت نسخهٔ چاپی و گفت‌وگو دربارهٔ نتیجه: با دفتر مرکز هماهنگ کنید.

— {clinicName}
```

- تریگر: پس از `INSERT INTO report_snapshots` (report-export/service.ts:86-99) — سرویس گزارش تنها به `db/audit/now` وابسته است؛ یک هوکِ مشاهده‌گرِ اختیاری `onSnapshotCreated?: (input: { studentId: string; reportNo: string; at: string }) => Promise<void>` به `ReportSnapshotDeps` اضافه می‌شود و در composition با `enqueueToMany` سیم می‌خورد — همان الگوی `setSendObserver`/`setNotifyObserver` بانک تمرین و بازی‌ها (exercise-bank/service.ts، games/session-send.ts:250-262). بی‌سیم = بی‌پیام، بدون شکست صدور گزارش.
- **کلید dedup:** `report-pub:<snapshotId>:<chatId>`. هیچ محتوای بالینی (FSIQ، نیم‌رخ، جمع‌بندی) به پیام نمی‌رود — فقط اطلاعِ وجود سند و شمارهٔ آن.

### ۴.۳ فرمان بات «چه گذشت؟»

- کیبورد ولیّ (bot-commands.ts:60-67): ردیف `['چک‌لیست‌های من', 'حضور فرزند']` سه‌تایی می‌شود: `['چک‌لیست‌های من', 'حضور فرزند', 'چه گذشت؟']` + متن `bot_help_parent` یک خط راهنما می‌گیرد.
- `handleFeedCommand(chatId)` — رزولوشن فرزند با همان دوقلوِ `selectStudentIdsByChat` + `notification_prefs` که `handleAttendanceSummary` دارد (bot-commands.ts:837-863)؛ برای هر فرزند `familyFeedOf` با limit 12؛ خروجی:

```
۱۲ رویداد اخیر دربارهٔ {studentName} — از {jalaliFullLabel(fromYmd)}

• {feedBotLineOf(item)} برای هر آیتم
• سه‌شنبه ۱۵ مهر — تکلیف «تمرین تقویت حافظهٔ دیداری» ارسال شد
• پنج‌شنبه ۱۷ مهر — نتیجهٔ بازی «جفت‌یابی» ثبت شد — کامل، امتیاز ۴۲

این فید از پیام‌های همین گفتگو و ثبت‌های مرکز ساخته می‌شود؛ برای جزئیات هر مورد با درمانگر تماس بگیرید.
```

- فقط-خواندن: هیچ enqueue و dedup در این مسیر نیست؛ چند-فرزندی = یک بخش به‌ازای هر فرزند (الگوی `handleAttendanceSummary`).

### ۴.۴ قالب تازهٔ `feed_weekly_digest`

- در `sendDailyDigest` (digest.ts:72) با شرط روز: کرون 04:00 تهران روی 00:30 UTC می‌نشیند (BATCH/DIGEST اسلات‌های constants.ts) و در این ساعت، روزِ UTC با روزِ تهران برابر است؛ پس `new Date(nowIso).getUTCDay() === 6` = شنبهٔ تهران — بدون برش UTC از تاریخ‌ها (روزِ نمایشی همچنان از tehranYmdOf می‌آید).
- پنجرهٔ هفتهٔ گذشته با `tehranRange` (الگوی digest.ts:95) و فهرست گیرندگان با همان حلقهٔ `parentChatRows` (digest.ts:130-176). متن = تجمیع `feedBotLineOf` آیتم‌های هفته + خط پایانی «چه گذشت؟». سکوتِ هفتهٔ بی‌رویداد با `skippedEmpty` (الگوی موجود) — پیام خالی هرگز نمی‌رود.
- **کلید dedup:** `feed-digest:<weekStartYmd>:<studentId>:<chatId>`.

### ۴.۵ عنوان‌های تایم‌لاین کارمندی

سه ورودی تازه در `NOTIFICATION_TITLES_FA` (student-timeline/pure.ts:32-43): `session_held: 'اعلان برگزاری جلسه به خانواده ارسال شد'`، `report_published: 'اعلان صدور گزارش دوره به خانواده ارسال شد'`، `feed_weekly_digest: 'خلاصهٔ هفتگی فید خانواده ارسال شد'` — با این، ردیف‌های اعلانِ تازه در تایم‌لاینِ کارمند و کارت فید بدون کد اضافه ظاهر می‌شوند (timeline/service.ts:372-381).

## ۵) تغییرات تب ارتباطات / تایم‌لاین

### ۵.۱ کارت «فید خانواده» در `renderCommsTab` (student-profile.js:975-1008)

- کارت placeholder فعلی «گزارش‌های ارسالی» (خط 991-997) که فقط به تب تاریخچه ارجاع می‌دهد، به کارت واقعی فید تبدیل می‌شود: فهرستِ ۱۲ رویداد آخرِ خانواده-محور.
- **داده از اندپوینت موجود:** همان `GET /api/students/:id/timeline` که `fetchProfileAuxData` امروز می‌گیرد، با پارامتر `kinds=notification,exercise,report_export` (فیلتر kinds از قبل پشتیبانی می‌شود — student-profile.js:1019 همین الگو را با kinds=session_note می‌زند). رندرِ خانواده-محور سمت کلاینت با نگاشت عنوان‌ها از NOTIFICATION_TITLES_FA-هم‌ارز فرانت انجام می‌شود؛ رویدادهای کارمندی‌ غیرِ اجازه‌دار از نمایش فیلتر می‌شوند (کُردِ سفیدِ همان `FAMILY_FEED_TEMPLATES`، نسخهٔ فرانت).
- هر ردیف: تاریخ Jalali + عنوان + بج وضعیت «پیام شد» / «ثبت‌شده بدون پیام» (badge--neutral موجود) — بجِ دوم فقط برای کارمند است و در پیام بات هرگز ظاهر نمی‌شود.
- no-slop/a11y: هیچ CSS تازه‌ای لازم نیست — از `.card/.card__head/.card__body/.cell-sub/.badge` موجود استفاده می‌شود؛ فهرست `role="list"` با `aria-label` فارسی «فید خانواده»؛ تاریخ‌ها با `formatJalaliDateTime` موجود؛ ترنزیشن و هدف لمسی موضوعیت پیدا نمی‌کند چون کنترل تعاملی تازه‌ای اضافه نمی‌شود (خوانشِ صرف). اموجی در هیچ برچسبی استفاده نمی‌شود.

### ۵.۲ تایم‌لاین تاریخی (تب «تاریخچه»)

- بدون تغییر ساختاری؛ سه قالب تازه به‌صورت خودکار از مسیر kind=notification ظاهر می‌شوند (بند ۴.۵). چیپ موجودِ «پیام‌ها» در `TIMELINE_FILTERS` (student-profile.js:9) که kinds=notification می‌خواهد، حالا سه رویدادِ بیشتر نشان می‌دهد — رفتارِ فیلتر نیازی به تغییر ندارد.

### ۵.۳ آنچه عمداً تغییر نمی‌کند

صف outbox، فرمان‌های موجود بات، مودال ارسال تمرین/بازی، لایف‌سایکل نوبت‌ها، و منطق dedupهای فعلی (`ff:game:`، `hwb:`، `att-absent:`) — همه حفظ می‌شوند تا بازگشت‌پذیری و مقایسهٔ رفتاری پیش/پس ممکن باشد.

## ۶) آزمون‌ها (فایل‌ها و سناریوها)

### ۶.۱ `src/application/__tests__/family-feed-pure.test.ts` (~۱۴ آزمون)

- ترتیب نزولی + تساوی‌شکن (kind، refId) روی ورودی‌های آشفته.
- `sent` flag: اعلان با `appointment_id` برابر جلسه → true؛ بسته با dedup `hwb:<batchId>:` → true؛ جلسهٔ بدون اعلان → false.
- کُردِ سفید: `teacher_report` و `staff_attendance_nudge` فیلتر می‌شوند؛ `family_report` می‌ماند.
- عنوان‌ها فارسی و jalali: `feedBotLineOf` برای present/late/virtual/absent/cancelled.
- `feedWeeklyWindowOf` مرز شنبهٔ تهران؛ ورودی خالی → خروجی خالی؛ limit.
- determinism با `nowIso` ثابت.

### ۶.۲ `src/application/__tests__/e2e-family-feed.test.ts` (~۱۰ آزمون، هارنس موجود `test/harness`)

- پیوند خانواده (notification_prefs) → ثبت حضور present روی نوبت → ردیف `notifications` با template `session_held`، dedup `att-held:…` و dispatch؛ ثبت دوباره → duplicate=0.
- absent همچنان `attendance_absent` می‌فرستد (بدون رگرسیون)؛ late → `session_held` با خط تأخیر.
- صدور گزارش مسیر → `report_published` با dedup `report-pub:…`؛ سرویس بدون هوک سیم‌شده → بدون پیام و بدون خطا (الگوی بی‌سیمِ بازی‌ها).
- فرمان «چه گذشت؟» برای چت متصل → متن فارسی شامل عنوان جلسه و بازی؛ چت ناشناس → پاسخ مهمان؛ چت بدون فرزند → پاسخ محرومیت (`bot_attendance_denied`-الگو).
- شنبهٔ کرون → یک ردیف digest به‌ازای هر چت/فرزند؛ اجرای دوباره در همان هفته → duplicate؛ هفتهٔ بی‌رویداد → skippedEmpty.
- گیت نقش: درمانگر فقط فید دانش‌آموز خودش (assertStudentScope در مسیر فرمان از طریق رزولوشن چت غیرمستقیم است — آزمون ردِ عبور).

### ۶.۳ `src/__tests__/front-family-feed.test.ts` (~۹ آزمون، سبک قراردادِ خواندنِ متنِ منبع مثل front-virtual-ed.test.ts)

- constants.ts شامل سه شناسهٔ تازه؛ templates.ts برای هر سه، متن‌های بخش ۴ را رندر می‌کند (شامل واژه‌های «برگزار شد»، «صادر شد»، «خلاصهٔ هفته»).
- NOTIFICATION_TITLES_FA سه ورودی تازه دارد.
- student-profile.js: کارت فید با kinds=notification,exercise,report_export و aria-label فارسی؛ بدون گرادیان/backdrop-filter تازه؛ بدون اموجی.
- bot-commands.ts: کیبورد ولیّ «چه گذشت؟» دارد؛ `bot_help_parent` راهنمای تازه.
- docs/route-registry.json همچنان ۴۵۲ اندپوینت (هیچ مسیر تازه‌ای ثبت نشده)؛ migrations/ بدون فایل تازه و manifest دست‌نخورده؛ سند همین طرح (طرح-A.md) بدون اموجی است.

## ۷) ریسک‌ها

| ریسک | شدت | پالایش |
|---|---|---|
| رشد حجم `notifications` (یک ردیف به‌ازای هر جلسهٔ حاضر × هر چت) | کم | ~۲ ردیف/جلسه فعال؛ ایندکس‌های موجود کفاف می‌دهند؛ هیچ pruning فعالی وجود ندارد که بر آن اثر بگذاریم |
| پیامِ ناخواسته به خانواده در تغییرِ دوبارهٔ حضور | کم | dedup پایدار روی appointmentId+studentId+chatId — re-mark همان ردیف تکراری را می‌بندد |
| افشای محتوای بالینی از مسیر فید | بالا اگر بی‌احتیاط | کُردِ سفید قالب‌ها + متن‌های سندِ بخش ۴ بدون هر عدد/نمرهٔ بالینی؛ `case_events` از منبع فید حذف |
| ساعتِ تشخیص شنبه | کم | فقط در اسلات کرون 00:30 UTC که روز UTC=روز تهران است؛ آزمون واحد مرز هفته |
| واگرایی عنوان‌های فید و تایم‌لاین | کم | منبع واحد `appointmentEventState` و `NOTIFICATION_TITLES_FA`؛ آزمون قرارداد بین دو فایل |
| دوباره‌کاریِ فیلتر خانواده در فرانت و سرور | کم | ثابت مشترک در pure.ts + آزمون متقاطع front (بند ۶.۳) |
| پین ratchet و بودجهٔ باندل | کم | فرانت فقط re-render از دادهٔ واکشی‌شدهٔ موجود؛ رشد باندل ناچیز؛ توابع خالص صادرموجود |

## ۸) برآورد تلاش

| فایل | نوع | خط تقریبی |
|---|---|---|
| src/application/family-feed/pure.ts | تازه | ~140 |
| src/application/family-feed/service.ts | تازه | ~90 |
| src/core/shared/constants.ts | +۳ شناسه | +4 |
| src/core/notify/templates.ts | سه case رندر | +60 |
| src/application/notify/senders.ts | گسترش notifyAttendanceMarked | +35 |
| src/application/report-export/service.ts + composition | هوک مشاهده‌گر | +35 |
| src/application/notify/digest.ts | چرخهٔ هفتگی | +55 |
| src/application/notify/bot-commands.ts | فرمان + کیبورد + راهنما | +55 |
| public/assets/js/views/student-profile.js | کارت فید | +55 |
| سه فایل آزمون (بند ۶) | تازه | ~340 |
| **جمع** | ~۱۲ فایل، ۳ فایل آزمون | **~۸۷۰ خط** |

صفر مهاجرت، صفر اندپوینت تازه، صفر تغییر رجیستری مسیرها و manifest. کرون تازه‌ای معرفی نمی‌شود (اسلات 04:00 موجود استفاده می‌شود).

## ۹) خودارزیابی

**امتیاز: ۹۲ از ۱۰۰.**

| معیار | وزن | امتیاز | توضیح |
|---|---|---|---|
| پوشش خواستهٔ کارفرما (جریان معتبر به ولیّ + آینهٔ کارمندی) | 20 | 18 | جریان کامل و معتبر؛ عمق ۱۲تایی بات و نبود پیوست رسانه‌ای در فید، دو محدودیتِ آگاهانه مانده‌اند |
| مینیمالیسم و ریسک مهاجرت | 20 | 20 | صفر جدول/مهاجرت/اندپوینت؛ فقط-افزودنی در همهٔ فایل‌های لمس‌شده |
| no-slop و دسترس‌پذیری | 15 | 14 | بدون CSS تازه و بدون اموجی؛ برچسب aria و RTL از مؤلفه‌های موجود |
| تست‌پذیری | 20 | 19 | ماژول خالص + هارنس E2E موجود + قرارداد متنِ منبع؛ هزینهٔ stub کم |
| تلاش/هزینه | 15 | 12 | ~۸۷۰ خط در ۱۲ فایل — از هر طرحِ جدول‌محور کمتر، اما از «فقط کارت فرانت» بیشتر |
| هم‌راستایی با معماری موجود (observer، dedup، رجیستری قالب) | 10 | 9 | همهٔ الگوها امانت‌داری شده‌اند؛ تنها نقطهٔ نو، هوکِ سرویس گزارش است |

**دلیل برتری در یک جمله:** تنها طرحی است که با صفر ریسکِ داده (بدون مهاجرت و بدون اندپوینت) هر سه کانالِ خواسته‌شده — پیام ولیّ، آینهٔ کارمند، و خلاصهٔ هفتگی — را از دفترِ موجودِ تأییدشده می‌سازد؛ یعنی «معتبر» بودن فید را از همان idempotency و dedup فعلی به ارث می‌برد، نه از یک ذخیره‌سازیِ موازی که باید جداگانه درست بودنش را ثابت کنیم.
