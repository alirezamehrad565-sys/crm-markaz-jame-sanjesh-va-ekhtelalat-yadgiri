# پیشنهاد D-C — «جریان-کلینیکال»: داشبورد به‌مثابهٔ چرخهٔ روز درمانگر

**طراح:** D-C · **ماژول:** ادغام «داشبورد + روز کاری» در تب `today` · **قرارداد:** بریف موج ۵ (DASHBOARD-BRIEF.md)
**ایدهٔ مرکزی:** درمانگر روزش سه پرده دارد — **صبح** (چیدن امروز)، **میانهٔ روز** (جلسهٔ بعدی + حضور درجا)، **جمع‌بندی** (بستن روز). داشبورد با تابع خالص `dayPhaseOf` فاز روز را می‌فهمد و هر پرده را با همان دادهٔ Room می‌سازد؛ هیچ صفحهٔ جدیدی اضافه نمی‌شود، `TodayScreen` بازنویسی می‌شود.

---

## ۱) معماری صفحه (بالا به پایین)

```
┌─ سه‌شنبه ۲۴ آذر ۱۴۰۵ (titleLarge، جلالی) ─ [مراجع تازه] [نوبت تازه] ─┐
│ ╔═ کارت هیرو (primaryContainer) ════════════════════════════════════╗ │
│ ║ میانهٔ روز · جلسهٔ بعدی — ۰۹:۴۵ (displaySmall)  «۲۵ دقیقه مانده»   ║ │
│ ║ سارا محمدی — مداخلهٔ فردی · در جریان = چیپ زندهٔ ONGOING            ║ │
│ ║ [حاضر | تأخیر | غایب] ← سگمنت حضور درجا روی خود هیرو               ║ │
│ ╚═══════════════════════════════════════════════════════════════════╝ │
│ [امروز ۶] [حاضر ۲] [نرخ ۶۷٪] [بار ۴:۱۵] ← ۴ کاشی tonal؛ لم = حفر      │
│ ── صبح · چیدن روز (labelLarge + آیکون) ──                             │
│ ▸ کارت نوبت ۰۸:۰۰ — سگمنت + پس‌زمینهٔ رنگی وضعیت                       │
│ ▸ کارت نوبت ۰۹:۴۵ …                                                  │
│ ── جمع‌بندی روز (وقتی WRAPUP یا آیتم دارد) ──                         │
│ ▸ فراموش‌شده: ۱۰:۳۰ علی رضایی → [حاضر][غایب] درجا (sweep)             │
│ ▸ یادآوری پیگیری: ۲ مراجعِ امروز در مرحلهٔ «پیگیری» (CaseFlow)         │
│ ▸ نرخ حضور ۶۷٪ · ۳ جلسهٔ بی‌حضور مانده                                 │
└──────────────────────────────────────────────────────────────────────┘
حالت خالی — ویزارد سه‌قدمی (به‌جای return@Column):
 گام ۱ «اول پرونده بساز» → CTA [تعریف مراجع] (students?add=1)
 گام ۲ «امروز را بچین»  → CTA [نوبت تازه] (دیالوگ درجا) + لینک «از تقویم»
 گام ۳ «در جلسه حاضر بزن» → یک‌خط راهنما با نمونهٔ سگمنت
```

- **فازها:** `MORNING` (قبل از شروع اولین جلسه) → هیرو «امروز را بچین/اولین جلسه»؛ `MIDDAY` → هیرو جلسهٔ بعدی/در جریان با حضور درجا؛ `WRAPUP` (پس از پایان آخرین جلسه) → هیرو جمع‌بندی با نرخ حضور درشت. بخش «صبح» همیشه فهرست روز را دارد؛ بخش «جمع‌بندی» فقط با محتوا ظاهر می‌شود — رفع نقص `TodayScreen.kt:109-110`.
- **نوار آمار** (نقد ۵): کاشی‌ها از `daySummary`؛ لم کاشیِ حاضر/تأخیر/غایب همان فیلتر حفرِ فعلی (`TodayScreen.kt:63-84`) را نگه می‌دارد اما به شکل کاشی درشت با ارقام فارسی.
- **M3:** سطوح tonal (`surfaceContainerHighest`/`primaryContainer`)، SegmentedButton، ExtendedFAB کوچک برای اکشن‌ها، تایپ درشت `displaySmall` برای ساعت؛ آیکون‌های پایهٔ `material-icons-core` (Check/Close/Schedule/PersonAdd/EventAvailable). همهٔ ارقام با `Jalali.faDigits`؛ هیچ تاریخ میلادی در UI.

## ۲) هستهٔ خالص `core/Dashboard.kt`

الگوی `Stats.kt` (ورودی سبک + `nowMs` تزریقی، بدون وابستگی به Room/اندروید — UI موجودیت‌ها را مپ می‌کند). پنجرهٔ روز از `Schedule.tehranMinuteWindow` استفاده می‌کند تا «منطق خالص در core» یک‌جا بماند:

```kotlin
package ir.sdt144.center.therapist.core

/** مغز خالص داشبورد «جریان-کلینیکال» — تست‌پذیر JVM؛ nowMs تزریقی (الگوی Stats.kt). */
object Dashboard {
    data class Appt(val id: String, val studentId: String, val startMs: Long, val endMs: Long,
                    val durationMin: Int, val status: String, val attendance: String)
    data class ClientRef(val id: String, val fullName: String, val caseStage: String)

    enum class Phase { MORNING, MIDDAY, WRAPUP }
    enum class SessionPhase { UPCOMING, ONGOING, DONE }
    data class DaySummary(val total: Int, val present: Int, val late: Int, val absent: Int,
                          val pending: Int, val settled: Int, val attendanceRatePct: Int, val workloadMin: Int)
    data class SweepItem(val apptId: String, val studentId: String, val startMs: Long)
    data class FollowupNudge(val studentId: String, val fullName: String, val stageKey: String)
    data class Onboarding(val step: Int) // ۱=تعریف مراجع، ۲=چیدن نوبت، ۳=آماده

    /** نوبت‌های فعال امروز (فیلتر پنجرهٔ تهران + حذف لغوشده) مرتب بر زمان */
    fun dayApptsOf(all: List<Appt>, ymd: String): List<Appt>
    /** شمارش‌ها + نرخ حضور = (حاضر+تأخیر)×۱۰۰÷تسویه‌شده (صفر اگر تسویه‌شده صفر) + بار کاری */
    fun daySummary(appts: List<Appt>): DaySummary
    fun sessionPhaseOf(appt: Appt, nowMs: Long): SessionPhase
    fun dayPhaseOf(appts: List<Appt>, nowMs: Long): Phase
    /** اولین pending آینده؛ اگر جلسه‌ای در جریان باشد همان مقدم است */
    fun nextSessionOf(appts: List<Appt>, nowMs: Long): Appt?
    /** جلسات گذشتهٔ بی‌حضور (endMs ≤ now و attendance=pending) — قلمرو جمع‌بندی */
    fun attendanceSweep(appts: List<Appt>, nowMs: Long): List<SweepItem>
    /** مراجعِ امروزِ حاضر/تأخیر در مرحلهٔ followup — یادآوری CaseFlow، بدون تکرار */
    fun followupNudges(appts: List<Appt>, clients: List<ClientRef>): List<FollowupNudge>
    fun onboardingOf(clientCount: Int, todayCount: Int): Onboarding
    /** «۰۹:۴۵» — یک‌جا کردن منطق تکراری TodayScreen.kt:95-97 و 131-132؛ نامعتبر → «—» */
    fun clockLabelOf(isoUtc: String): String
}
```

**۸ تست (فایل جدید `core/DashboardTest.kt`، JVM):**

1. `dayApptsOf keeps only active appointments of the day` — سه نوبت (دیروز، امروز، امروزِ لغوشده) → فقط امروزِ فعال، مرتب.
2. `daySummary counts settled and attendance rate` — حاضر+تأخیر+غایب+pending → نرخ ۶۶، settled=۳، workloadMin=مجموع مدت.
3. `nextSessionOf prefers ongoing then earliest upcoming` — در جریان مقدم بر آیندهٔ زودتر؛ لغوشده/حاضرخورده نادیده.
4. `sessionPhaseOf boundaries` — دقیقاً روی شروع=ONGOING، دقیقاً روی پایان=DONE، قبلش=UPCOMING.
5. `dayPhaseOf morning midday wrapup` — قبل از اولین شروع، بین جلسات، بعد از آخرین پایان.
6. `attendanceSweep lists only past pendings` — گذشتهٔ pending داخل؛ آیندهٔ pending و لغوشده بیرون.
7. `followupNudges only followup-stage clients seen today` — مرجع followup با حضور امروز داخل؛ مرجع protocol با حضور بیرون؛ مرجع تکراری یک‌بار.
8. `onboarding steps and clock label` — بدون مراجع→۱؛ مراجع بدون نوبت→۲؛ کامل→۳؛ و `clockLabelOf("2026-12-16T05:45:00Z") == "۰۹:۱۵"`.

## ۳) اکشن‌های سریع + رفع بگ take(4)

- **«مراجع تازه»** → ناوبری با پارامتر خودکار-بازکردن (گزینهٔ مجاز بریف): `navController.navigate("students?add=1")`. در `AppNav.kt:66` روت به `students?add={add}` با `navArgument` پیش‌فرض "0" تغییر می‌کند و `StudentsScreen(container, autoAdd)` گرفته، `showAdd` را با `autoAdd` آغاز می‌کند (`StudentsScreen.kt:56`). فرم `AddStudentDialog` دست‌نخورده می‌ماند — بدون کپی. برای برجسته‌شدن تب، مقایسهٔ `AppNav.kt:44` به `currentRoute.substringBefore('?')` تغییر می‌کند.
- **«نوبت تازه»** → دیالوگ درجا روی داشبورد: `AddAppointmentDialog` از `CalendarScreen.kt:169-259` استخراج و به فایل مشترک `ui/AppointmentDialog.kt` (`internal`) منتقل می‌شود؛ تقویم و داشبورد هر دو همان را صدا می‌زنند (یک منبع، صفر کپی). داشبورد `jalaliDay = امروز` و فهرست نوبت‌ها را دارد؛ پس از ثبت، Flow خودش صفحه را تازه می‌کند.
- **رفع بگ take(4) (نقد ۱، `CalendarScreen.kt:194`):** ردیف چهار دکمهٔ مراجع با **انتخابگر قابل‌جست‌وجوی کامل مراجع** عوض می‌شود: یک `OutlinedTextField` («جستجوی مراجع…») + فهرست همهٔ مراجع (ارتفاع سقف‌دار) با تیکِ انتخاب و پیش‌گزینش تک‌مراجع؛ از `DropdownMenu` آزمایشی پرهیز می‌شود. چون دیالوگ استخراج می‌شود، fix یک‌بار در منبع مشترک اعمال می‌شود و تقویم هم خودبه‌خود سالم می‌شود.
- **پاک‌سازی همراه (نقد ۶ — چون CalendarScreen همین‌جا باز می‌شود):** سلول‌های ثابت 40dp (`CalendarScreen.kt:97-99`) به عرض وزن‌دار با `heightIn(min = 44.dp)`؛ لغو نوبت (`CalendarScreen.kt:138-143`) با AlertDialog تأیید.

## ۴) رفتار حضور/غیاب (با undo)

- **کنترل:** به‌جای سه TextButton ریز (`TodayScreen.kt:146-149`)، روی هر کارت و روی هیرو یک `SingleChoiceSegmentedButtonRow` حاضر/تأخیر/غایب — هدف لمسی بزرگ، حالت انتخاب‌شدهٔ واقعی (pending = هیچ سگمنتی انتخاب نیست). وضعیتِ ثبت‌شده روی خود کارت با `containerColor` سبک وضعیت + آیکون (Check/Close/Schedule) دیده می‌شود — رفع نقد ۲ که «فقط خط وضعیت پایین کارت» بود.
- **بازخورد:** ثبت فوری با upsert همان الگوی موجود (`TodayScreen.kt:119`، `updatedAt = todayYmd`) + Snackbar «حضور «نام» ثبت شد».
- **undo:** مقدار قبلی `attendance` پیش از upsert گرفته و در Snackbar با اکشن «واگرد» (مدت Short) بازگردانده می‌شود؛ واگرد نیز یک upsert سادهٔ مشابه است — بدون ردیف جدید DB.
- **جلوگیری از خطا:** (۱) اهداف درشت سگمنت به‌جای دکمه‌های ۲۴dp؛ (۲) وضعیت همیشه روی کارت مرئی است؛ (۳) ثبت حضور روی جلسهٔ آینده ممنوع نمی‌شود (واقعیت درمانی: ثبت پیش‌دستی)، اما Snackbar متنِ زمینه می‌دهد و undo در دسترس است؛ (۴) **قلمرو جمع‌بندی**: `attendanceSweep` جلسات فراموش‌شده را با دکمهٔ درجا به درمانگر یادآوری می‌کند تا روزِ نیمه‌کاره بسته نشود؛ (۵) لغو نوبت فقط با تأیید (بند ۳).

## ۵) هزینهٔ پیاده‌سازی و ریسک

| فایل | کار | حجم تقریبی |
| --- | --- | --- |
| `core/Dashboard.kt` | **جدید** — منطق خالص | ~۱۲۰ خط |
| `core/DashboardTest.kt` | **جدید** — ۸ تست JVM | ~۱۰۰ خط |
| `ui/TodayScreen.kt` | بازنویسی کامل (هیرو/کاشی‌ها/سه پرده/ویزارد خالی/Snackbar) | ~۲۳۰ خط |
| `ui/AppointmentDialog.kt` | **جدید** — استخراج دیالوگ + انتخابگر جست‌وجویی (fix take(4)) | ~۱۲۰ خط |
| `ui/CalendarScreen.kt` | حذف دیالوگ داخلی، فراخوانی مشترک، تأیید لغو، سلول وزن‌دار | ±۳۰ خط |
| `ui/AppNav.kt` / `ui/StudentsScreen.kt` | روت `students?add={add}` + مپینگ autoAdd | ~۱۲ خط |

بدون مهاجرت DB (Room v6 دست‌نخورده)، بدون کتابخانهٔ جدید (BOM 2024.09.03 → material3 1.3.0 دارد SegmentedButton پایدار؛ `material-icons-core` همان وابستگی گذرای material3 است — در بدبینانه‌ترین حالت یک خط `implementation` مدیریت‌شده با همین BOM).

**ریسک‌ها:**
- **مطابقت روت/تب با پارامتر:** `currentRoute == tab.route` می‌شکند؛ با `substringBefore('?')` حل و فقط تب «مراجع» را لمس می‌کند.
- **API آزمایشی:** اگر SegmentedButton در نسخهٔ نهایی `@OptIn` بخواهد، `@OptIn(ExperimentalMaterial3Api::class)`؛ جایگزین کم‌هزینه: سه FilterChip با حالت انتخاب.
- **استخراج دیالوگ:** امضا و رفتار عیناً منتقل می‌شود (تعارض `Schedule.findOverlaps`، اسلات `snapToSlot`، `staffId` ثابت) — رگرسیون با دودمان تست تقویم + تست ۸ هسته مهار می‌شود.
- **زمان:** همان افست ثابت تهران (`Jalali.TEHRAN_OFFSET_MS`) حفظ می‌شود — هم‌قرانداد کد موجود و بی‌دغدغه چون ایران از ۱۴۰۱ ساعت تابستانی ندارد؛ هر عددی از `nowMs` تزریقی می‌آید نه ساعت دیوار.
- **undo و رقابت نوشتن:** تک‌کاربرِ آفلاین، آخرین‌نویس برنده است؛ پنجرهٔ undo کوتاه (Short) تا دو افکار متضاد انبار نشود.

**چرا این طرح برنده می‌شود:** هر شش یافتهٔ نقد با شواهد file:line پوشش داده شده؛ هستهٔ خالص با الگوی اثبات‌شدهٔ Stats.kt تست‌پذیر است؛ دو اکشن سریع با دو مکانیزم متفاوت ولی هردو «بدون کپی فرم» انتخاب شده‌اند؛ و استعارهٔ «چرخهٔ روز» دقیقاً همان رفتار واقعی درمانگر است، نه یک فهرست دیگر.
