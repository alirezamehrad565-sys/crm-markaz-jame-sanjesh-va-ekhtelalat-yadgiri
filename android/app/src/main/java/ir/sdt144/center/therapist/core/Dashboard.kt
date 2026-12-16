package ir.sdt144.center.therapist.core

/**
 * هستهٔ خالص داشبورد درمانگر — ادغام داشبورد و روز کاری (برندهٔ مسابقهٔ موج ۵: طرح هیرو-اپراتیو
 * + نوار شمارنده/نرخ حضور از طرح آمار-اول). بی‌وابستگی اندروید؛ Room و UI فقط ذخیره/نمایش.
 * همهٔ توابع زمان را پارامتر می‌گیرند (الگوی Stats/Jalali) تا JVM-test کامل باشد.
 */
object Dashboard {

    /** تصویر سبک نوبت — UI از AppointmentEntity می‌سازد (ms تهران-محور UTC ISO) */
    data class ApptLite(
        val id: String,
        val studentId: String,
        val startAtMs: Long,
        val endAtMs: Long,
        val durationMin: Int,
        val status: String,
        val attendance: String
    )

    data class DaySummary(
        val all: Int, val present: Int, val late: Int, val absent: Int, val pending: Int
    )

    // ── فهرست روز ──

    /** نوبت‌های غیرلغوشدهٔ داخل پنجرهٔ روز، مرتب بر زمان */
    fun dayApptsOf(appts: List<ApptLite>, dayStartMs: Long, dayEndMs: Long): List<ApptLite> =
        appts.filter { it.status != Schedule.STATUS_CANCELLED && it.startAtMs >= dayStartMs && it.startAtMs < dayEndMs }
            .sortedBy { it.startAtMs }

    fun daySummary(appts: List<ApptLite>, dayStartMs: Long, dayEndMs: Long): DaySummary {
        val day = dayApptsOf(appts, dayStartMs, dayEndMs)
        val by = day.groupBy { it.attendance }.mapValues { (_, v) -> v.size }
        return DaySummary(day.size, by["present"] ?: 0, by["late"] ?: 0, by["absent"] ?: 0, by["pending"] ?: 0)
    }

    // ── کارت هیرو — چهار فاز ──

    sealed interface Hero {
        data object None : Hero
        data class Soon(val appt: ApptLite, val minutesUntil: Int) : Hero
        data class InProgress(val appt: ApptLite, val minutesLeft: Int) : Hero
        data class PastPending(val overdue: List<ApptLite>) : Hero
    }

    /**
     * فاز هیرو: جلسهٔ در حال اجرا → زودترین نوبت آیندهٔ بی‌حضور → فهرست گذشته‌های ثبت‌نشده → خالی.
     * نوبت ثبت‌شده (غیر pending) دیگر هیرو نمی‌شود — کارش تمام است.
     */
    fun heroOf(dayAppts: List<ApptLite>, nowMs: Long): Hero {
        dayAppts.firstOrNull { it.startAtMs <= nowMs && nowMs < it.endAtMs && it.attendance == "pending" }
            ?.let { return Hero.InProgress(it, ((it.endAtMs - nowMs) / 60_000L).toInt()) }
        dayAppts.firstOrNull { it.startAtMs > nowMs && it.attendance == "pending" }
            ?.let { return Hero.Soon(it, ((it.startAtMs - nowMs) / 60_000L).toInt()) }
        val overdue = dayAppts.filter { it.endAtMs <= nowMs && it.attendance == "pending" }
        return if (overdue.isEmpty()) Hero.None else Hero.PastPending(overdue)
    }

    /** گذشته‌های ثبت‌نشده — بنر sweep؛ هرگز خودکار ثبت نمی‌شود */
    fun pendingPastOf(appts: List<ApptLite>, nowMs: Long): List<ApptLite> =
        appts.filter { it.status != Schedule.STATUS_CANCELLED && it.endAtMs <= nowMs && it.attendance == "pending" }

    // ── نگاه هفتگی (شنبه‌مبنا) ──

    data class WeekBar(val dayLabelFa: String, val count: Int, val decided: Int, val attended: Int)

    /** ۷ نوار آخرین هفته؛ ستون آخر همیشه امروز. attended = حاضر + تأخیر */
    fun weekBars(appts: List<ApptLite>, nowMs: Long, tzOffsetMs: Long, weekdayLabelsFa: List<String> = listOf("ش", "ی", "د", "س", "چ", "پ", "ج")): List<WeekBar> {
        val iranNow = java.time.Instant.ofEpochMilli(nowMs + tzOffsetMs).atZone(java.time.ZoneOffset.UTC)
        val todayIdx = (iranNow.dayOfWeek.value + 1) % 7 // monday=1 → شنبه=0
        val startOfToday = iranNow.toLocalDate().atStartOfDay().toEpochSecond(java.time.ZoneOffset.UTC) * 1000 - tzOffsetMs
        return (0..6).map { back ->
            val idx = ((todayIdx - (6 - back)) % 7 + 7) % 7
            val dayStart = startOfToday - (6 - back) * 86_400_000L
            val dayEnd = dayStart + 86_400_000L
            val day = dayApptsOf(appts, dayStart, dayEnd)
            val attended = day.count { it.attendance == "present" || it.attendance == "late" }
            val decided = day.count { it.attendance == "present" || it.attendance == "late" || it.attendance == "absent" }
            WeekBar(weekdayLabelsFa[idx], day.size, decided, attended)
        }
    }

    /** نرخ حضور = (حاضر+تأخیر)/تعیین‌شده؛ null اگر هیچ تصمیمی ثبت نشده */
    fun attendanceRateOf(appts: List<ApptLite>): Double? {
        val decided = appts.count { it.attendance == "present" || it.attendance == "late" || it.attendance == "absent" }
        if (decided == 0) return null
        val attended = appts.count { it.attendance == "present" || it.attendance == "late" }
        return attended.toDouble() / decided
    }

    // ── برچسب‌ها ──

    /** HH:mm تهران با ارقام فارسی — از ISO UTC */
    fun faTimeLabel(startAtIso: String, endAtIso: String? = null): String {
        val t = { iso: String ->
            val off = java.time.Instant.parse(iso).plusMillis(Jalali.TEHRAN_OFFSET_MS)
            java.lang.String.format(java.util.Locale.ROOT, "%02d:%02d", off.atOffset(java.time.ZoneOffset.UTC).hour, off.atOffset(java.time.ZoneOffset.UTC).minute)
        }
        val main = Jalali.faDigits(t(startAtIso))
        return if (endAtIso == null) main else "$main–${Jalali.faDigits(t(endAtIso))}"
    }

    /** نرمال‌سازی جست‌وجوی انتخابگر مراجع — بی‌حساس به نیم‌فاصله و فاصلهٔ تکراری */
    fun filterStudents(names: List<Pair<String, String>>, q: String): List<Pair<String, String>> {
        val needle = q.trim().replace('\u200c', ' ').replace(Regex("\\s+"), " ").lowercase()
        if (needle.isEmpty()) return names
        return names.filter { it.second.replace('\u200c', ' ').replace(Regex("\\s+"), " ").lowercase().contains(needle) }
    }
}
