package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Test

/** ارقام فارسی → لاتین (مرحلهٔ ۳ رودمپ) */
class DigitsTest {

    @Test
    fun `persian digits convert`() {
        assertEquals("1398", Digits.faToEn("۱۳۹۸"))
        assertEquals("09123456789", Digits.faToEn("۰۹۱۲۳۴۵۶۷۸۹"))
    }

    @Test
    fun `arabic-indic digits convert`() {
        assertEquals("987", Digits.faToEn("٩٨٧"))
    }

    @Test
    fun `mixed and non-digits preserved`() {
        assertEquals("12a3-4", Digits.faToEn("۱۲a3-۴"))
        assertEquals("12a3-4", Digits.faToEn(Digits.faToEn("۱۲a3-۴"))) // یکتا (idempotent)
    }

    @Test
    fun `digitsOnly strips everything else`() {
        assertEquals("1398", Digits.digitsOnly(" ۱۳۹۸ "))
        assertEquals("0912", Digits.digitsOnly("۰۹-۱۲"))
        assertEquals("", Digits.digitsOnly("ابج"))
    }

    @Test
    fun `latin pass-through`() {
        assertEquals("2026", Digits.faToEn("2026"))
    }
}
