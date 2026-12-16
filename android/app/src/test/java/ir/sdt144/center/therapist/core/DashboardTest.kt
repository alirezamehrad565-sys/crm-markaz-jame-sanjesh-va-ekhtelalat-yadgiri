package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** هستهٔ خالص داشبورد درمانگر — فازهای هیرو، شمارنده‌ها، نرخ حضور و نگاه هفتگی (موج ۵) */
class DashboardTest {

    private val dayStart = 1_000_000_000_000L
    private val hour = 3_600_000L

    private fun lite(
        id: String, startOffsetH: Double, durMin: Int = 45,
        status: String = "scheduled", attendance: String = "pending"
    ) = Dashboard.ApptLite(
        id = id, studentId = "st", startAtMs = dayStart + (startOffsetH * hour).toLong(),
        endAtMs = dayStart + (startOffsetH * hour).toLong() + durMin * 60_000L,
        durationMin = durMin, status = status, attendance = attendance
    )

    @Test
    fun `day list excludes cancelled and out-of-window and sorts by time`() {
        val appts = listOf(
            lite("late", 30.0),               // خارج از پنجرهٔ [0,24)
            lite("b", 2.0),
            lite("cancelled", 3.0, status = "cancelled"),
            lite("a", 1.0)
        )
        val day = Dashboard.dayApptsOf(appts, dayStart, dayStart + 24 * hour)
        assertEquals(listOf("a", "b"), day.map { it.id }) // تعارض نوبت لغوشده و خارجِ روز حذف، مرتیبه
    }

    @Test
    fun `summary counts attendance buckets`() {
        val appts = listOf(
            lite("1", 1.0, attendance = "present"),
            lite("2", 2.0, attendance = "late"),
            lite("3", 3.0, attendance = "absent"),
            lite("4", 4.0, attendance = "pending"),
            lite("5", 5.0, attendance = "pending")
        )
        val s = Dashboard.daySummary(appts, dayStart, dayStart + 24 * hour)
        assertEquals(Dashboard.DaySummary(all = 5, present = 1, late = 1, absent = 1, pending = 2), s)
    }

    @Test
    fun `hero transitions across the four phases`() {
        val appts = listOf(lite("a", 1.0), lite("b", 3.0))
        // قبل از اولین جلسه: Soon با دقیقهٔ تا شروع
        val soon = Dashboard.heroOf(appts, dayStart + 30 * 60_000L)
        assertTrue(soon is Dashboard.Hero.Soon)
        assertEquals(30, (soon as Dashboard.Hero.Soon).minutesUntil)
        // میانهٔ جلسهٔ دوم: InProgress با دقیقهٔ باقی
        val mid = Dashboard.heroOf(appts, dayStart + (3 * hour + 15 * 60_000L))
        assertTrue(mid is Dashboard.Hero.InProgress)
        assertEquals(30, (mid as Dashboard.Hero.InProgress).minutesLeft)
        // پایان روز بدون ثبت: PastPending
        val past = Dashboard.heroOf(appts, dayStart + 24 * hour)
        assertTrue(past is Dashboard.Hero.PastPending && (past as Dashboard.Hero.PastPending).overdue.size == 2)
        // همه ثبت‌شده: None
        val done = Dashboard.heroOf(appts.map { it.copy(attendance = "present") }, dayStart + 24 * hour)
        assertEquals(Dashboard.Hero.None, done)
    }

    @Test
    fun `decided future session never becomes hero`() {
        val appts = listOf(lite("a", 5.0, attendance = "present"))
        assertEquals(Dashboard.Hero.None, Dashboard.heroOf(appts, dayStart))
    }

    @Test
    fun `attendance rate is null before any decision`() {
        val pending = listOf(lite("1", 1.0), lite("2", 2.0))
        assertNull(Dashboard.attendanceRateOf(pending))
        val half = listOf(lite("1", 1.0, attendance = "present"), lite("2", 2.0, attendance = "absent"))
        assertEquals(0.5, Dashboard.attendanceRateOf(half)!!, 1e-9)
        assertEquals(1.0, Dashboard.attendanceRateOf(listOf(lite("1", 1.0, attendance = "late")))!!, 1e-9)
    }

    @Test
    fun `weekBars has seven members with today as the last one`() {
        // دوشنبه ۱۲:۰۰ تهران (۰۸:۳۰ UTC) → امروز ستون آخر با برچسب «د»
        val mondayTehranNoon = java.time.Instant.parse("2026-12-14T08:30:00Z").toEpochMilli()
        val bars = Dashboard.weekBars(emptyList(), mondayTehranNoon, Jalali.TEHRAN_OFFSET_MS)
        assertEquals(7, bars.size)
        assertEquals("د", bars.last().dayLabelFa)
        assertEquals("س", bars.first().dayLabelFa) // پنجرهٔ لغزان ۷روزه: ۶ روز قبل از دوشنبه = سه‌شنبهٔ هفتهٔ قبل
        assertTrue(bars.all { it.count == 0 && it.decided == 0 && it.attended == 0 })
    }

    @Test
    fun `pendingPast returns only decided-not past sessions`() {
        val appts = listOf(
            lite("past-pending", 1.0),                                  // داخل
            lite("past-decided", 2.0, attendance = "present"),          // ثبت‌شده → خارج
            lite("future", 20.0),                                       // آینده → خارج
            lite("cancelled", 3.0, status = "cancelled")                // لغوشده → خارج
        )
        val overdue = Dashboard.pendingPastOf(appts, dayStart + 10 * hour)
        assertEquals(listOf("past-pending"), overdue.map { it.id })
    }

    @Test
    fun `core dates stay ascii under persian locale - regression of fa-device crash`() {
        val prev = java.util.Locale.getDefault()
        try {
            java.util.Locale.setDefault(java.util.Locale("fa"))
            assertTrue(Jalali.ymdOf(2026, 12, 16).matches(Regex("\\d{4}-\\d{2}-\\d{2}")))
            assertEquals("۰۹:۰۰", Dashboard.faTimeLabel("2026-12-16T05:30:00Z"))
        } finally {
            java.util.Locale.setDefault(prev)
        }
    }

    @Test
    fun `student filter normalizes zwnj and repeated spaces`() {
        val names = listOf("a" to "علی رضایی", "b" to "علی‌اکبر مرادی", "c" to "نیلوفر احمدی")
        assertEquals(3, Dashboard.filterStudents(names, "").size) // خالی = همهٔ سه
        assertEquals(listOf("b"), Dashboard.filterStudents(names, "علی اک").map { it.first })
        assertEquals(listOf("a", "b"), Dashboard.filterStudents(names, "علی").map { it.first })
    }
}
