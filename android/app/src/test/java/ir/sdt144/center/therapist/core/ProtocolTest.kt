package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** هستهٔ خالص پروتکل — ترتیب، اعتبارسنجی و برنامهٔ جلسه‌به‌جلسه */
class ProtocolTest {

    private fun step(cardId: String, order: Int, session: Int? = null, dosage: String? = null) =
        Protocol.StepRef(cardId = cardId, orderIndex = order, sessionNumber = session, dosage = dosage)

    @Test
    fun `reorder keeps continuous order index`() {
        val s = listOf(step("a", 0), step("b", 1), step("c", 2), step("d", 3))
        val moved = Protocol.reorder(s, 3, 1) // d به جایگاه دوم
        assertEquals(listOf("a", "d", "b", "c"), moved.map { it.cardId })
        assertEquals(listOf(0, 1, 2, 3), moved.map { it.orderIndex }) // پیوسته
        // جابه‌جایی با خودش هم بازهم پیوسته می‌ماند
        assertEquals(listOf(0, 1, 2), Protocol.reorder(s.take(3), 1, 1).map { it.orderIndex })
    }

    @Test
    fun `validate flags missing cards duplicates and empty`() {
        val issues1 = Protocol.validate(emptyList()) { true }
        assertTrue(issues1.isNotEmpty()) // بدون گام
        val s = listOf(step("a", 0), step("b", 1), step("b", 1))
        val issues2 = Protocol.validate(s) { it == "a" } // b موجود نیست + ترتیب تکراری ۱
        assertTrue(issues2.any { it.contains("کتابخانه نیست") })
        assertTrue(issues2.any { it.contains("تکراری") })
        val ok = Protocol.validate(listOf(step("a", 0), step("b", 1))) { true }
        assertTrue(ok.isEmpty())
    }

    @Test
    fun `session plan repeats all-sessions steps and honors numbered ones`() {
        val s = listOf(
            step("warm", 0, session = null, dosage = "۵ دقیقه"), // همهٔ جلسات
            step("focus", 1, session = 2),
            step("report", 2, session = 1)
        )
        val plan = Protocol.sessionPlan(s, totalSessions = 3) { it }
        assertEquals(setOf(1, 2, 3), plan.keys)
        // جلسهٔ ۱: warm + report (به ترتیب orderIndex)
        assertEquals(listOf("warm (۵ دقیقه)", "report"), plan[1])
        // جلسهٔ ۳: فقط warm
        assertEquals(listOf("warm (۵ دقیقه)"), plan[3])
        // جلسات بدون گام در خروجی نیستند
        val sparse = Protocol.sessionPlan(listOf(step("x", 0, session = 3)), totalSessions = 3) { it }
        assertEquals(setOf(3), sparse.keys)
    }
}
