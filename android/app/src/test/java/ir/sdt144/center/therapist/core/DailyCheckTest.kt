package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** سنجش روزانه — اعتبارسنجی و تحلیل (درخواست ۱۴۰۵/۹/۲۴) */
class DailyCheckTest {

    private fun e(domain: String, score: Int) = DailyCheck.Entry(domain, score)

    @Test
    fun `validate requires at least one entry`() {
        assertFalse(DailyCheck.validate(emptyList()))
        assertTrue(DailyCheck.validate(listOf(e("reading", 3))))
    }

    @Test
    fun `validate bounds duplicates and unknown domain`() {
        assertFalse(DailyCheck.validate(listOf(e("reading", 5))))
        assertFalse(DailyCheck.validate(listOf(e("reading", -1))))
        assertFalse(DailyCheck.validate(listOf(e("reading", 3), e("reading", 4))))
        assertFalse(DailyCheck.validate(listOf(e("speed", 3))))
        assertTrue(DailyCheck.validate(listOf(e("reading", 0), e("math", 4))))
    }

    @Test
    fun `mean of scores`() {
        assertEquals(2.0, DailyCheck.mean(listOf(e("reading", 0), e("math", 4))), 1e-9)
        assertEquals(0.0, DailyCheck.mean(emptyList()), 1e-9)
    }

    @Test
    fun `headline thresholds match contract`() {
        assertEquals("good", DailyCheck.headline(listOf(e("reading", 4), e("math", 3))).statusKind)   // 3.5
        assertEquals("normal", DailyCheck.headline(listOf(e("reading", 3), e("math", 2))).statusKind) // 2.5
        assertEquals("watch", DailyCheck.headline(listOf(e("reading", 3), e("math", 1))).statusKind)  // 2.0
        assertEquals("watch", DailyCheck.headline(emptyList()).statusKind)
        assertEquals("سطح امروز خوب — روند تمرین حفظ شود", DailyCheck.headline(listOf(e("reading", 4))).headlineFa)
    }

    @Test
    fun `weakest and strongest domain mapping`() {
        val entries = listOf(e("reading", 4), e("attention", 1), e("math", 3))
        assertEquals("attention", DailyCheck.weakest(entries)?.key)
        assertEquals("reading", DailyCheck.strongest(entries)?.key)
        assertNull(DailyCheck.weakest(emptyList()))
        assertNull(DailyCheck.strongest(emptyList()))
    }

    @Test
    fun `domains and scale labels complete`() {
        assertEquals(5, DailyCheck.DOMAINS.size)
        assertEquals(5, DailyCheck.SCALE_LABELS.size) // برای امتیازهای ۰ تا ۴
    }
}
