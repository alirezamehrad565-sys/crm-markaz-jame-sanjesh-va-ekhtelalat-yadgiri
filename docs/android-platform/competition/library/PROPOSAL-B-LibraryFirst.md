# پیشنهاد طراح B — «کتابخانه»: یک مرجع واحد برای کل محتوای درمانگر (Library-first)

**جاگذاری در یک جمله:** تب موجود «تمرین» به «کتابخانه» ارتقا می‌یابد — **صفر تب جدید** — و هر هشت گام دیاگرام صاحب کار (ساخت کارت، ترکیب پروتکل، تصمیم انتشار، دریافت، متناسب‌سازی، بازخورد) از دل همان فهرست با چیپ‌های وضعیت و شمارنده انجام می‌شود. کارت = رکورد موجود `ExerciseEntity` با Formatهای فعلی؛ پروتکل = نوع رکورد تازه در همین کتابخانه. ناوبری، الگوی فهرست و منطق خالص عیناً از `AppNav.kt` / `ExercisesScreen.kt` / `Exercises` (core) گسترش می‌یابد.

## ۱) معماری داده — Room نسخهٔ ۵ → ۶ (فایل `data/Db.kt`)

### ۱-۱) جدول موجود `exercises` — فقط چهار ستون ADD
| ستون | نوع / پیش‌فرض | معنا |
|---|---|---|
| `origin` | `TEXT NOT NULL DEFAULT 'own'` | `own` (خودم) / `received` (دریافتی) / `network_pick` (منتخب شبکه) |
| `sourceOrigin` | `TEXT NOT NULL DEFAULT ''` | برچسب مبدأ «مرکز/درمانگر» برای دریافتی‌ها |
| `sourceId` | `TEXT NULL` | شناسهٔ رکورد در بستهٔ مبدأ — کلید dedup هنگام دریافت دوباره |
| `archived` | `INTEGER NOT NULL DEFAULT 0` | مخفی‌سازی دریافتی بدون حذف |

`published: Boolean` عیناً می‌ماند و فقط برای `own` معنا دارد (false=پیش‌نویس، true=منتشرشده)؛ پس `ListFilters.publishedOnly`، `toDomain()` و `Seed.kt` دست‌نخورده می‌مانند. قید حریم `Db.kt` پابرجاست: دریافتی فقط «محتوا» دارد و دادهٔ کودک/بالینی هرگز وارد بسته نمی‌شود.

### ۱-۲) Entityهای جدید (سبک و کامنت‌گذاری فارسی مثل بقیهٔ `Db.kt`)
```kotlin
/** پروتکل درمانی — ترکیب مرتب کارت‌ها برای جلسه‌به‌جلسه؛ رکورد هم‌سایرِ کارت در همان کتابخانه */
@Entity(tableName = "protocols")
data class ProtocolEntity(
    @PrimaryKey val id: String,
    val title: String,
    val goal: String?,                // هدف درمانی
    val published: Boolean = false,   // همان ماشین حالت کارت
    val origin: String = "own",       // own | received | network_pick
    val sourceOrigin: String = "",
    val sourceId: String? = null,
    val archived: Boolean = false,
    val version: Int = 1,             // با هر ویرایشِ منتشرشده +۱
    val publishedAt: String?,
    val tags: String, val focus: String,   // با , — هم‌قرارداد exercises
    val createdBy: String, val createdAt: String, val updatedAt: String
)

/** گام پروتکل — ارجاع مرتب به کارت کتابخانه؛ امکان «کجا استفاده شده؟» با یک Query */
@Entity(tableName = "protocol_steps")
data class ProtocolStepEntity(
    @PrimaryKey val id: String,
    val protocolId: String,
    val cardId: String,               // FK منطقی به exercises.id
    val orderIndex: Int,              // 0..n-1 پیوسته — قرارداد Protocol.reorder
    val sessionNumber: Int?,          // null = همهٔ جلسات؛ else جلسهٔ n
    val dosage: String?,              // «۲×۱۰ دقیقه»
    val note: String?
)

/** بستهٔ دریافتی — پیش‌نمایش/حذف گروهی و اعتبار مبدأ */
@Entity(tableName = "import_bundles")
data class ImportBundleEntity(
    @PrimaryKey val id: String,
    val title: String,                // نام فایل بسته
    val originLabel: String,          // «مرکز — درمانگر»
    val kind: String,                 // peer | network_pick
    val receivedAt: String, val itemCount: Int, val note: String?
)

/** تجربه و بازخورد درمانگر روی محتوا — بند ۸ بریف */
@Entity(tableName = "content_feedback")
data class ContentFeedbackEntity(
    @PrimaryKey val id: String,
    val targetKind: String,           // card | protocol
    val targetId: String,             // id محلی؛ targetSourceId برای مبدأ
    val targetSourceId: String?,
    val targetTitle: String,
    val rating: String,               // useful | needs_edit
    val experience: String,           // متن تجربهٔ اجرا
    val suggestion: String?,          // پیشنهاد اصلاح
    val status: String,               // draft | sent | resolved
    val sentAt: String?,
    val createdAt: String, val updatedAt: String
)
```

### ۱-۳) DAOها
- `ExerciseDao` (گسترش): `observeAll()`, `getById(id)`, `upsert(e)`, `delete(id)`, `setArchived(id, v)`.
- `ProtocolDao`: `observeAll(): Flow<List<ProtocolEntity>>`, `observeSteps(pid): Flow<List<ProtocolStepEntity>>`, `getWithSteps(pid)`, `upsert(p)`, `replaceSteps(pid, steps)`, `delete(pid)`, `countCardUsages(cardId): Int`.
- `ImportBundleDao`: `observeAll()`, `insert(b)`, `delete(b)` (+حذف آبشاری رکوردهای `sourceId` آن بسته).
- `ContentFeedbackDao`: `observeAll()`, `observeByTarget(targetId)`, `upsert(f)`, `setSent(id, sentAt)`, `setResolvedBySource(sourceId)`.

### ۱-۴) مهاجرت واقعی (حذف `fallbackToDestructiveMigration` — کتابخانهٔ درمانگر دارایی است)
```kotlin
private val MIGRATION_5_6 = object : Migration(5, 6) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE exercises ADD COLUMN origin TEXT NOT NULL DEFAULT 'own'")
        db.execSQL("ALTER TABLE exercises ADD COLUMN sourceOrigin TEXT NOT NULL DEFAULT ''")
        db.execSQL("ALTER TABLE exercises ADD COLUMN sourceId TEXT")
        db.execSQL("ALTER TABLE exercises ADD COLUMN archived INTEGER NOT NULL DEFAULT 0")
        db.execSQL("CREATE TABLE IF NOT EXISTS protocols (...)")
        db.execSQL("CREATE TABLE IF NOT EXISTS protocol_steps (...)")
        db.execSQL("CREATE TABLE IF NOT EXISTS import_bundles (...)")
        db.execSQL("CREATE TABLE IF NOT EXISTS content_feedback (...)")
    }
}
// AppDatabase: version = 6، addMigrations(MIGRATION_5_6)
```
داده‌های فعلی بعد از مهاجرت همه `own` و با همان `published` قبلی‌اند؛ صفر از دست رفتن.

## ۲) هستهٔ خالص (`core/` — object بدون وابستگی اندروید، الگوی `Exercises`)

### `core/Library.kt` — مرجع واحد و کشف محتوا
```kotlin
object Library {
    enum class Origin(val fa: String) { OWN("خودم"), RECEIVED("دریافتی"), NETWORK_PICK("منتخب شبکه") }
    /** حالت مشتق — ستون جداگانه ذخیره نمی‌شود */
    enum class Lifecycle(val fa: String) { DRAFT("پیش‌نویس"), PUBLISHED("منتشرشده"), RECEIVED("دریافتی"), NETWORK_PICK("منتخب شبکه") }
    sealed interface Item { val id: String; val title: String; val origin: Origin; val published: Boolean; val updatedAt: String; val isProtocol: Boolean }

    data class Filters(
        val q: String? = null, val origin: Origin? = null, val protocolOnly: Boolean? = null,
        val format: Exercises.Format? = null, val publishedOnly: Boolean = false,
        val sort: Exercises.Sort = Exercises.Sort.NEWEST, val page: Int = 1, val pageSize: Int = 20
    )
    /** فهرست یکپارچهٔ کارت+پروتکل — یک جست‌وجو روی همهٔ محتوا؛ مرتب‌سازی مشترک و صفحه‌بندی با Exercises.pageWindow */
    fun mergeAndFilter(cards: List<Exercises.ExerciseRecord>, protocols: List<ProtocolRecord>, f: Filters): Exercises.ListResult
    fun lifecycleOf(origin: Origin, published: Boolean): Lifecycle
    /** دروازهٔ انتشار: خروجی خالی = مجاز. کارت: عنوان≥۳، روش یا نکتهٔ اجرا، مخاطب، مدت. پروتکل: هدف، ≥۲ گامِ کارتِ موجود */
    fun validateForPublish(item: Item, card: Exercises.ExerciseRecord?, steps: List<Protocol.StepRef>, cardExists: (String) -> Boolean): List<String>
}
```
قراردادها: `mergeAndFilter` هرگز رکورد `origin=RECEIVED` را با `publishedOnly=true` برنمی‌گرداند؛ جست‌وجو روی عنوان+توضیح+برچسب+هدف (lowercase، مثل `applyFilters`)؛ صفحه‌بندی و `total` مشترک برای دو نوع آیتم.

### `core/Protocol.kt` — ترکیب و برنامهٔ جلسه‌به‌جلسه
```kotlin
object Protocol {
    data class StepRef(val cardId: String, val orderIndex: Int, val sessionNumber: Int?, val dosage: String?, val note: String?)
    data class ProtocolRecord(val id: String, val title: String, val goal: String?, val published: Boolean,
        val origin: Library.Origin, val version: Int, val steps: List<StepRef>, val tags: List<String>, val focus: List<String>,
        val createdAt: String, val updatedAt: String)
    /** جابه‌جایی گام از→به؛ خروجی همیشه orderIndex پیوستهٔ 0..n-1 */
    fun reorder(steps: List<StepRef>, from: Int, to: Int): List<StepRef>
    /** گامِ کارتِ ناموجود یا ترتیب تکراری = خطا */
    fun validate(steps: List<StepRef>, cardExists: (String) -> Boolean): List<String>
    /** جلسه‌به‌جلسه: sessionNumber=null → جلسهٔ 1..؛ خروجی مرتب بر کلید جلسه */
    fun sessionPlan(steps: List<StepRef>, cardTitleOf: (String) -> String): Map<Int, List<String>>
}
```

### `core/ContentExchange.kt` — بستهٔ اشتراک آفلاین (بند ۵–۸)
kotlinx-serialization موجود در وابستگی‌ها (الگوی `Wechsler.kt`)؛ **بدون کتابخانهٔ جدید**. اشتراک = فایل `.json` از طریق Share/SAF؛ کاملاً آفلاین.
```kotlin
object ContentExchange {
    @Serializable data class OutBundle(val formatVersion: Int = 1, val originLabel: String,
        val cards: List<Exercises.ExerciseRecord>, val protocols: List<Protocol.ProtocolRecord>,
        val feedbacks: List<FeedbackMsg>, val exportedAt: String)
    @Serializable data class FeedbackMsg(val sourceId: String, val targetKind: String, val rating: String,
        val experience: String, val suggestion: String?)
    /** فقط publishedِ own + بازخوردهای status=draft؛ قرارداد حریم: هیچ فیلد مراجع/نوبت/سنجش مجاز نیست */
    fun buildOutBundle(label: String, cards: List<Exercises.ExerciseRecord>, protocols: List<Protocol.ProtocolRecord>, feedbacks: List<ContentFeedbackEntity>): OutBundle
    fun serialize(b: OutBundle): String
    data class ParseResult(val cards: List<Exercises.ExerciseRecord>, val protocols: List<Protocol.ProtocolRecord>, val feedbackCount: Int, val warnings: List<String>)
    fun parse(json: String): ParseResult   // formatVersion نامعتبر یا JSON خراب → warning، نه کرش
    /** dedup: sourceId موجود و updatedAt مبدأ جدیدتر → جایگزینی دریافتی؛ خودی هرگز بازنویسی نمی‌شود؛ دریافتی id محلی rcpt_* می‌گیرد */
    fun applyIncoming(incoming: ParseResult, mine: List<Exercises.ExerciseRecord>, myProtocols: List<Protocol.ProtocolRecord>): ImportPlan
    /** «افزودن به فضای کاری شخصی»: کپی own/DRAFT با sourceId مبدأ — بند ۷ */
    fun forkAsOwn(record: Exercises.ExerciseRecord): Exercises.ExerciseRecord
}
```
بازخورد: `fun validateFeedback(experience: String): List<String>` (تجربهٔ ≥۲۰ حرف، rating معتبر) در همین object.

### تست‌های JVM (`app/src/test/.../core/`) — ۸ تست مشخص، الگوی `CaseFlowTest`
1. `mergeAndFilter یک جست‌وجو روی کارت+پروتکل` — نتیجهٔ مشترک مرتبِ NEWEST با شمارندهٔ درست.
2. `فیلتر origin و publishedOnly` — received با publishedOnly=true حذف؛ منتخب شبکه در فیلتر خودش.
3. `validateForPublish کارت ناقص رد می‌شود` — کارت بی‌مخاطب/بی‌مدت ایراد می‌دهد؛ پروتکل با یک گام رد.
4. `reorder ترتیب پیوسته می‌ماند` — جابه‌جایی ۳→۱ و ادعای 0..n-1.
5. `sessionPlan گروه‌بندی جلسات` — null در همهٔ جلسات ظاهر می‌شود.
6. `buildOutBundle فقط منتشرشده و بدون دادهٔ مراجع` — درخت JSON رشتهٔ خروجی grep می‌شود (بدون کلید student/appointment).
7. `applyIncoming dedup و حفظ خودی` — sourceId مشترک: خودی دست‌نخورده، دریافتی به‌روز می‌شود، id محلی تازه.
8. `forkAsOwn کپی پیش‌نویس می‌سازد` — published=false، origin=OWN، sourceId حفظ.

## ۳) ناوبری و صفحات (صفر تب جدید)

`AppNav.kt`: فقط `Tab("exercises", "تمرین")` → `Tab("exercises", "کتابخانه")`؛ route و ساختار TABS ثابت.

**LibraryScreen** (`ui/LibraryScreen.kt` — بازنویسی `ExercisesScreen.kt` با همان الگوی فهرست):
```
[کتابخانه (۴۸ محتوا)]           [⋮ بستهٔ اشتراک]
[جستجو در همهٔ محتوا_______________]
چیپ‌های وضعیت (شمارندهٔ حفر، الگوی TodayScreen):
 (همه ۴۸) (خودم ۳۵) (دریافتی ۹) (منتخب شبکه ۴)
زیرچیپِ «خودم»: (پیش‌نویس ۱۲) (منتشرشده ۲۳)   ← حفر دوم
چیپ‌های موجود: [همه][کاربرگ][تکلیف][بازی][راهنما][خانواده‌محور]
[FAB ＋] → منو: «کارت تازه» / «پروتکل تازه»
فهرست یکپارچه:
 ▢ پروتکل «توجه پیوسته — ۶ جلسه» · منتشرشده · ۵ گام     [باز]
 ▢ کارت «مثلث حروف» · تکلیف · پیش‌نویس                  [باز]
```

**حالت‌های صفحه (همه از همین صفحه، بدون تب جدید):**
- **فهرست/کشف:** چیپ‌های بالا + مرتب‌سازی؛ لم چیپ «دریافتی» → زیرفهرست با برچسب `sourceOrigin` و دکمهٔ «مخفی» (archived).
- **جزئیات (BottomSheet):** محتوای فعلی AlertDialog گسترش می‌یابد: مشاهده، «ویرایش»، «کجا استفاده شده؟ (۲ پروتکل)» از `countCardUsages`، و برای دریافتی/شبکه‌ای: «افزودن به فضای کاری من» (fork)، «ثبت تجربه»، ستارهٔ «منتخب شبکه».
- **ویرایش کارت:** فرم موجود + چک دروازهٔ انتشار هنگام ذخیره.
- **ویرایشگر پروتکل** (صفحهٔ تمام‌صفحه از کتابخانه): عنوان/هدف + فهرست گام‌ها با دکمه‌های ↑↓ (reorder)، «افزودن کارت از کتابخانه» با همان چیپ‌های فیلتر، `sessionNumber`/دُز، بخش «برنامهٔ جلسات» خروجی `sessionPlan`.
- **انتشار (Dialog):** نتیجهٔ `validateForPublish` — ایرادها لیست یا تأیید → `published=true, publishedAt, version`.
- **دریافت بسته (Sheet):** انتخاب فایل → پیش‌نمایش `ParseResult` («۱۲ کارت، ۳ پروتکل از مرکز X — ۱ مورد به‌روزرسانی») → «افزودن به کتابخانه» → `applyIncoming`.
- **بازخورد (Dialog):** امتیاز مفید/نیازمند اصلاح + تجربه + پیشنهاد → ذخیره draft؛ هنگام «بستهٔ اشتراک» پیوست و sent می‌شود.
- **اتصال به صفحات موجود:** `StudentsScreen` فیلد متنی `protocol` را با انتخابگر پروتکل از کتابخانه پر می‌کند (یک Dialog، بدون صفحهٔ جدید)؛ `TodayScreen`/تقویم بدون تغییر.

## ۴) ماشین حالت انتشار و بازخورد (بند ۵–۸ بریف)

**محتوای خودی (کارت و پروتکل یکسان):**
```
DRAFT ──publish (validateForPublish خالی)──▶ PUBLISHED(publishedAt, v)
PUBLISHED ──ویرایش──▶ PUBLISHED (version+1)      // بستهٔ بعدی نسخهٔ تازه را می‌برد
PUBLISHED ──لغو انتشار──▶ DRAFT                  // «تصمیم انتشار: خیر» — بستهٔ بعدی خارج
DRAFT ──حذف──▶ حذف نرم با هشدار «در N پروتکل استفاده شده»
```
گام انتشار همیشه همان Dialog دروازه‌دار است؛ هیچ مسیر مستقیم پیش‌نویس→بسته وجود ندارد.

**دریافت و منتخب شبکه (بند ۶–۷):**
```
فایل بسته → parse → پیش‌نویس کاربر → applyIncoming
  ├─ sourceId تازه        → رکورد origin=RECEIVED (id محلی rcpt_*)
  ├─ sourceId موجود+تازه‌تر → به‌روزرسانی دریافتی (خودی دست‌نخورده)
  └─ forkAsOwn            → کپی own/DRAFT «در فضای کاری من» — ویرایش و متناسب‌سازی
RECEIVED ──ستارهٔ درمانگر──▶ NETWORK_PICK (بست «بررسی‌شده و منتخب شبکه»)
هر رکورد واردی به ImportBundle گره می‌خورد (حذف گروهی، اثبات مبدأ)
```

**بازخورد (بند ۸):**
```
مشاهدهٔ received/network_pick → ثبت تجربه → DRAFT
DRAFT ──«بستهٔ اشتراک» (پیوست FeedbackMsg با sourceId)──▶ SENT(sentAt)
SENT ──دریافت نسخهٔ تازه‌تر همان sourceId──▶ RESOLVED (تکامل محتوا)
```

## ۵) هزینهٔ پیاده‌سازی و ریسک‌ها

**فایل‌های جدید:** `core/Library.kt` (~۱۲۰)، `core/Protocol.kt` (~۹۰)، `core/ContentExchange.kt` (~۱۴۰)، `ui/LibraryScreen.kt` (~۲۶۰)، `ui/ProtocolEditorScreen.kt` (~۱۵۰)، `ui/ExchangeSheets.kt` (~۱۲۰)، تست‌ها: `LibraryTest.kt`, `ProtocolTest.kt`, `ContentExchangeTest.kt` (~۲۵۰ جمعاً).
**فایل‌های تغییر:** `data/Db.kt` (v6 + ۳ Entity + ۴ DAO + Migration، ~۱۲۰+)، `ui/AppNav.kt` (۲ خط)، `ui/StudentsScreen.kt` (انتخابگر پروتکل، ~۴۰)، حذف `ui/ExercisesScreen.kt`؛ `Theme.kt` و `AppContainer` بدون تغییر.

**ریسک‌ها و پادزهر:**
1. **مهاجرت v5→v6** — حذف fallbackToDestructiveMigration برای نخستین‌بار؛ پادزهر: SQL فقط ADD/CREATE (بی‌خطر)، تست دستی روی دیتابیس Seed شده پیش از ادغام.
2. **دو نوع آیتم در یک فهرست** — پیچیدگی keyهای LazyColumn؛ پادزهر: key ترکیبی `"p:"/"c:"` در `Library.Item`.
3. **JSON بستهٔ خراب/نسخهٔ ناسازگار** — پادزهر: `formatVersion` + `parse` بدون کرش با warnings (تست ۶–۷).
4. **dedup بین خودی و دریافتی** — پادزهر: قرداد «خودی هرگز بازنویسی نمی‌شود» + تست ۷؛ fork با id محلی تازه.
5. **حریم داده** — خطر نشت ناخواستهٔ کودک/بالینی در بسته؛ پادزهر: `buildOutBundle` فقط از جداول محتوا می‌خواند + تست ۶ صریح.
6. **حجم UI در یک صفحه** — پادزهر: تفکیک ویرایشگر پروتکل و Sheetهای تبادل به فایل‌های مجزا؛ همهٔ Dialogها الگوی موجود.
7. **جدول `published` دوگانگی معنایی** — پادزهر: `lifecycleOf` تنها نقطهٔ تفسیر؛ `publishedOnly` فقط روی own اثر می‌کند (تست ۲).
