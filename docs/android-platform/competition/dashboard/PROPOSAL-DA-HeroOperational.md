# پیشنهاد موج ۵ — «داشبورد درمانگر» (ادغام داشبورد + روز کاری)

**طراح D-A — زاویهٔ «هیرو-اپراتیو»**: داشبوردی که ابزار کار است، نه فقط گزارش. کارت هیروی «جلسهٔ بعدی» بزرگ با ثبت حضور درجا؛ فهرست روز با سگمنت حضور؛ همهٔ لم‌ها ≥۴۸dp و در نیمهٔ پایین برای استفادهٔ یک‌دستی بین دو جلسه. Material 3 خالص (سطح tonal، سگمنت، تایپ درشت، Icons.Default) — صفر وابستگی جدید.

---

## ۱) معماری صفحه — بخش‌ها از بالا به پایین

نوبت‌نویسی: تب و route «today» ثابت می‌ماند (AppNav.kt:64) و `TodayScreen` کامل بازنویسی می‌شود. ساختار داخل Scaffold (برای snackbar بخش ۴):

```text
┌ Scaffold(snackbarHost =_undoHost) ─────────────────────────┐
│ سربرگ: «امروز — سه‌شنبه ۲۴ آذر ۱۴۰۵»  (jalaliFullLabel)     │
│         زیرآن: «۶ نوبت · ۲۳۰ دقیقه بار کاری» (faDigits)     │
│                                                            │
│ ╔═ HERO (primaryContainer, tonalElevation=3, radius بزرگ) ╗ │
│ ║ «جلسهٔ بعدی» + چیپ زمان «تا شروع: ۱۲ دقیقه»               ║ │
│ ║ نام مراجع — headlineMedium                                ║ │
│ ║ نوع جلسه + ساعت شروع (۰۹:۳۰) — bodyLarge                  ║ │
│ ║ ┌ سگمنت حضور درجا: (✔ حاضر │! تأخیر │✖ غایب) ┐           ║ │
│ ╚══ لم = ثبت فوری + snackbar با «بازگردانی» ══════════════╝ │
│                                                            │
│ نوار آمار: ۴ کاشی قابل‌لم = فیلتر (حاضر۲ | تأخیر۱ |          │
│            غایب۱ | بی‌حضور۲) — انتخاب‌شده با tonal پررنگ     │
│ بنر sweep (فقط اگر هست): «۲ جلسهٔ گذشته بی‌ثبت‌ماند» → لم     │
│            هر آیتم = پرش به کارتش در فهرست                 │
│ فهرست روز LazyColumn: کارت هر جلسه با سگمنت ۳تایی ۴۸dp     │
│            + نوار وضعیت رنگی لبهٔ کارت (آبی/نارنجی/قرمز)    │
│                                                            │
│ حالت خالی: کارت tonal با ۲ دکمهٔ پرشده: «نوبت تازه» و        │
│            «تعریف مراجع» — جایگزین return@Column امروزی     │
│ ردیف اکشن سریع (همیشه، بالای فهرست): +نوبت | +مراجع        │
└────────────────────────────────────────────────────────────┘
```

تصمیم‌های چیدمان برای کار یک‌دستی:
- **هیرو فقط یک کارت است و همه‌چیز روی آن**: درمانگر بین دو جلسه فقط همان را می‌بیند؛ ثبت حضورِ جلسهٔ بعد بدون پیمایش، با یک لم. اگر جلسهٔ بعدی نداشته باشد، هیرو به «آخرین جلسهٔ امروز» با وضعیتش تبدیل می‌شود و اگر اصلاً نوبتی نیست، هیرو جای خود را به حالت خالی CTA می‌دهد — صفحه هرگز یک جملهٔ خالی نمی‌ماند (رفع نقد ۴؛ TodayScreen.kt:109-110).
- چیپ‌های حفرِ فعلی (TodayScreen.kt:63-84) با «نوار آمار» یکپارچه می‌شوند: همان حفر، ولی کاشی درشت با تایپ `headlineSmall` و ارقام فارسی — نقد ۵ (نبود تصویر آماری) با «۲۳۰ دقیقه بار کاری» و نرخ حضور هفته در همین نوار پاسخ می‌شود.
- ساعات با `Dashboard.faTimeLabel` (بخش ۲) فارسی می‌شوند؛ منطق تکراری Instant.parse فعلی (TodayScreen.kt:95-96 و 131-132) حذف می‌شود.

## ۲) هستهٔ خالص `core/Dashboard.kt` — امضاها و تست‌ها

object بی‌وابستگی اندروید (الگوی Schedule.kt)؛ ورودی/خروجی با مدل‌های خالص یا string ISO — قابل تست JVM:

```kotlin
object Dashboard {
    data class ApptRef(val id: String, val studentId: String, val sessionType: String,
        val startAt: String, val endAt: String, val durationMin: Int,
        val status: String, val attendance: String)   // از AppointmentEntity نگاشت می‌شود

    data class DaySummary(val total: Int, val present: Int, val late: Int, val absent: Int,
        val pending: Int, val bookedMin: Int, val ratePct: Int)

    data class Hero(val appt: ApptRef?, val minutesUntil: Long?, val timingLabel: String,
        val phase: Phase)   // Phase = Soon | InProgress | PastPending | None

    data class StalePending(val appt: ApptRef, val endedMinutesAgo: Long)

    fun daySummary(appts: List<ApptRef>): DaySummary            // cancelled کنار می‌رود
    fun ratePctOf(s: DaySummary): Int                           // (present+late)/ثبت‌شده‌ها
    fun nextSessionOf(appts: List<ApptRef>, nowMs: Long): ApptRef? // زودترین pending امروز، start>=now
    fun heroOf(appts: List<ApptRef>, nowMs: Long, graceMin: Long = 30L): Hero
    fun stalePendingOf(appts: List<ApptRef>, nowMs: Long, graceMin: Long = 30L): List<StalePending>
    fun faTimeLabel(isoUtc: String): String                     // «۰۹:۳۰» با TEHRAN_OFFSET_MS
    fun weekLoad(appts: List<ApptRef>, todayYmd: String): List<Pair<String, Int>> // شنبه..جمعه، دقیقه
}
```

- `heroOf` تلفیق nextSession و phase است: start تا end+grace = InProgress («در جریان»)، قبل شروع = Soon («تا شروع: N دقیقه»)، بعدِ end+grace ولی هنوز pending = PastPending — همین‌ها خوراک بنر sweep هستند. grace پیش‌فرض ۳۰ دقیقه (انعطاف جلسه‌های درازشده).
- `ratePctOf`: مخرج فقط جلسات با وضعیت قطعی (present+late+absent)؛ pending شمارنده است نه مخرج — تا نرخ با ثبت تدریجی افت نکند.
- `faTimeLabel` همان محاسبهٔ تهران + faDigits را یک‌جا می‌کند (رفع تکرار خطوط 95-96 و 131-132 امروز).

۸ تست مشخص (`DashboardTest.kt` — JVM خالص، بدون Robolectric):
1. `daySummary` با ۶ نوبت (۳ حاضر، ۱ تأخیر، ۱ غایب، ۱ pending) + ۱ لغوشده → total=6 و bookedMin = مجموع دقیقه‌های غیرلغو؛ لغوشده در هیچ سبدی نیست.
2. `ratePctOf` با (حاضر=۲، تأخیر=۱، غایب=۱) → ۷۵؛ با pending بیشتر نرخ ثابت می‌ماند.
3. `nextSessionOf` از سه نوبت pending (۱۲:۰۰، ۱۵:۰۰، ۱۷:۰۰) و now=۱۳:۰۰ → همان ۱۵:۰۰؛ نوبت حاضرشدهٔ ۱۲:۰۰ انتخاب نمی‌شود.
4. `nextSessionOf` وقتی همهٔ نوبت‌ها گذشته یا حاضر شده‌اند → null (هیرو به PastPending/حالت خالی می‌رود).
5. `heroOf` سه فاز: start−۱۲دقیقه → Soon با label «تا شروع: ۱۲ دقیقه»؛ بین start و end → InProgress؛ end+۴۵دقیقه با pending → PastPending.
6. `stalePendingOf` نوبتِ end+grace گذشتهٔ pending را برمی‌گرداند و نوبت آینده یا ثبت‌شده را نه؛ مرز دقیق grace (دقیقاً grace) شامل نمی‌شود.
7. `faTimeLabel("2025-12-15T06:00:00Z")` → «۰۹:۳۰» (افست ۲۱۰ دقیقه + ارقام فارسی)؛ ورودی خراب → «—» و نه exception.
8. `weekLoad` هفتهٔ شنبه‌محور: نوبت‌های پخش‌شده در ۶ روز به روز درست می‌روند و جمع دقیقه‌ها با مجموع کل برابر است.

## ۳) اکشن‌های سریع + رفع بگ take(4)

**«+مراجع»**: ناوبری با پارامتر خودکار-بازکردن — `navController.navigate("students?add=1")`. در AppNav دو خط تغییر: `composable("students?add={add}", arguments = listOf(navArgument("add") { defaultValue = "0" }))` و پاس‌دادن `autoAdd = add == "1"` به `StudentsScreen` که در `LaunchedEffect(autoAdd)` مقدار موجود `showAdd = true` می‌کند — فرم ویزارد موجود (StudentsScreen.kt:56) بازاستفاده می‌شود، بدون کپی (AppNav.kt:66).

**«+نوبت تازه»**: دیالوگ درجا روی داشبورد. `AddAppointmentDialog` امروز `private` داخل CalendarScreen.kt است؛ به `ui/AppointmentDialogs.kt` منتقل می‌شود (پارامترها همین امضای فعلی) و هم تقویم هم داشبورد همان را صدا می‌زنند — داشبورد `jalaliDay` را از `Jalali.tehranTodayJalali()` می‌دهد و تعارض با همان `Schedule.findOverlaps` چک می‌شود. صفر کپی‌کردن فرم.

**رفع take(4)** (CalendarScreen.kt:194): ردیف چهار دکمهٔ مراجع حذف و به انتخابگر قابل‌جست‌وجوی مشترک تبدیل می‌شود — `ui/StudentPickerDialog.kt`: `OutlinedTextField` جست‌وجو (فیلتر روی fullName، حروف آغازین) + `LazyColumn` همهٔ مراجع با ردیف انتخاب (`FilterChip` نقش radio). حداقل لم ۴۸dp ردیف. در هر دو جای استفاده (دیالوگ نوبت + هیرو اگر لازم شود) همان یک انتخابگر. هزینه: یک فایل جدید ~۸۰ خط؛ تست JVM برای تابع فیلتر خالص `StudentPicker.filter(students, query)` در همان DashboardTest.

**بونوس هم‌مسیر**: لغو نوبت در تقویم امروز بدون تأیید است (CalendarScreen.kt:138-143) — چون دیالوگ‌ها مشترک می‌شوند، یک `AlertDialog` تأیید کوچک هم اضافه می‌شود (نقد ۶، ~۱۵ خط).

## ۴) رفتار حضور/غیاب — سگمنت، بازخورد، undo

- **کنترل**: `SingleChoiceSegmentedButtonRow` متریال۳ (کتابخانهٔ موجود) با ۳ سگمنت «حاضر/تأخیر/غایب» + Icons.Default.Check / Schedule / Close؛ ارتفاع ۴۸dp، وزن مساوی. سگمنتِ وضعیت فعلی انتخاب‌شده و پررنگ (`secondaryContainer`) — وضعیت روی کارت دیده می‌شود، نه فقط در خط «وضعیت: …» پایین (رفع نقد ۲؛ TodayScreen.kt:146-153).
- **ثبت**: همان مسیر فعلی — `upsert(appt.copy(attendance = x, updatedAt = tehranTodayYmd()))` (TodayScreen.kt:118-120)؛ روی هیرو هم دقیقاً همین است. لم سگمنتِ هم‌ارزشِ وضعیت فعلی = بدون اثر (idempotent) تا لم‌های اشتباهِ دوم داده را تغییر ندهند.
- **بازخورد + undo**: Scaffold-snackbar ۵ ثانیه‌ای: «حضور «حاضر» برای ساعت ۰۹:۳۰ ثبت شد — بازگردانی». مقادیر قبلی در یک `remember { mutableStateMapOf<String, String>() }` نگه داشته و با دکمهٔ بازگردانی همان copy برعکس می‌شود؛ چون Room آپسرت است، undo بدون کوئری اضافه امن است.
- **جلوگیری از خطا**: (الف) بنر sweep جلسات `PastPending` را بالای فهرست یادآوری می‌کند تا حضور فراموش‌شده بی‌جواب نماند؛ (ب) ثبت attendance پیش از شروع مجاز است ولی چیپِ سگمنت هیرو تا رسیدن فاز InProgress حالت `enabled=true` با نشانهٔ زمان می‌ماند و برچسب هیرو پس از ثبت، «جلسهٔ بعدی» → «ثبت شد ✓» می‌شود تا درمانگر دو بار ثبت نکند؛ (ج) لغو هرگز از کارت حضور انجام نمی‌شود (فقط در تقویم با تأیید) — دو مفهومِ لغو و غیاب از هم جدا می‌مانند، هم‌قرانداد `ATTENDANCE_LABELS_FA` (Schedule.kt:30-33).

## ۵) هزینهٔ پیاده‌سازی و ریسک

| فایل | وضعیت | حجم تقریبی |
| --- | --- | --- |
| `core/Dashboard.kt` | جدید | ~۱۱۰ خط |
| `core/DashboardTest.kt` (JVM) | جدید | ~۱۶۰ خط (۸ تست + فیلتر انتخابگر) |
| `ui/TodayScreen.kt` | بازنویسی | ~۲۱۰ خط (هیرو + نوار آمار + بنر + فهرست سگمنتی) |
| `ui/AppointmentDialogs.kt` | جدید (انتقال از CalendarScreen) | ~۱۱۰ خط |
| `ui/StudentPickerDialog.kt` | جدید | ~۸۰ خط |
| `ui/CalendarScreen.kt` | حذف دیالوگ داخلی + تأیید لغو | ‎−۶۰/+۲۰ |
| `ui/StudentsScreen.kt` | پارامتر autoAdd | ~+۶ |
| `ui/AppNav.kt` | route با آرگومان | ~+۸ |

جمع تغییر ~۷۵۰ خط، بدون کتابخانهٔ جدید، بدون تغییر اسکیمای Room (نسخهٔ ۶ دست‌نخورده — همهٔ منطق روی فیلدهای موجود attendance/status/startAt).

ریسک‌ها و پادزهر:
1. `SegmentedButton` به نسخهٔ material3 ≥۱٫۱ نیاز دارد؛ اگر نسخهٔ پروژه کهنه باشد، fallback همان سه `FilterChip` درشت با انتخاب tonal است — امضای core دست‌نخورده می‌ماند. در شروع پیاده‌سازی نسخهٔ catalog چک می‌شود.
2. منطق فاز/زمان وابسته به `System.currentTimeMillis` است؛ برای تست‌پذیری همهٔ توابع core زمان را پارامتر می‌گیرند (nowMs) — همان الگوی `todayGregorianTehran(nowMs)` در Jalali.kt:133.
3. ناوبری با آرگومان: اگر رفرش state تب مراجع بعد از بازشدن خودکار مشکل بسازد، جایگزین کم‌ریسک دیالوگ درجای مراجع با بازاستفاده از همان فرم است؛ هر دو مسیر در بریف مجاز است.
4. Auto-ثبت حضور انجام نمی‌شود (فقط یادآوری) — تصمیم عمدی برای دادهٔ بالینی واقعی؛ sweep فقط پیشنهاد می‌دهد، همیشه درمانگر لم می‌کند.

**مطابقت با ربریک**: هر ۶ یافتهٔ نقد جایی صریح حل شده (take(4)§۳، بازخورد حضور§۱و§۴، CTA§۱و§۳، حالت خالی§۱، آمار§۱، ریسک تقویم§۳)، قیود فنی رعایت شده و هستهٔ خالص + تست JVM با الگوی موج قبلی هم‌خوان است.
