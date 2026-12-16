# پیشنهاد طرح C — «دیتا-مینیمال: پروتکلِ چسبیده به نوبت»

زاویهٔ ما: کمترین سطح UI، بیشترین هستهٔ خالص تست‌پذیر. سه اصل:
۱) **کارت‌ها همان بانک تمرین‌اند** — `ExerciseEntity` و `Exercises` عیناً؛ هیچ جدول کارت تازه‌ای نمی‌سازیم (بند ۲ بریف صفر مهاجرت).
۲) **پروتکل به سیستم نوبت می‌چسبد** — هر `AppointmentEntity` یک «نقشهٔ اجرای پروتکل» دارد؛ صفحهٔ مستقل پروتکل وجود ندارد (بندهای ۳ و ۴ بریف روی CalendarScreen/Schedule سوار می‌شوند).
۳) **مغز در core/ خالص** — چرخهٔ جلسه‌به‌جلسه، ماشین انتشار/بازخورد و تجمیع تجربه، همه object بدون وابستگی اندروید با تست JVM؛ UI فقط نمایش.

## ۱) معماری داده — نسخهٔ DB ۵ → ۶

DB فعلی ۷ Entity دارد (`data/Db.kt`, `version = 5`). موج ما **۳ جدول تازه + یک ستون افزودنی** می‌آورد؛ هیچ جدول موجود بازطراحی نمی‌شود.

```kotlin
/** پروتکل درمانی — ترکیب مرتب کارت‌ها؛ ماشین انتشار روی همین ردیف */
@Entity(tableName = "protocols")
data class ProtocolEntity(
    @PrimaryKey val id: String,
    val title: String,           // نرمال با Exercises.normalizeExerciseTitle
    val goal: String?,           // هدف درمانی یک‌خطی
    val focus: String,           // کلیدهای فوکوس با , — همان واژگان ExerciseEntity.focus
    val visibility: String,      // private | center | network | selected — ایست‌های ماشین انتشار
    val reviewStatus: String,    // none | pending | reviewed («بررسی‌شده و منتخب شبکه»)
    val origin: String,          // local | received
    val forkedFrom: String?,     // id پروتکل مبدا برای نمونهٔ دریافتی (بند ۷ بریف)
    val originAuthor: String?,   // درمانگر تولیدکننده — فقط برای دریافتی
    val sourceKey: String?,      // کلید یکتای سنک آینده — جلوگیری از دریافت دوباره
    val createdAt: String, val updatedAt: String
)

/** گام پروتکل — ارجاع مرتب به کارت بانک تمرین */
@Entity(tableName = "protocol_steps")
data class ProtocolStepEntity(
    @PrimaryKey val id: String,
    val protocolId: String,
    val ordinal: Int,            // ۱..n — ترتیب اجرا
    val cardId: String,          // → exercises.id (ارجاع عملی؛ ForeignKey نمی‌گذاریم تا مهاجرت سبک بماند)
    val durationMin: Int?,       // پیش‌فرض از ExerciseEntity.durationMinutes
    val note: String?            // دستور اجرا / سطح easier-harder پیش‌فرض
)

/** نقشهٔ اجرای یک جلسه — هر گام یک ردیف؛ بازخورد بند ۸ همین‌جا ثبت می‌شود */
@Entity(tableName = "session_plan_items")
data class SessionPlanItemEntity(
    @PrimaryKey val id: String,
    val appointmentId: String,   // → appointments.id — نقشه فقط روی جلسه معنا دارد
    val protocolId: String,
    val cardId: String,
    val cardTitle: String,       // اسنپ‌شات هنگام ساخت — سابقهٔ جلسه به ویرایش آیندهٔ کارت وابسته نیست
    val ordinal: Int,
    val planNote: String?,       // متناسب‌سازی پیش از جلسه برای همین مراجع (بند ۷)
    val status: String,          // pending | done | skipped
    val rating: Int?,            // ۰..۴ — همان مقیاس DailyCheck.SCALE_LABELS
    val feedback: String?,       // تجربهٔ درمانگر روی این گام
    val recordedAt: String?      // ISO UTC هنگام نخستین ثبت بازخورد
)
```

**مهاجرت** (`AppDatabase` → `version = 6`):
```kotlin
val MIGRATION_5_6 = object : Migration(5, 6) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE appointments ADD COLUMN protocolId TEXT NOT NULL DEFAULT ''")
        db.execSQL("CREATE TABLE IF NOT EXISTS protocols (...)")
        db.execSQL("CREATE TABLE IF NOT EXISTS protocol_steps (...)")
        db.execSQL("CREATE TABLE IF NOT EXISTS session_plan_items (...)")
    }
}
```
ستون `appointments.protocolId` اتصال جلسه↔پروتکل را بدون جدول واسط می‌دهد؛ `DEFAULT ''` ردیف‌های موجود را سالم نگه می‌دارد. پیشرفت نقشه هرگز ذخیره نمی‌شود — از `session_plan_items` محاسبه می‌شود (منبع یگانهٔ حقیقت Room، همسوی قانون آفلاین). نگاشت `toDomain/toEntity` کارت‌ها دست‌نخورده.

**DAOها** (سه رابط سبک، الگوی `AppointmentDao`):
```kotlin
@Dao interface ProtocolDao {
    fun observeAll(): Flow<List<ProtocolEntity>>                 // ORDER BY updatedAt DESC
    suspend fun getById(id: String): ProtocolEntity?
    suspend fun upsert(p: ProtocolEntity); suspend fun delete(id: String)
}
@Dao interface ProtocolStepDao {
    suspend fun byProtocol(protocolId: String): List<ProtocolStepEntity>  // ORDER BY ordinal
    suspend fun upsertAll(steps: List<ProtocolStepEntity>)
    suspend fun deleteByProtocol(protocolId: String)
}
@Dao interface SessionPlanDao {
    suspend fun byAppointment(appointmentId: String): List<SessionPlanItemEntity> // ORDER BY ordinal
    suspend fun insertAll(items: List<SessionPlanItemEntity>)
    suspend fun upsert(item: SessionPlanItemEntity)              // تغییر status/rating/feedback
    suspend fun deleteByAppointment(appointmentId: String)
}
```

## ۲) هستهٔ خالص (core/ — سه object، صفر وابستگی اندروید، الگوی `Exercises`)

```kotlin
// core/Protocol.kt
object Protocols {
    enum class Visibility(val fa: String) {
        PRIVATE("کتابخانهٔ شخصی"), CENTER("کتابخانهٔ مرکز"),
        NETWORK("شبکهٔ مشترک مراکز"), SELECTED("بررسی‌شده و منتخب شبکه") }
    data class Protocol(id, title, goal, focus, visibility, reviewStatus, origin, forkedFrom, originAuthor, sourceKey, createdAt, updatedAt)
    data class StepDraft(val cardId: String, val durationMin: Int?, val note: String?)
    data class Step(val id: String, val ordinal: Int, val cardId: String, val durationMin: Int?, val note: String?)
    data class PublishCheck(val ok: Boolean, val problems: List<String>)   // پیام‌های فارسی

    fun buildSteps(cards: Map<String, Exercises.ExerciseRecord>, drafts: List<StepDraft>): List<Step>
    // قرارداد: گام بی‌کارت‌شناسه حذف، ordinal نرمال به ۱..n
    fun canPublish(p: Protocol, steps: List<Step>, cards: Map<String, Exercises.ExerciseRecord>): PublishCheck
    // قرارداد: fail اگر عنوان خالی/گام صفر/هر cardId غایب یا کارت منتشرنشده در انتشار بیرونی
    fun forkReceived(p: Protocol, steps: List<Step>, newId: String, now: String): Pair<Protocol, List<Step>>
    // قرارداد: فقط روی origin=received؛ خروجی origin=local با forkedFrom=مبدا
    fun applyFilters(all: List<Protocol>, q: String?): List<Protocol>      // q روی title/goal/focus
}

// core/SessionPlan.kt
object SessionPlan {
    enum class ItemStatus(val fa: String) { PENDING("در انتظار"), DONE("انجام"), SKIPPED("ناتمام") }
    data class PlanItem(id, appointmentId, protocolId, cardId, cardTitle, ordinal, planNote, status, rating, feedback, recordedAt)
    data class Progress(val total: Int, val done: Int, val skipped: Int, val pending: Int, val ratioPct: Int)

    fun fromProtocol(apptId: String, p: Protocol, steps: List<Step>, cardTitles: Map<String, String>): List<PlanItem>
    fun progress(items: List<PlanItem>): Progress
    fun applyFeedback(item: PlanItem, rating: Int?, note: String?, markDone: Boolean): PlanItem
    // قرارداد: رتبه خارج ۰..۴ → IllegalArgumentException؛ ثبت بازخورد فقط روی DONE؛ note با truncateLabel(200)
    fun carryOver(items: List<PlanItem>): List<PlanItem>
    // قرارداد: فقط PENDING به جلسهٔ بعد، ترتیب حفظ؛ SKIPPED/DONE نمی‌روند
    fun nextTarget(appts: List<Schedule.ExistingAppointment>, currentApptId: String, protocolId: String): String?
    // زوجِ جلسهٔ بعدِ همان پروتکل از نوبت‌های scheduled — ورودی از AppointmentDao.getAll
}

// core/Publishing.kt — ماشین حالت بند ۵..۸
object Publishing {
    enum class State(val fa: String) { PRIVATE("شخصی"), CENTER("مرکز"), NETWORK("شبکه"), SELECTED("منتخب"), RECEIVED("دریافتی") }
    enum class Event { PUBLISH_CENTER, PUBLISH_NETWORK, APPROVE_REVIEW, RECALL, RECEIVE, FORK, SEND_FEEDBACK }
    sealed class Effect {
        object QueueCenterPackage : Effect(); object QueueNetworkPackage : Effect()
        data class QueueFeedback(val report: FeedbackReport) : Effect()
    }
    data class FeedbackReport(val protocolId: String, val perCard: List<CardFeedback>) // فقط cardId/میانگین/تعداد/نوت‌ها — بدون شناسهٔ کودک
    data class Transition(val next: State, val effects: List<Effect>, val error: String?)

    fun reduce(cur: State, origin: String, e: Event): Transition   // گذار غیرمجاز → error فارسی، حالت ثابت
}
```

**تست‌های مشخص** (JVM در `app/src/test/.../core/`، الگوی `SchulteCompetitionTest`):
1. `ProtocolBuildTest` — نرمال‌شدن ordinal به ۱..n، انداختن گام بی‌کارت، `canPublish` با گام صفر و کارت گمشده/منتشرنشده fail.
2. `ProtocolFilterTest` — جست‌وجوی q روی title/goal/focus با معناشناسی هم‌ارز `Exercises.applyFilters`.
3. `SessionPlanMappingTest` — `fromProtocol` ترتیب و عنوان اسنپ‌شات؛ `progress` نسبت‌های درست روی حالت ترکیبی.
4. `SessionPlanFeedbackTest` — رتبهٔ ۵ و −۱ خطا؛ بازخورد روی PENDING رد؛ برش note به ۲۰۰.
5. `SessionPlanCarryOverTest` — انتقال فقط PENDING با حفظ ترتیب؛ `nextTarget` زوجِ درست و null در نبود جلسهٔ بعد.
6. `PublishingReduceTest` — مسیر کامل PRIVATE→CENTER→NETWORK→SELECTED و RECALL به PRIVATE؛ گذارهای غیرمجاز (مثل `RECEIVED`+`PUBLISH_*`) با error و ثبات حالت (جدول‌محور).
7. `ForkReceivedTest` — فورک یگانه‌بار با id تازه و forkedFrom حفظ‌شده؛ فورک دومِ همان مبدا خطا.
8. `FeedbackPayloadTest` — `FeedbackReport` فقط cardId/میانگین/تعداد/نوت دارد؛ هیچ studentId یا نامی در آن نیست (حریم دادهٔ کودک — همسوی سرصفحهٔ Db.kt).

## ۳) ناوبری و صفحات — **صفر تب جدید؛ `AppNav.kt` دست‌نخورده**

سه لنگرگاه روی صفحات موجود؛ همهٔ عملیات، دیالوگ سبک (الگوی `AddAppointmentDialog`):

**الف) تب تمرین (`ExercisesScreen`)** — هدر دوگانه «کارت‌ها | پروتکل‌ها» با چیپ؛ زیرفهرست پروتکل جایگزین فهرست کارت با همان `ListFilters`:
```
[● کارت‌ها | پروتکل‌ها]                [جست‌وجو…]
────────────────────────────────────────────
تنفس و آرام‌سازی — ۴ گام · کتابخانهٔ شخصی
  آخرین اجرا: ۱۴۰۵/۰۹/۲۰ · بازخورد ۳٫۲/۴ (۷ جلسه)
  [ساخت پروتکل]
```
حالت‌ها: فهرست / **ساخت‌وویرایش** (دیاگ: عنوان+هدف، گام‌ها با افزودن کارت از بانک و جابه‌جایی ▲▼) / **انتشار** (دیاگ) / **دریافت** (دیاگ فورک).

**ب) تب تقویم (`CalendarScreen`)** — کارت هر نوبت، سطر «نقشهٔ اجرا» می‌گیرد:
```
۹:۰۰ — علی · مداخلهٔ فردی      نقشه: ۲/۵ ✓
[اتصال پروتکل] ← دیاگ: انتخاب پروتکل → پیش‌نمایش گام‌ها → ساخت ردیف‌های نقشه
[بازکردن نقشه] ← دیاگ:
  ۱. تمرین تنفس — انجام ●   ۲. کاربرگ توجه — انجام ●
  ۳. بازی شولته — در انتظار ○ [انجام][ناتمام]
  ۴. کارت خانواده — [بازخورد ☆۰..۴ + یادداشت]
  [چرخه به جلسهٔ بعد — ۲ گامِ باقی‌مانده]
```
حالت‌ها: فهرست (موجود) / اتصال / اجرا و بازخورد / چرخه.

**ج) تب امروز (`TodayScreen`)** — روی کارت «جلسهٔ بعدی» فقط یک چیپ پیشرفت «نقشه: ۲/۵» (قانون حفر — لم به همان نقشه در تقویم هدایت می‌شود؛ ~۱۵ خط).

**د) دریافت و برای دیگران** — پروتکل‌های `origin=received` با نشان «دریافتی از درمانگر دیگر» در همان فهرست؛ دیاگ «افزودن به فضای کاری من» → `forkReceived`. محتوای منتخب شبکه با چیپ «منتخب» فیلتر می‌شود.

## ۴) ماشین حالت انتشار و بازخورد (بند ۵..۸ بریف)

`Publishing.reduce` — جدول گذار:

| حالت | رویداد | حالت بعد | افکت |
|---|---|---|---|
| PRIVATE | PUBLISH_CENTER | CENTER | صف بستهٔ مرکز |
| PRIVATE / CENTER | PUBLISH_NETWORK | NETWORK | صف بستهٔ شبکه |
| NETWORK | APPROVE_REVIEW | SELECTED | — («بررسی‌شده و منتخب») |
| NETWORK / SELECTED | RECALL | PRIVATE | — لغو انتشار |
| NETWORK | RECEIVE | RECEIVED | — محتوای دیگران |
| RECEIVED | FORK | PRIVATE | نمونهٔ ویرایش‌پذیر شخصی |
| CENTER/NETWORK/SELECTED | SEND_FEEDBACK | بی‌تغییر | QueueFeedback(report) |

قوانین سخت (کد، نه قرارداد شفاهی): `RECEIVED` فقط FORK/SEND_FEEDBACK می‌پذیرد؛ ویرایش محتوا فقط در PRIVATE؛ `APPROVE_REVIEW` فقط روی NETWORK با `reviewStatus=pending` معنا دارد (خلاف آن error). **بازخورد**: هر جلسهٔ برگزارشده (بند ۷) گام‌های DONE با رتبه/نوت ثبت می‌کند؛ `SessionPlan.aggregateFeedback` میانگین هر کارت را می‌سازد و `SEND_FEEDBACK` آن را یک‌جا به صف می‌گذارد — چرخهٔ «تولیدکننده → اصلاح» با نسخهٔ تازهٔ `sourceKey` به‌صورت RECEIVE جدید برمی‌گردد. چون اپ آفلاین است، افکت‌ها «در صف ارسال» نمایش داده می‌شوند؛ ارسال واقعی همان فاز سنک آیندهٔ سرصفحهٔ Db.kt است.

## ۵) هزینهٔ پیاده‌سازی و ریسک‌ها

**فایل‌های جدید (۶ + تست‌ها):** `core/Protocol.kt` ~۱۴۰، `core/SessionPlan.kt` ~۱۵۰، `core/Publishing.kt` ~۱۲۰ خط؛ `ui/ProtocolDialogs.kt` ~۲۶۰، `ui/SessionPlanDialogs.kt` ~۲۰۰، `ui/PublishDialogs.kt` ~۱۶۰ خط؛ ۵ فایل تست ~۴۰۰ خط.
**تغییر در فایل‌های موجود (۴):** `Db.kt` (۳ Entity + ۳ DAO + `MIGRATION_5_6`، version=۶)؛ `ExercisesScreen.kt` (هدر دوگانه + قلاب دیالوگ‌ها ~۶۰)؛ `CalendarScreen.kt` (سطر نقشه + دو دیاگ ~۸۰)؛ `TodayScreen.kt` (چیپ ~۱۵). `AppNav.kt`، `AppContainer`، `core/Exercise.kt` دست‌نخورده. حجم کل UI تازه < ۶۲۰ خط؛ هستهٔ خالص > ۴۰۰ خط با ۸ تست — نسبت معکوسِ عمدی.
**هزینه:** ~۴ روز کاری — روز اول هستهٔ خالص + تست‌ها (TDD)، روز دوم دیتا و مهاجرت، روزهای سوم‌وچهارم دیالوگ‌ها و پرداخت RTL/حالت‌های خالی.

**ریسک‌ها و پوشش:**
1. `ALTER TABLE appointments` روی دستگاه پرحجم — ستون افزودنی با DEFAULT، سبک و بی‌خطر؛ بازگشت‌ناپذیری صفر چون دادهٔ قدیمی را نمی‌خوانیم نه نمی‌نویسیم.
2. فورک، کپی تکراری می‌سازد — فقط یک پروتکل+گام‌ها کپی می‌شود؛ `sourceKey` جلوی دریافت دوبارهٔ همان نسخه را می‌گیرد.
3. اسنپ‌شات `cardTitle` از ویرایش بعدی کارت جا می‌ماند — تصمیم آگاهانه: سابقهٔ جلسه باید پایدار بماند؛ فهرست نقشه از روی `cardId` هم به کارت فعلی پیوند دارد.
4. آفلاین بودن حلقهٔ بازخورد/دریافت — چرخه به‌صورت داده و صف افکت مدل کامل شده؛ اتصال واقعی سنک از دامنهٔ این موج خارج و در سرصفحهٔ Db.kt رزرو شده است.
5. `fallbackToDestructiveMigration` — مسیر ۵→۶ با مهاجرت صریح امن می‌شود؛ نسخه‌های ≤۴ همان رفتار فعلی را دارند (بدون تغییر رفتار).
6. تراکم دیالوگ‌ها در RTL — همه از الگوی اندازه‌گیری‌شدهٔ `AddAppointmentDialog` پیروی می‌کنند؛ متن‌ها با `truncateLabel` برش می‌خورند.
