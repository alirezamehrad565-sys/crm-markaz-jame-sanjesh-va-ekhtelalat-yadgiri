package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Test

/** سن جلالی خالص — قرارداد (سال، ماه، روز) */
class JalaliAgeTest {

    @Test
    fun `exact birthday`() {
        assertEquals(Triple(8, 0, 0), Jalali.ageFromJalali(1406, 9, 24, 1398, 9, 24))
    }

    @Test
    fun `day borrow uses previous jalali month length`() {
        // امروز 1406/9/10، تولد 1398/9/24 → روز قرض می‌گیرد از طول آبان (۳۰): 10-24+30=16، ماه 11
        assertEquals(Triple(7, 11, 16), Jalali.ageFromJalali(1406, 9, 10, 1398, 9, 24))
    }

    @Test
    fun `month and year borrow across nowruz`() {
        // امروز 1406/1/5، تولد 1398/3/10 → روز: 5-10<0 → قرض از اسفند سال قبل... طول اسفند 1398=۲۹ (کبیسه نیست)
        assertEquals(Triple(7, 9, 24), Jalali.ageFromJalali(1406, 1, 5, 1398, 3, 10))
    }

    @Test
    fun `birth date in future coerces to zero`() {
        assertEquals(Triple(0, 0, 0), Jalali.ageFromJalali(1406, 1, 5, 1407, 3, 10))
    }
}
