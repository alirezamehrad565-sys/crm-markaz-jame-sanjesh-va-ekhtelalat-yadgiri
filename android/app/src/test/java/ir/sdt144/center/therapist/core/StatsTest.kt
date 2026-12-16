package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** آمار درمانگر — محاسبات خالص (درخواست ۱۴۰۵/۹/۲۴) */
class StatsTest {

    private val NOW = 1_800_000_000_000L

    @Test
    fun `empty inputs give zero summary`() {
        val s = Stats.summarize(emptyList(), emptyList(), emptyList(), emptyList(), NOW)
        assertEquals(0, s.studentsTotal)
        assertEquals(0, s.sessions7d)
        assertEquals(0, s.avgScore7d)
        assertEquals(0, s.bestScore7d)
        assertEquals(0, s.appts7d)
        assertEquals(0, s.apptsCancelled7d)
        assertEquals(0, s.checks7d)
        assertEquals(0, s.checkDays7d)
        assertTrue(s.stageCounts.isEmpty())
        assertTrue(s.domainAverages.isEmpty())
    }

    @Test
    fun `seven-day window boundary inclusive`() {
        val from = NOW - Stats.WINDOW_MS
        val inside = Stats.summarize(
            emptyList(),
            listOf(Stats.SessionInput(50, "good", from, "s1")),  // دقیقاً مرز → داخل
            emptyList(), emptyList(), NOW
        )
        assertEquals(1, inside.sessions7d)
        val outside = Stats.summarize(
            emptyList(),
            listOf(Stats.SessionInput(80, "good", from - 1, "s1")), // یک میلی‌ثانیه قبل → بیرون
            emptyList(), emptyList(), NOW
        )
        assertEquals(0, outside.sessions7d)
    }

    @Test
    fun `score aggregates and kind distribution`() {
        val sess = listOf(
            Stats.SessionInput(80, "good", NOW - 1000, "s1"),
            Stats.SessionInput(60, "normal", NOW - 2000, "s1"),
            Stats.SessionInput(40, "watch", NOW - 3000, "s2")
        )
        val s = Stats.summarize(emptyList(), sess, emptyList(), emptyList(), NOW)
        assertEquals(3, s.sessions7d)
        assertEquals(60, s.avgScore7d)
        assertEquals(80, s.bestScore7d)
        assertEquals(1, s.goodCount7d)
        assertEquals(1, s.normalCount7d)
        assertEquals(1, s.watchCount7d)
    }

    @Test
    fun `stage counts sorted descending`() {
        val students = listOf(
            Stats.StudentInput("a", "intake"),
            Stats.StudentInput("b", "intake"),
            Stats.StudentInput("c", "intake"),
            Stats.StudentInput("d", "active_therapy"),
            Stats.StudentInput("e", "closed")
        )
        val s = Stats.summarize(students, emptyList(), emptyList(), emptyList(), NOW)
        assertEquals(5, s.studentsTotal)
        assertEquals(listOf("intake" to 3, "active_therapy" to 1, "closed" to 1), s.stageCounts)
    }

    @Test
    fun `appointments count with cancelled`() {
        val appts = listOf(
            Stats.ApptInput("scheduled", NOW - 1000),
            Stats.ApptInput("cancelled", NOW - 2000),
            Stats.ApptInput("cancelled", NOW - Stats.WINDOW_MS - 1) // بیرون پنجره
        )
        val s = Stats.summarize(emptyList(), emptyList(), appts, emptyList(), NOW)
        assertEquals(2, s.appts7d)
        assertEquals(1, s.apptsCancelled7d)
    }

    @Test
    fun `daily check days distinct per student per day`() {
        val checks = listOf(
            Stats.CheckInput("s1", "1405-09-24", NOW - 1000, "reading", 4),
            Stats.CheckInput("s1", "1405-09-24", NOW - 900, "math", 2),      // همان روز → یک روز، دو ردیف
            Stats.CheckInput("s1", "1405-09-23", NOW - 100_000, "math", 3),
            Stats.CheckInput("s2", "1405-09-23", NOW - 110_000, "math", 1)   // مراجع دیگر
        )
        val s = Stats.summarize(emptyList(), emptyList(), emptyList(), checks, NOW)
        assertEquals(4, s.checks7d)
        assertEquals(3, s.checkDays7d)
        assertEquals(2, s.domainAverages.size)
        assertEquals("reading", s.domainAverages.first().first) // میانگین 4.0 بالاتر از ریاضی 2.0
    }
}
