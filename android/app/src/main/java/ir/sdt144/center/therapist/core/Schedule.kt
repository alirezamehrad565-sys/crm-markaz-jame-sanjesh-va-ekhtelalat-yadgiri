package ir.sdt144.center.therapist.core

import java.time.Instant

/**
 * پورت ثابت‌های src/core/shared/constants.ts + موتور تعارض src/domain/conflict-engine/engine.ts
 * — اسلات ۱۵ دقیقه‌ای، سقف ۱۵ تا ۲۴۰ دقیقه، پنج نوع جلسهٔ مرکز.
 */
object Schedule {

    const val SLOT_MINUTES = 15
    const val MIN_APPOINTMENT_MINUTES = 15
    const val MAX_APPOINTMENT_MINUTES = 240

    data class SessionType(val key: String, val label: String, val durationMin: Int, val hint: String)

    val SESSION_TYPES = listOf(
        SessionType("individual", "مداخلهٔ فردی", 45, "جلسهٔ یک‌به‌یک درمانگر با دانش‌آموز"),
        SessionType("group", "مداخلهٔ گروهی", 60, "جلسهٔ گروهی — چند دانش‌آموز با هم"),
        SessionType("family_ed", "آموزش خانواده‌محور", 60, "آموزش و توانمندسازی خانواده"),
        SessionType("teacher_ed", "آموزش آموزگاران", 50, "آموزش و توانمندسازی آموزگاران و کارکنان مدارس"),
        SessionType("mental_ot", "کاردرمانی ذهنی", 45, "توان‌بخشی شناختی با پروتکل کاردرمانی ذهنی")
    )

    fun sessionTypeOf(key: String): SessionType = SESSION_TYPES.first { it.key == key }

    const val STATUS_SCHEDULED = "scheduled"
    const val STATUS_CANCELLED = "cancelled"

    val ATTENDANCE_LABELS_FA = mapOf(
        "pending" to "در انتظار", "present" to "حاضر", "absent" to "غایب",
        "late" to "تأخیر", "cancelled" to "لغوشده"
    )

    val PROTOCOL_LABELS_FA = mapOf(
        "learning" to "پروتکل اختلال یادگیری",
        "slow_learner" to "پروتکل دیرآموز",
        "mental_ot" to "پروتکل کاردرمانی ذهنی",
        "rehab" to "پروتکل توان‌بخشی ذهنی-جسمی"
    )

    /** پورت NEED_PROTOCOL_SUGGESTIONS — پیشنهاد پروتکل از نوع نیاز ویژه */
    data class ProtocolSuggestion(val protocol: String, val secondary: String?)

    val NEED_PROTOCOL_SUGGESTIONS: Map<String, ProtocolSuggestion> = mapOf(
        "dyslexia" to ProtocolSuggestion("learning", null),
        "dysgraphia" to ProtocolSuggestion("learning", null),
        "dyscalculia" to ProtocolSuggestion("learning", null),
        "adhd" to ProtocolSuggestion("mental_ot", "learning"),
        "autism" to ProtocolSuggestion("mental_ot", "rehab"),
        "speech_language" to ProtocolSuggestion("mental_ot", null),
        "anxiety" to ProtocolSuggestion("mental_ot", null),
        "motor_coordination" to ProtocolSuggestion("mental_ot", "rehab"),
        "slow_learner" to ProtocolSuggestion("slow_learner", "mental_ot"),
        "intellectual_disability" to ProtocolSuggestion("slow_learner", "rehab")
    )

    // ── زمان — پورت time.ts ──

    fun isOnGrid(isoUtc: String, slotMinutes: Int = SLOT_MINUTES): Boolean {
        val seconds = try {
            Instant.parse(isoUtc).epochSecond
        } catch (e: Exception) {
            return false
        }
        return seconds % (slotMinutes * 60L) == 0L
    }

    fun addMinutes(isoUtc: String, minutes: Long): String =
        Instant.ofEpochMilli(Instant.parse(isoUtc).toEpochMilli() + minutes * 60_000L).toString()

    /**
     * پورت tehranMinuteWindow — پنجرهٔ دقیقهٔ یک روز تهران به دو ISO UTC.
     * مبنای مرکز: «نیمه‌شب میلادیِ برچسب تهران» منهای افست تهران.
     */
    fun tehranMinuteWindow(ymd: String, fromMinute: Int, toMinute: Int): Pair<String, String> {
        require(ymd.matches(Regex("\\d{4}-\\d{2}-\\d{2}"))) { "INVALID_DATE: $ymd" }
        require(
            fromMinute >= 0 && toMinute > 0 && toMinute <= 1440 && toMinute > fromMinute
        ) { "INVALID_MINUTE_RANGE: $fromMinute-$toMinute" }
        val base = Instant.parse("${ymd}T00:00:00.000Z").toEpochMilli() - Jalali.TEHRAN_OFFSET_MS
        return Pair(
            Instant.ofEpochMilli(base + fromMinute * 60_000L).toString(),
            Instant.ofEpochMilli(base + toMinute * 60_000L).toString()
        )
    }

    /** گرد به اسلات — نقطهٔ شروع باید روی شبکهٔ ۱۵ دقیقه‌ای UTC بنشیند */
    fun snapToSlot(isoUtc: String, slotMinutes: Int = SLOT_MINUTES): String {
        val ms = Instant.parse(isoUtc).toEpochMilli()
        val slotMs = slotMinutes * 60_000L
        return Instant.ofEpochMilli((ms / slotMs) * slotMs).toString()
    }

    fun clampDuration(minutes: Int): Int = minutes.coerceIn(MIN_APPOINTMENT_MINUTES, MAX_APPOINTMENT_MINUTES)

    // ── موتور تعارض — پورت engine.ts ──

    data class ExistingAppointment(
        val id: String,
        val staffId: String,
        val startAt: String,
        val endAt: String,
        val status: String
    )

    data class ProposedWindow(
        val staffId: String,
        val startAt: String,
        val endAt: String,
        val excludeId: String? = null
    )

    data class OverlapWarning(
        val appointmentId: String,
        val staffId: String,
        val existingStartAt: String,
        val existingEndAt: String,
        val proposedStartAt: String,
        val proposedEndAt: String
    )

    private fun parseOrNull(iso: String): Long? = try {
        Instant.parse(iso).toEpochMilli()
    } catch (e: Exception) {
        null
    }

    /** پورت findOverlaps — لغوشده‌ها رد می‌شوند؛ فقط همان درمانگر؛ excludeId برای ویرایش */
    fun findOverlaps(existing: List<ExistingAppointment>, proposed: ProposedWindow): List<OverlapWarning> {
        val warnings = mutableListOf<OverlapWarning>()
        val pStart = parseOrNull(proposed.startAt) ?: return warnings
        val pEnd = parseOrNull(proposed.endAt) ?: return warnings
        if (pEnd <= pStart) return warnings

        for (appt in existing) {
            if (appt.status == STATUS_CANCELLED) continue
            if (appt.staffId != proposed.staffId) continue
            if (proposed.excludeId != null && appt.id == proposed.excludeId) continue

            val aStart = parseOrNull(appt.startAt) ?: continue
            val aEnd = parseOrNull(appt.endAt) ?: continue

            if (aStart < pEnd && aEnd > pStart) {
                warnings.add(
                    OverlapWarning(
                        appointmentId = appt.id,
                        staffId = appt.staffId,
                        existingStartAt = appt.startAt,
                        existingEndAt = appt.endAt,
                        proposedStartAt = proposed.startAt,
                        proposedEndAt = proposed.endAt
                    )
                )
            }
        }
        return warnings
    }

    /** پیشنهاد اولین اسلات آزاد از مبدا — الگوی «مغز اسلات» طرح جِ مسابقهٔ طراحی */
    fun firstFreeSlots(
        existing: List<ExistingAppointment>,
        staffId: String,
        fromIsoUtc: String,
        durationMin: Int,
        count: Int = 3,
        maxProbeHours: Int = 48
    ): List<String> {
        val out = mutableListOf<String>()
        val duration = clampDuration(durationMin).toLong()
        var t = Instant.parse(snapToSlot(fromIsoUtc)).toEpochMilli()
        val deadline = t + maxProbeHours * 3_600_000L
        val active = existing.filter { it.status != STATUS_CANCELLED && it.staffId == staffId }
            .mapNotNull { appt ->
                val s = parseOrNull(appt.startAt) ?: return@mapNotNull null
                val e = parseOrNull(appt.endAt) ?: return@mapNotNull null
                s to e
            }
        while (t < deadline && out.size < count) {
            val end = t + duration * 60_000L
            val clash = active.any { (s, e) -> s < end && e > t }
            if (!clash) out.add(Instant.ofEpochMilli(t).toString())
            t += SLOT_MINUTES * 60_000L
        }
        return out
    }
}
