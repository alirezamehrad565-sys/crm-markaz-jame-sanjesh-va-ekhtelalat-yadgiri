package ir.sdt144.center.therapist.core

import kotlin.math.roundToInt

/**
 * آمار درمانگر (درخواست ۱۴۰۵/۹/۲۴) — محاسبهٔ خالص روی ورودی‌های سبک، بدون وابستگی به Room/اندروید.
 * پنجرهٔ ۷ روز rolling با nowMs تزریقی — کاملاً تست‌پذیر؛ صفحهٔ UI فقط داده را مپ می‌کند.
 */
object Stats {

    const val WINDOW_MS: Long = 7L * 24 * 60 * 60 * 1000

    data class StudentInput(val id: String, val caseStage: String)
    data class SessionInput(val score: Int, val statusKind: String, val endedAtMs: Long, val studentId: String)
    data class ApptInput(val status: String, val startAtMs: Long)
    data class CheckInput(val studentId: String, val dayYmd: String, val epochMs: Long, val domain: String, val score: Int)

    data class Summary(
        val studentsTotal: Int,
        val stageCounts: List<Pair<String, Int>>,       // مراحل پرونده — مرتب نزولی
        val sessions7d: Int,
        val avgScore7d: Int,                            // گردشده — ۰ وقتی جلسه‌ای نیست
        val bestScore7d: Int,
        val goodCount7d: Int,
        val normalCount7d: Int,
        val watchCount7d: Int,
        val appts7d: Int,
        val apptsCancelled7d: Int,
        val checks7d: Int,                              // ردیف‌های سنجش روزانه (هر حوزه یک ردیف)
        val checkDays7d: Int,                           // روزهای متمایز سنجش (studentId+dayYmd)
        val domainAverages: List<Pair<String, Double>>  // میانگین هر حوزه در ۷ روز — مرتب نزولی
    )

    fun summarize(
        students: List<StudentInput>,
        sessions: List<SessionInput>,
        appointments: List<ApptInput>,
        checks: List<CheckInput>,
        nowMs: Long,
        windowMs: Long = WINDOW_MS
    ): Summary {
        val from = nowMs - windowMs
        val inWindow = { ms: Long -> ms >= from && ms <= nowMs }

        val stageCounts = students.groupingBy { it.caseStage }.eachCount().entries
            .sortedByDescending { it.value }
            .map { it.key to it.value }

        val sess = sessions.filter { inWindow(it.endedAtMs) }
        val appts = appointments.filter { inWindow(it.startAtMs) }
        val checksW = checks.filter { inWindow(it.epochMs) }

        val domainAverages = checksW.groupBy { it.domain }
            .map { (k, v) -> k to (v.sumOf { it.score }.toDouble() / v.size) }
            .sortedByDescending { it.second }

        return Summary(
            studentsTotal = students.size,
            stageCounts = stageCounts,
            sessions7d = sess.size,
            avgScore7d = if (sess.isEmpty()) 0 else (sess.sumOf { it.score }.toDouble() / sess.size).roundToInt(),
            bestScore7d = sess.maxOfOrNull { it.score } ?: 0,
            goodCount7d = sess.count { it.statusKind == "good" },
            normalCount7d = sess.count { it.statusKind == "normal" },
            watchCount7d = sess.count { it.statusKind == "watch" },
            appts7d = appts.size,
            apptsCancelled7d = appts.count { it.status == Schedule.STATUS_CANCELLED },
            checks7d = checksW.size,
            checkDays7d = checksW.map { it.studentId + "@" + it.dayYmd }.toSet().size,
            domainAverages = domainAverages
        )
    }
}
