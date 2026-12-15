package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** ماژول بازی آفلاین شولته — منطق خالص (حکم کارفرما ۱۴۰۵/۹/۲۴) */
class SchulteTest {

    @Test
    fun `grid always valid across shuffles`() {
        repeat(20) {
            val g = Schulte.newGrid()
            assertTrue(Schulte.isValidGrid(g))
        }
    }

    @Test
    fun `score formula known value - 25s clean run`() {
        // ۲۵ هدف در ۲۵ ثانیه بدون خطا → 25*1000/25 = 1000
        assertEquals(1000, Schulte.score(25_000, 0))
    }

    @Test
    fun `score decreases with errors`() {
        assertTrue(Schulte.score(20_000, 0) > Schulte.score(20_000, 3))
    }

    @Test
    fun `score decreases with time`() {
        assertTrue(Schulte.score(15_000, 0) > Schulte.score(40_000, 0))
    }

    @Test
    fun `headline banding mirrors center status_kind`() {
        assertEquals("good", Schulte.headline(15_000, 0).statusKind)    // ۰٫۶ ثانیه/هدف
        assertEquals("normal", Schulte.headline(25_000, 0).statusKind)  // ۱٫۰
        assertEquals("normal", Schulte.headline(20_000, 2).statusKind)  // خطای مجاز تا ۲
        assertEquals("watch", Schulte.headline(40_000, 0).statusKind)   // ۱٫۶
        assertEquals("watch", Schulte.headline(20_000, 5).statusKind)   // خطای زیاد
        assertTrue(Schulte.headline(15_000, 0).headlineFa.isNotBlank())
    }
}
