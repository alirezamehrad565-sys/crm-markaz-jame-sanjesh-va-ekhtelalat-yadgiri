package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Test

/** مقادیر مرجع با پورت پایتونِ همان الگوریتم صحت‌سنجی شده‌اند (۱۴۰۵/۹/۲۴). */
class JalaliTest {

    @Test
    fun `gregorian to jalali known pairs`() {
        assertEquals(Jalali.JalaliParts(1405, 9, 24), Jalali.toJalaliParts(2026, 12, 15))
        assertEquals(Jalali.JalaliParts(1404, 1, 1), Jalali.toJalaliParts(2025, 3, 21))
        assertEquals(Jalali.JalaliParts(1405, 1, 1), Jalali.toJalaliParts(2026, 3, 21))
        assertEquals(Jalali.JalaliParts(1404, 9, 24), Jalali.toJalaliParts(2025, 12, 15))
        assertEquals(Jalali.JalaliParts(1379, 1, 1), Jalali.toJalaliParts(2000, 3, 20))
    }

    @Test
    fun `jalali to gregorian roundtrip`() {
        assertEquals(Jalali.GregorianParts(2026, 12, 15), Jalali.jalaliToGregorian(1405, 9, 24))
        assertEquals(Jalali.GregorianParts(2025, 3, 21), Jalali.jalaliToGregorian(1404, 1, 1))
    }

    @Test
    fun `month length`() {
        assertEquals(30, Jalali.monthLength(1405, 9))
        assertEquals(30, Jalali.monthLength(1404, 12)) // ۱۴۰۴ کبیسه (leap=1)
        assertEquals(29, Jalali.monthLength(1405, 12))
        assertEquals(31, Jalali.monthLength(1405, 1))
    }

    @Test
    fun `weekday mapping - 2026-12-15 is Tuesday (سه‌شنبه)`() {
        assertEquals(3, Jalali.iranianWeekdayOfYmd("2026-12-15"))
    }

    @Test
    fun `persian digits and label`() {
        assertEquals("۱۲۳", Jalali.faDigits(123))
        assertEquals("۲۴ آذر ۱۴۰۵", Jalali.jalaliLabel(2026, 12, 15))
    }

    @Test
    fun `tehran today is gregorian ymd in tehran`() {
        // مرز روز تهران: ۲۰:۳۰ UTC = نیمه‌شب تهران (افست +۳:۳۰)
        assertEquals("2026-12-15", Jalali.tehranTodayYmd(1797364800000L)) // ۲۰:۰۰ UTC → تهران ۲۳:۳۰ همان روز
        assertEquals("2026-12-15", Jalali.tehranTodayYmd(1797364740000L)) // ۱۹:۵۹ UTC → تهران ۲۳:۲۹
        assertEquals("2026-12-16", Jalali.tehranTodayYmd(1797366600000L)) // ۲۰:۳۰ UTC → تهران ۰۰:۰۰ روز بعد
    }
}
