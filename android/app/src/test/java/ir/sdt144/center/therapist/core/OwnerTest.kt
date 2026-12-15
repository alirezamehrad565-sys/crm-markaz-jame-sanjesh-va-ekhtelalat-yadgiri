package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * تست فرم ثبت‌نام صاحب اپ (حکم کارفرما ۱۴۰۵/۹/۲۴ — اپ مستقل شخصی).
 */
class OwnerTest {

    @Test
    fun `normalize phone accepts iranian mobile formats`() {
        assertEquals("09123456789", OwnerForm.normalizePhone("09123456789"))
        assertEquals("09123456789", OwnerForm.normalizePhone("+989123456789"))
        assertEquals("09123456789", OwnerForm.normalizePhone("989123456789"))
        assertEquals("09123456789", OwnerForm.normalizePhone("9123456789"))
        assertEquals("09123456789", OwnerForm.normalizePhone("۰۹۱۲۳۴۵۶۷۸۹".map { c ->
            when (c) {
                '۰' -> '0'; '۱' -> '1'; '۲' -> '2'; '۳' -> '3'; '۴' -> '4'
                '۵' -> '5'; '۶' -> '6'; '۷' -> '7'; '۸' -> '8'; '۹' -> '9'
                else -> c
            }
        }.joinToString("")))
    }

    @Test
    fun `normalize phone rejects invalid`() {
        assertNull(OwnerForm.normalizePhone(""))
        assertNull(OwnerForm.normalizePhone("09123"))          // کوتاه
        assertNull(OwnerForm.normalizePhone("0912345678"))     // ۱۰ رقمی با صفرِ پیش‌گام
        assertNull(OwnerForm.normalizePhone("02188776655"))    // ثابت
        assertNull(OwnerForm.normalizePhone("08912345678"))    // پیش‌کد نامعتبر
    }

    @Test
    fun `validate requires full name`() {
        val r = OwnerForm.validate("  ", "", 30)
        assertFalse(r.ok)
        assertEquals("نام و نام خانوادگی لازم است", r.error)
    }

    @Test
    fun `validate accepts blank phone but rejects malformed`() {
        assertTrue(OwnerForm.validate("دکتر آ", "", 30).ok)
        val bad = OwnerForm.validate("دکتر آ", "12345", 30)
        assertFalse(bad.ok)
        assertTrue(bad.error!!.contains("تلفن"))
    }

    @Test
    fun `validate session min must be a 15-minute slot multiple`() {
        assertFalse(OwnerForm.validate("دکتر آ", "09123456789", 25).ok)
        assertFalse(OwnerForm.validate("دکتر آ", "09123456789", 20).ok)
        OwnerForm.SESSION_MIN_OPTIONS.forEach { opt ->
            assertTrue(OwnerForm.validate("دکتر آ", "", opt).ok)
        }
        assertEquals(listOf(15, 30, 45, 60, 90), OwnerForm.SESSION_MIN_OPTIONS)
    }

    @Test
    fun `validate success trims name and normalizes phone`() {
        val r = OwnerForm.validate("  دکتر سمیرا رضایی  ", "+989121234567", 45)
        assertTrue(r.ok)
        assertEquals("دکتر سمیرا رضایی", r.fullName)
        assertEquals("09121234567", r.phone)
        assertEquals(45, r.sessionMin)
    }
}
