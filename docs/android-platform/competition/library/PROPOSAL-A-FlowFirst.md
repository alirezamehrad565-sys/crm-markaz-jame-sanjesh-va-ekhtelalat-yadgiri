# پیشنهاد طراح A — «استودیو محتوا» جریان‌محور (Wizard-first)

**اصل طراحی:** درمانگر تازه‌کار باید اولین پروتکلش را در ≤۵ دقیقه و بدون هیچ تصمیم پیشینی بسازد. کل چرخهٔ بریف (ساخت کارت → پروتکل → برنامهٔ جلسات → تصمیم انتشار → دریافت → بازخورد) به یک ویزارد ۴ گامی با پیش‌فرض‌های معقول تبدیل می‌شود؛ تب تمرین موجود به‌عنوان «بانک کارت» و صفحات دریافت/بازخورد از دل همین جریان سرویس می‌شوند. هر گام فقط یک هدف دارد، دکمهٔ «بعدی» با گیت منطقی قفل/باز می‌شود، و هیچ‌چیز تا گام ۴ الزامیِ انتشار نیست.

---

## ۱) معماری داده — Room نسخهٔ ۵ → ۶ (در `data/Db.kt`)

کارت = همان `ExerciseEntity` موجود (بدون جدول تکراری). چهار جدول اصلی + دو جدول پشتیبان اضافه می‌شود؛ سه ستون به `exercises` برای چرخهٔ دریافت/انتخاب شبکه:

```kotlin
// ── جدول‌های جدید v6 ──
@Entity(tableName = "protocols")
data class ProtocolEntity(
    @PrimaryKey val id: String,            // UUID — تولید در لایهٔ VM
    val title: String,
    val focus: String,                     // کلیدهای فوکوس با «,» — هم‌قرارداد ExerciseEntity.focus
    val audience: String,                  // کلیدهای Exercises.Audience با «,»
    val description: String?,
    val status: String,                    // draft | personal | network  (ماشین حالت بخش ۴)
    val version: Int,                      // هر انتشارِ محتوایی +۱
    val originId: String?,                 // اگر از بستهٔ شبکه مشتق شده = id مبدأ
    val originVersion: Int?,
    val editedLocally: Boolean,            // متناسب‌سازی محلی — مبنای تصمیم import
    val createdBy: String,                 // «owner» یا «network»
    val createdAt: String, val updatedAt: String   // ISO UTC — نمایش جلالی
)

@Entity(tableName = "protocol_items", indices = [Index("protocolId")])
data class ProtocolItemEntity(
    @PrimaryKey val id: String,
    val protocolId: String,
    val exerciseId: String,                // ارجاع به exercises
    val snapshotTitle: String,             // مقاوم به ویرایش/حذف کارت مبدأ
    val position: Int,                     // ترتیب در پروتکل (۰ مبنا)
    val variant: String,                   // plain | easier | harder — متناسب‌سازی سطح
    val note: String?                      // یادداشت درمانگر روی همین کارت
)

@Entity(tableName = "session_plans", indices = [Index("protocolId")])
data class SessionPlanEntity(
    @PrimaryKey val id: String,
    val protocolId: String,
    val sessionNo: Int,                    // ۱..N
    val title: String?,                    // «جلسهٔ آشنایی»…
    val goal: String?,
    val itemIds: String                    // idهای protocol_items با «,» — ترتیب‌دار
)

@Entity(tableName = "protocol_assignments")
data class ProtocolAssignmentEntity(
    @PrimaryKey val id: String,
    val protocolId: String, val protocolVersion: Int,
    val studentId: String,                 // «استفاده برای درمان‌های مختلف» — بند ۴ بریف
    val startJy: Int, val startJm: Int, val startJd: Int,   // جلالی — هم‌قرارداد students
    val lastSessionNo: Int,                // پیشرفت اجرا؛ گیت ثبت بازخورد (≥۱)
    val status: String,                    // active | done | paused
    val note: String?, val createdAt: String, val updatedAt: String
)

@Entity(tableName = "feedbacks")
data class FeedbackEntity(
    @PrimaryKey val id: String,
    val aboutKind: String,                 // card | protocol
    val aboutId: String,                   // id محلیِ محتوا
    val originId: String?, val originVersion: Int?,   // مسیر بازخورد به تولیدکنندهٔ شبکه
    val rating: Int,                       // ۱..۵
    val experience: String,
    val needsChange: String?,              // «چه چیزی اصلاح شود»
    val sessionCount: Int,                 // چند جلسه واقعاً اجرا شد
    val status: String,                    // draft | sent — «sent» = ضمیمهٔ بستهٔ خروجی شد
    val createdAt: String, val updatedAt: String
)

@Entity(tableName = "share_outbox")
data class ShareOutboxEntity(
    @PrimaryKey val id: String,
    val kind: String,                      // share | feedback
    val refId: String,                     // protocolId یا feedbackId
    val payload: String,                   // خروجی Studio.encodeShareBundle (متنی، نسخه‌دار)
    val status: String,                    // pending | exported
    val createdAt: String, val exportedAt: String?
)
```

**تغییر `exercises` (۳ ستون):** `originId TEXT` (کپیِ دریافت‌شده از کدام محتوای شبکه)، `sourceVersion INTEGER NOT NULL DEFAULT 0`، `reviewState TEXT NOT NULL DEFAULT 'none'` — `none | center | picked` («بررسی‌شدهٔ مرکز / منتخب شبکه» — بند ۶ بریف).

**DAOها** (همه الگوی موجود؛ فقط امضاهای کلیدی): `ProtocolDao` (observeAll, getById, upsert, delete, countByStatus)، `ProtocolItemDao` (byProtocol: Flow ترتیب‌دار با ORDER BY position، upsertAll، deleteByProtocol)، `SessionPlanDao` (byProtocol با ORDER BY sessionNo، upsertAll، deleteByProtocol)، `AssignmentDao` (observeAll، byStudent، byProtocol، upsert)، `FeedbackDao` (observeAll، observeDrafts، upsert)، `OutboxDao` (observePending، upsert، markExported).

**مهاجرت صریح (اولین Migration واقعی — تعهد کامنت Db.kt):**

```kotlin
val MIGRATION_5_6 = object : Migration(5, 6) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE exercises ADD COLUMN originId TEXT DEFAULT NULL")
        db.execSQL("ALTER TABLE exercises ADD COLUMN sourceVersion INTEGER NOT NULL DEFAULT 0")
        db.execSQL("ALTER TABLE exercises ADD COLUMN reviewState TEXT NOT NULL DEFAULT 'none'")
        // CREATE TABLE شش جدول بالا (عیناً مطابق تعریف Entity؛ سه جدول با index)
        db.execSQL("CREATE INDEX IF NOT EXISTS index_protocol_items_protocolId ON protocol_items(protocolId)")
        db.execSQL("CREATE INDEX IF NOT EXISTS index_session_plans_protocolId ON session_plans(protocolId)")
    }
}
// AppDatabase: version = 6 ، entities += شش Entity ، addMigrations(MIGRATION_5_6)
// fallbackToDestructiveMigration فقط برای مسیرهای <۵ باقی می‌ماند؛ مسیر ۵→۶ صریح و بدون تخریب است.
```

---

## ۲) هستهٔ خالص — `core/Studio.kt` (object بدون وابستگی اندروید، الگوی Exercises)

```kotlin
object Studio {
    enum class Status(val fa: String) { DRAFT("پیش‌نویس"), PERSONAL("شخصی"), NETWORK("شبکهٔ مراکز") }
    enum class Variant(val fa: String) { PLAIN("عادی"), EASIER("ساده‌تر"), HARDER("دشوارتر") }

    data class CardRef(val exerciseId: String, val title: String, val variant: Variant, val note: String?)
    data class SessionSlot(val sessionNo: Int, val title: String?, val goal: String?, val cardIds: List<String>)
    data class ProtocolDraft(val title: String, val focus: List<String>, val audience: List<String>,
                             val description: String?, val cards: List<CardRef>, val sessions: List<SessionSlot>)
    data class Issue(val field: String, val fa: String)   // field ∈ {title, cards, sessions} — ترتیب ثابت

    fun validateDraft(d: ProtocolDraft): List<Issue>
    // قرارداد: عنوان خالی ⇒ {title}؛ صفر کارت ⇒ {cards}؛ هر جلسهٔ بی‌کارت ⇒ {sessions}؛ خروجی همیشه به همین ترتیب

    fun suggestSessionCount(cardCount: Int): Int          // ceil(n/2) حداقل ۱ — پیش‌فرض «دو کارت در هر جلسه»
    fun autoDistribute(cardIds: List<String>, sessionCount: Int): List<SessionSlot>
    // قرارداد: ترتیب جهانی کارت‌ها حفظ، توزیع حتی از ابتدا؛ sessionCount به ۱..cardCount کلمپ می‌شود

    fun canGoNext(step: Int, d: ProtocolDraft): Boolean
    // گیت ویزارد: گام۲ ⇒ عنوان + ≥۱ کارت؛ گام۳ ⇒ تعداد جلسات ≥۱ و هیچ جلسهٔ خالی؛ گام۱/۴ همیشه true

    fun nextStatusOnEdit(current: Status): Status          // ویرایش محتوای PERSONAL/NETWORK ⇒ DRAFT نسخهٔ جدید
    fun bumpVersion(current: Int, contentChanged: Boolean): Int

    data class IncomingItem(val id: String, val title: String, val kind: String, val version: Int)
    data class ImportDecision(val id: String, val action: String, val finalTitle: String)
    // action: add | replace | copy | skip
    fun planImport(local: List<Triple<String, Int, Boolean>>, incoming: List<IncomingItem>): List<ImportDecision>
    // local = (id، sourceVersion ذخیره‌شده، editedLocally). قرارداد:
    //   id تازه ⇒ add؛ هم‌id و نسخهٔ بالاتر و محلی ویرایش‌نشده ⇒ replace؛
    //   هم‌id و نسخهٔ بالاتر و محلی ویرایش‌شده ⇒ copy با عنوان «… (نسخهٔ من)»؛ نسخهٔ ≤ موجود ⇒ skip

    data class ShareBundle(val formatVersion: Int, val title: String, val version: Int,
                           val cards: List<CardRef>, val sessions: List<SessionSlot>,
                           val feedbacks: List<String>)   // خطوط F| رتبه/تجربه/نیازِ اصلاح
    fun encodeShareBundle(b: ShareBundle): String         // متنیِ خط‌محور «V1|…» با جداکنندهٔ \| و escaping؛
    fun decodeShareBundle(text: String): ShareBundle?     // هرگز studentId/دادهٔ کودک ندارد؛ متن خراب یا نسخهٔ ناشناخته ⇒ null

    fun feedbackReady(rating: Int, experience: String): Boolean   // rating در ۱..۵ و تجربهٔ غیرخالی
}
```

**۸ تست JVM مشخص در `app/src/test/java/.../StudioTest.kt` (الگوی تست Exercises):**

1. `validateDraft — عنوان خالی و بدون کارت` ⇒ دو Issue با فیلدهای title سپس cards (ترتیب ثابت).
2. `autoDistribute — توزیع حتی و حفظ ترتیب` ⇒ ۷ کارت در ۳ جلسه = ۳/۲/۲ و ترتیب جهانی برقرار.
3. `autoDistribute — کلمپ جلسات` ⇒ sessionCount=۱۰ با ۴ کارت ⇒ ۴ جلسهٔ تک‌کارته.
4. `canGoNext — گیت گام‌ها` ⇒ گام۲ بدون عنوان false؛ گام۳ با جلسهٔ خالی false؛ پیش‌نویس کامل true.
5. `nextStatusOnEdit و bumpVersion` ⇒ NETWORK + ویرایش ⇒ DRAFT و version+۱؛ ویرایش‌نشده ⇒ version ثابت.
6. `planImport — چهار مسیر` ⇒ add / replace / copy («(نسخهٔ من)») / skip (نسخهٔ قدیمی) هرکدام دقیقاً یک‌بار.
7. `encode/decodeShareBundle — رفت‌وبرگشت` ⇒ decode(encode(x))==x؛ متن دست‌کاری‌شده و نسخهٔ `V9` ⇒ null؛ payload بدون studentId.
8. `feedbackReady` ⇒ rating=۰ یا تجربهٔ خالی false؛ ۳+«کار کرد» true.

---

## ۳) ناوبری و صفحات

**تب پایین (تغییر `AppNav.kt`):** `Tab("studio", "استودیو")` درج پس از «تمرین» — ۸ تب: امروز/تقویم/مراجع/بازی/تمرین/**استودیو**/ارزیابی/آمار. مسیرهای داخلی (غیرتب): `studio` (هاب) · `studio/wizard?step={1..4}` · `studio/protocol/{id}` · `studio/inbox` · `studio/feedback/{kind}/{id}`.

**هاب استودیو — `ui/StudioScreen.kt`** (وایرفریم متنی):

```
استودیو محتوا
[۱ کارت‌ساز]→[۲ پروتکل]→[۳ جلسات]→[۴ انتشار]   نوار گام؛ گامِ در جریان با رنگ Theme برجسته
دکمهٔ بزرگ: «ادامهٔ ساخت پروتکل» (resume ویزارد) / تازه‌کار: «اولین پروتکل من را می‌سازم»
پروتکل‌های من: [پیش‌نویس ۲] [شخصی ۵] [شبکه ۱]   ← چیپ‌های حفر، هر چیپ فهرست خودش
دریافت‌ها ●۲  ·  بازخوردهای آمادهٔ ارسال ●۱      ← ورود به inbox و feedback از همین‌جا
```

**گام ۱ کارت‌ساز:** سه کارت انتخاب: «کارت جدید» (فرم format-محور — بازاستفادهٔ فرم تمرین با فیلدهای ExerciseEntity)، «از بانک تمرین» (همان ListFilters صفحهٔ تمرین، چند-انتخاب)، «شروع از الگو» (سه قالب آماده: تکلیف خانه / راهنمای خانواده / بازی کوتاه). حالت‌ها: انتخاب/فرم/پیش‌نمایش کارت.

**گام ۲ ترکیب در پروتکل:** عنوان + فوکوس/مخاطب (چیپ‌های موجود)؛ کارت‌ها با دکمه‌های ▲▼ (RTL-امن، بدون درگ)؛ روی هر کارت چیپ variant (عادی/ساده‌تر/دشوارتر از فیلدهای easier/harder خود کارت) + یادداشت. حالت‌ها: ویرایش/حذف کارت.

**گام ۳ برنامهٔ جلسه‌به‌جلسه:** «پیشنهاد: N جلسه» (suggestSessionCount) + دکمهٔ «توزیع خودکار» (autoDistribute)؛ هر جلسه: عنوان/هدف اختیاری + کارت‌هاش؛ جلسهٔ خالی با خطای درجا (validateDraft) مسدودکنندهٔ «بعدی» است.

**گام ۴ تصمیم انتشار:** خلاصهٔ فقط‌خواندنی + دو گزینهٔ بزرگ مطابق دیاگرام: «خیر — در کتابخانهٔ شخصی» (DRAFT→PERSONAL) و «بله — اشتراک با شبکهٔ مراکز» (DRAFT→بستهٔ outbox)؛ چک‌لیست validateDraft بالای دکمه‌ها؛ هیچ خطایی ⇒ دکمه‌ها فعال.

**جزئیات پروتکل — `ui/ProtocolDetailScreen.kt`:** کارت‌ها/جلسات (خواندنی) · «اجرا برای مراجع»: انتخاب StudentEntity + تاریخ جلالی شروع ⇒ assignment؛ چیپ پیشرفت «جلسهٔ ۳ از ۸» با ثبت جلسهٔ بعدی (lastSessionNo+۱) · دکمهٔ «ویرایش» ⇒ DRAFT نسخهٔ جدید (بند ماشین حالت) · اگر originId دارد، بج «برگرفته از شبکه + ثبت بازخورد».

**دریافت — `ui/StudioInbox.kt`:** import بستهٔ متنی از اشتراک‌گذاری اندروید (ACTION_SEND/دریافت فایل — بدون کتابخانهٔ جدید) ⇒ فهرست IncomingItem با تصمیم planImport ردیف‌به‌ردیف: افزودن/جایگزینی/کپی/رد. import موفق ⇒ کارت‌ها با reviewState بسته و پروتکل با originId در فضای کاری؛ بج «منتخب شبکه» برای picked؛ لینک «ثبت بازخورد» انتهای هر ردیف (بند ۷ بریف).

**بازخورد — `studio/feedback`:** چیپ رتبهٔ ۱..۵، تجربهٔ آزاد، «چه چیزی اصلاح شود؟»، تعداد جلسات اجراشده (از assignment). ذخیره = draft؛ در هاب «ارسال با بستهٔ بعدی» ⇒ status=sent + ردیف outbox از kind=feedback (بند ۸ بریف).

**اتصال به صفحهٔ تمرین موجود (`ExercisesScreen.kt`):** در دیالوگ جزئیات هر کارت دکمهٔ «افزودن به پروتکل…» (انتخاب پروتکل/شروع ویزارد از گام ۲)، بج منبع «من/شبکه/منتخب»، و چیپ فیلتر منبع — بانک تمرین دقیقاً همان «جست‌وجو و انتخاب» دیاگرام می‌شود.

---

## ۴) ماشین حالت انتشار و بازخورد (بند ۵–۸ بریف)

**انتشار (فیلد status پروتکل + status بسته):**

| از | رویداد | به | شرط |
|---|---|---|---|
| DRAFT | انتشار=خیر (گام ۴) | PERSONAL | validateDraft خالی |
| DRAFT | انتشار=بله (گام ۴) | outbox(pending)→NETWORK | validateDraft خالی؛ بستهٔ V1 ساخته و exportable |
| PERSONAL | اشتراک بعدی | outbox(pending)→NETWORK | همان شرط |
| PERSONAL / NETWORK | ویرایش محتوا | DRAFT نسخهٔ +۱ | همیشه مجاز؛ محتوای مشترک هرگز in-place تغییر نمی‌کند |
| NETWORK(pending) | خروج بسته / لغو اشتراک | exported / PERSONAL | markExported با exportedAt |
| بستهٔ دریافتی | import | کپی محلی با originId + reviewState | تصمیم planImport؛ reviewState از متادیتا: none/center/picked |

**بازخورد (بند ۸):** draft (فقط وقتی ≥۱ جلسهٔ assignment اجرا شده — گیت UI از lastSessionNo) → sent (ضمیمهٔ بستهٔ خروجی بعدی، همان فایل اشتراک؛ بدون هیچ دادهٔ مراجع — قرارداد ShareBundle) → تولیدکننده بسته را باز می‌کند، بازخوردها را می‌بیند، «اصلاح و تکامل» را با ویرایش (نسخهٔ +۱) انجام می‌دهد → بستهٔ جدید → دریافت‌کننده در import «به‌روزرسانی» می‌بیند و مسیر copy/replace تکرار می‌شود. چرخهٔ دیاگرام (ساخت→استفاده→انتشار→دریافت→بازخورد→نسخهٔ بعد) بسته است و همهٔ حلقه‌ها آفلاین با فایلِ بسته کار می‌کنند؛ سوئیچ آینده به هم‌زمان‌سازی شبکه فقط یعنی خواندن/نوشتن همان `share_outbox` سمت سرور.

---

## ۵) هزینهٔ پیاده‌سازی و ریسک‌ها

**فایل‌های جدید:** `core/Studio.kt` (~۲۲۰ خط) · `ui/StudioScreen.kt` هاب+میزبان ویزارد (~۳۰۰) · `ui/StudioSteps.kt` چهار گام (~۳۵۰) · `ui/ProtocolDetailScreen.kt` (~۲۲۰) · `ui/StudioInbox.kt` دریافت+بازخورد (~۲۵۰) · `test/.../StudioTest.kt` (~۱۶۰). **جمع ≈ ۱۵۰۰ خط جدید.**

**فایل‌های تغییر‌یافته:** `data/Db.kt` (+۶ Entity، +۶ DAO، +MIGRATION_5_6، version=۶؛ ≈+۲۰۰) · `ui/AppNav.kt` (تب + ۴ مسیر؛ ≈+۱۵) · `ui/ExercisesScreen.kt` (دکمهٔ افزودن به پروتکل، بج منبع، چیپ فیلتر منبع؛ ≈+۴۰) · `ui/TodayScreen.kt` (چیپ «برنامهٔ پروتکل فعال» روی جلسهٔ بعدی؛ ≈+۲۰). **جمع ≈+۲۷۵.** بدون هیچ وابستگی یا کتابخانهٔ تازه.

**ریسک‌ها و پادزهر:**

1. **شلوغی نوار ۸تایی پایین‌تب** در صفحهٔ باریک → لیبل کوتاه «استودیو» و جایگاه میانه؛ اگر پذیرفته نشد، fallback: ورود استودیو از کارت بالای صفحهٔ تمرین (بدون تب جدید).
2. **مهاجرت با دادهٔ واقعی کاربران** → اولین Migration صریح پروژه است؛ تست روی دستگاه با دیتابیس v5 پرشده قبل از ادغام؛ fallback تنها برای <۵.
3. **کهنه‌شدن snapshotTitle کارت‌ها** پس از ویرایش کارت مبدأ → نوار «همگام‌سازی عنوان‌ها» در جزئیات پروتکل (یک مقایسهٔ سادهٔ عنوان).
4. **شکنندگی بستهٔ متنی** → خط سرآیند `V1`، رد بستهٔ نسخهٔ ناشناخته با پیام فارسی، تست رفت‌وبرگشت (تست ۷).
5. **فرض «شبکهٔ مراکز» بدون بک‌اند** → چرخه با فایل بسته کامل و آزمودنی است؛ اگر بعداً هم‌زمان‌سازی آمد، outbox همان قرارداد را سمت سرور می‌برد؛ import بی‌اثر به تکرار (id و version).
6. **نشت دادهٔ کودک** → encodeShareBundle هرگز studentId ندارد و تست ۷ آن را assert می‌کند؛ بازخورد فقط محتوایی است.
7. **درگ‌واندراپ در RTL** → به‌جای درگ، دکمه‌های ▲▼؛ ترتیبِ position عددی است و هیچ منطق چپ/راست ندارد.
8. **حجم state ویزارد و چرخش صفحه** → همهٔ ورودی‌ها rememberSaveable + resume از هاب؛ پیش‌نویس ویزارد همان رکورد DRAFT در Room است — مفقود شدن state یعنی از دست رفتن یک پیش‌نویسِ ذخیره‌شده، نه کاربر.
