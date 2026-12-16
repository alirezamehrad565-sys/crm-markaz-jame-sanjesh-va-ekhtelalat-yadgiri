# پیشنهاد موج ۵ — «داشبورد درمانگر» · طرح DB (زاویهٔ آمار-اول)

طراح: D-B · ادغام «داشبورد + روز کاری» در همان route «today» · Kotlin + Compose M3 + Room · آفلاین، RTL، ارقام فارسی.

**اصل طراحی:** درمانگر در ۵ ثانیه وضعیت امروز را ببیند و در ۲ لم حضور هر مراجع را ثبت کند. پس آمارِ درشت بالا می‌نشیند، فهرست پایین، و هیچ عددی بی‌عمل نیست — لمِ هر شمارنده همان زیرمجموعه را در فهرست پایین نشان می‌دهد (تعمیم الگوی «حفر» موجود در `TodayScreen.kt:63-84`). منطق تجمیع کاملاً در هستهٔ خالص `core/Dashboard.kt` می‌ماند؛ UI فقط رنگ و عدد است.

---

## ۱) معماری صفحه — از بالا به پایین (وایرفریم متنی)

یک `LazyColumn` واحد با پنج سگمنت؛ چیزی پشت `return@Column` نمی‌خوابد (رفع یافتهٔ ۴):

```
① کارت هیرو (secondaryContainer، گوشهٔ گرد ۲۴dp)
   ├ تیتر تاریخ: «سه‌شنبه ۲۴ آذر ۱۴۰۵» — Jalali.jalaliFullLabel
   ├ سطر جمله‌ای آمار: «۶ جلسهٔ امروز · ۳ حاضر · ۱ بدون وضعیت»
   ├ جلسهٔ بعدی: «۱۴:۳۰ — سارا محمدی · مداخلهٔ فردی» (لم → اسکرول به کارتش)
   └ ردیف اکشن سریع: [نوبت تازه]  [مراجع تازه]  ← بند ۳
② نوار شمارنده‌ها — Row با وزن مساوی، پنج ستون روی surfaceVariant
   │  همه    حاضر   تأخیر   غایب   بی‌حضور
   │   ۶      ۳       ۱       ۱       ۱        ← عدد با displaySmall فارسی درشت
   └ ستون فعال = background تُنال + آیکن check؛ لم = تغییر فیلتر فهرست
③ کارت «نگاه هفتگی» (surfaceVariant)
   ├ هفت نوار عمودی Box ساده (بدون کتابخانهٔ چارت) — شنبه … جمعه، نوار امروز تُنال پررنگ
   │   ارتفاع نوار ∝ تعداد جلسهٔ روز (max=بلندترین روز؛ حداقل ۴dp تا صفر نامرئی نشود)
   │   زیر هر نوار: برچسب روز از Jalali.WEEKDAY_NAMES_FA + عدد faDigits
   └ سطر نرخ: «نرخ حضور هفته: ۸۲٪ — از ۲۲ جلسهٔ تعیین‌شده» (headlineSmall)
④ فهرست روز — تیتر + چیپ فیلتر فعالِ بسته‌شدنی؛ هر کارت:
   │  ۱۴:۳۰ | سارا محمدی · مداخلهٔ فردی | مدت ۴۵ دقیقه
   │  [حاضر | تأخیر | غایب]  ← سگمنت سه‌حالته M3 با حالت انتخاب‌شده (بند ۴)
   └ کارتِ بی‌وضعیتِ گذشته: نشان «⚠ زمانش گذشته» + outline error
⑤ حالت خالی (دو لایه):
   ├ روز خالی: آیکن + «امروز جلسه‌ای نچیده‌اید» + [نوبت تازه]
   └ فیلتر بی‌نتیجه: «در این دسته جلسه‌ای نیست» + [همهٔ امروز]  ← بدون return@Column
```

جریان داده: همان دو `observeAll()` موجود (AppointmentDao/StudentDao — `Db.kt:150,189`) با `collectAsState`؛ هیچ DAO و مهاجرت تازه‌ای لازم نیست. لیست خام به `Dashboard.*` می‌رود و خروجیِ آماری با `remember(todayYmd)` کش می‌شود.

## ۲) هستهٔ خالص `core/Dashboard.kt` — امضاها

Object بی‌وابستگی اندروید (فقط `java.time.Instant` + `Jalali`/`Schedule` از همان core) — قابل تست JVM مثل `Schedule`:

```kotlin
object Dashboard {
    /** مدل ورودیِ خالص — UI از AppointmentEntity به این مپ می‌کند */
    data class ApptLite(val id: String, val studentId: String, val startAt: String,
                        val endAt: String, val status: String, val attendance: String)

    data class DaySummary(val total: Int, val present: Int, val late: Int,
                          val absent: Int, val pending: Int, val minutes: Int)

    data class WeekBar(val ymd: String, val weekdayIdx: Int, val label: String,
                       val count: Int, val isToday: Boolean)

    /** parse امن — ISO خراب null می‌دهد تا UI «—» بگذارد (الگوی runCatching موجود) */
    fun startMsOf(isoUtc: String): Long?
    fun endMsOf(isoUtc: String): Long?
    /** ساعت تهران «HH:MM» — پایه‌ی نمایش faDigits در UI */
    fun tehranTimeLabel(startMs: Long): String

    /** خلاصهٔ یک روز تهران — فقط scheduled (لغوشده حذف، مثل TodayScreen.kt:50) */
    fun daySummary(appts: List<ApptLite>, ymd: String): DaySummary

    /** زودترین pendingِ آینده — همان قرارداد جلسهٔ بعدی فعلی */
    fun nextSessionOf(appts: List<ApptLite>, nowMs: Long): ApptLite?

    /** ۷ روزِ منتهی به امروز (شنبه‌مبنا نیست — پنجرهٔ غلتان ۷روزه) با برچسب فارسی */
    fun weekBars(appts: List<ApptLite>, nowMs: Long): List<WeekBar>

    /** نرخ حضور = (present+late)/تعیین‌شده؛ بدون تعیین‌شده → null (نه صفر دروغین) */
    fun attendanceRate(appts: List<ApptLite>): Double?

    /** idهای pending که endAt شان گذشته — برای نشان «⚠ زمانش گذشته» */
    fun sweepOverdue(appts: List<ApptLite>, nowMs: Long): List<String>

    /** سطر جمله‌ای کارت هیرو — با faDigits، آمادهٔ نمایش */
    fun heroLine(summary: DaySummary): String
}
```

پنجرهٔ هر روز داخل `weekBars`/`daySummary` با `Schedule.tehranMinuteWindow(ymd, 0, 1440)` حساب می‌شود (همان مرزِ «شامل آغاز، بدون پایان») و `ymd` از `Jalali.tehranTodayYmd(nowMs)`.

**۸ تست مشخص (`DashboardTest.kt` — JVM، بدون Robolectric):**

| # | تست | دعاوی |
|---|-----|-------|
| ۱ | `daySummary` شمارش درست + حذف `cancelled` و جلسهٔ خارج پنجرهٔ تهران | نوبتِ ۰۰:۳۰ تهرانِ فردا داخلِ شمارشِ امروز نمی‌آید |
| ۲ | مرز پنجره: `startAt == آغاز روز` داخل، `== پایان روز` بیرون | قرارداد هم‌سان با `TodayScreen.kt:50` |
| ۳ | `daySummary` با همهٔ pending → در heroLine عبارت «بدون وضعیت» و rate بی‌اثر | |
| ۴ | `nextSessionOf` زودترین pending آینده؛ past و حاضر/غایب نادیده | |
| ۵ | `weekBars` دقیقاً ۷ عضو، آخرین `isToday`، برچسب = `WEEKDAY_NAMES_FA[iranianWeekdayOfYmd]` | |
| ۶ | `attendanceRate`: pending/cancelled کنار گذاشته می‌شوند؛ صفرِ تعیین‌شده → `null` | ۱۸/۲۲ → ۰٫۸۱۸… |
| ۷ | `sweepOverdue` فقط pendingِ `endAt < now`؛ pendingِ آینده و لغوشده بیرون | |
| ۸ | `tehranTimeLabel` روی مرز افست: `17:30Z` → `۲۱:۰۰` (قابل نمایش با faDigits) | |

## ۳) اکشن‌های سریع + رفع بگ `take(4)`

**اکشن سریع با ناوبریِ پارامتردار (گزینهٔ مجازِ بریف، بدون کپی فرم):**
- در `AppNav.kt` دو route به شکل optional-query تعریف می‌شود: `calendar?add={add}` و `students?add={add}` با `NavArgument` پیش‌فرض «0» — الگوی استاندارد navigation-compose، بدون وابستگی تازه.
- دکمه‌های کارت هیرو `navController.navigate("calendar?add=1")` و `("students?add=1")` را می‌زنند (متد navigate از Composable فعلی به AppNav پاس می‌شود؛ حفظ رفتار `popUpTo("today")`).
- در `CalendarScreen`/`StudentsScreen` یک `LaunchedEffect(autoAdd)` فلگ را «یک‌بار مصرف» می‌کند: دیالوگ موجود باز و فلگ صفر می‌شود — با بازگشت/چرخش صفحه دوباره باز نمی‌شود.
- حالت خالی روز (سگمنت ۵) هم همین دو CTA را دارد تا یافتهٔ ۴ واقعاً حل شود.

**رفع `take(4)` (شاهد: `CalendarScreen.kt:194`):**
- کامپوزابل مشترک `ui/StudentPicker.kt` → `StudentPickerField(all: List<StudentEntity>, selectedId: String?, onSelect: (String) -> Unit)`:
  `ExposedDropdownMenuBox` با `OutlinedTextField` جست‌وجو (فیلتر `fullName.contains`) + `LazyColumn(maxHeight = 220.dp)` روی **همهٔ** مراجع؛ هر سطر نام + تخصصِ نیاز ویژه؛ انتخاب، منو را می‌بندد.
- جایگزین مستقیم بلوک `students.take(4).forEach` در دیالوگ نوبت؛ فردا در هر دیالوگ دیگری هم قابل استفاده است.
- شاخهٔ «اول مراجع را تعریف کنید» (`CalendarScreen.kt:188-190`) دکمهٔ «رفتن به مراجع» می‌گیرد.
- تایپ‌ها هم بی‌کوتاهی: دو `Row` موجود `take(3)+drop(3)` پنج‌تای کامل را نشان می‌دهند — دست نمی‌خوریم.

## ۴) رفتار حضور/غیاب — سگمنت + undo

- **کنترل:** در هر کارت `SingleChoiceSegmentedButtonRow` با سه `SegmentedButton` (حاضر/تأخیر/غایب)، هرکدام `Modifier.weight(1f)`؛ `selected = appt.attendance == key` — حالتِ انتخاب‌شده روی خود کارت دیده می‌شود (رفع یافتهٔ ۲؛ جای سه TextButton بی‌حالتهٔ `TodayScreen.kt:146-149`).
- **pending:** هیچ سگمنتی انتخاب نیست؛ کارتِ `pending` با لبهٔ نقطه‌چین neutral متمایز است.
- **ثبت:** همان مسیر فعلی `upsert(appt.copy(attendance = status, updatedAt = todayYmd))` (`TodayScreen.kt:119`) — هیچ تغییر Room.
- **جلوگیری از خطا:** لمِ سگمنتِ ازقبل‌انتخاب‌شده = no-op (بدون upsert)؛ یعنی «دوبار زدن» وضعیت را خراب نمی‌کند. سگمنتِ کارتِ لغوشده غیرفعال است.
- **بازخورد + undo:** `SnackbarHost` در Scaffold صفحه؛ پس از هر ثبت: «“حاضر” ثبت شد — سارا محمدی» با اکشن «برگشت» که مقدار قبلی را دوباره upsert می‌کند (`appt.copy(attendance = old)`). فقط آخرین تغییر قابل برگشت است (یک `var pendingUndo: Pair<Appt, String>?`).
- **رنگ وضعیت:** لبهٔ کارت — حاضر: primaryContainer، تأخیر: tertiaryContainer، غایب: errorContainer؛ نشان «⚠ زمانش گذشته» برای خروجی `sweepOverdue` (pending + endAt گذشته) با outline error.
- خطِ «وضعیت: …» حذف می‌شود — وضعیت حالا خودش شکل است، متن تکراری نیست.

## ۵) هزینهٔ پیاده‌سازی و ریسک

**فایل‌های جدید:** `core/Dashboard.kt` (~۱۳۰ خط) · `core/DashboardTest.kt` (۸ تست) · `ui/StudentPicker.kt` (~۶۰) · `ui/DashboardWidgets.kt` (~۱۸۰: HeroCard، CounterBar، WeekGlance).
**فایل‌های تغییر:** `TodayScreen.kt` بازنویسی کامل (~۲۶۰) · `AppNav.kt` دو route پارامتردار (~۱۲ خط) · `CalendarScreen.kt` جایگزینی انتخابگر + فلگ add (~۳۰) · `StudentsScreen.kt` فلگ add (~۱۰).
**دست‌نخورده:** Entityها/DAOها/نسخهٔ Room (۶) — بدون مهاجرت؛ بدون وابستگی جدید؛ tab و route «today» سرجایش (بریف بند قید ۲). برآورد: ۲ روز کاری — نیم‌روز هسته+تست، یک روز UI، نیم‌روز ناوبری/انتخابگر/undo.

| ریسک | کاهش |
|------|------|
| پارس ISO خراب در تجمیع‌ها → کرش | `startMsOf/endMsOf` با runCatching → null؛ UI «—» |
| هفت پنجرهٔ روز در هر recompose | `remember(nowMs)`؛ محاسبه ≈ ۱۴ پارس Instant — ناچیز |
| سگمنت در صفحهٔ باریک | وزن مساوی + `labelMedium`؛ تست روی ۳۶۰dp |
| نوارهای صفرِ نگاه هفتگی نامرئی | حداقل ارتفاع ۴dp + عدد زیر نوار |
| بازشدن دوبارهٔ دیالوگ با add=1 پس از برگشت | فلگ یک‌بارمصرف در LaunchedEffect |
| ترتیب RTL نوار شمارنده‌ها | Compose با locale فارسی خودش راست‌چین می‌چیند؛ اسکرین‌شات مقایسه در داوری |

**هم‌خوانی با داوری:** رفع هر شش یافتهٔ نقد (۱←بند۳، ۲ و ۳←بند۴، ۴←سگمنت ۵، ۵←سگمنت‌های ۲ و ۳، ۶ خارج از دامنهٔ این ماژول ولی در ریسک دیده‌شده)؛ منطق خالص + تست JVM؛ M3 با دارایی‌های موجود؛ همهٔ ارقام با `Jalali.faDigits` و صفر تاریخ میلادی در UI.
