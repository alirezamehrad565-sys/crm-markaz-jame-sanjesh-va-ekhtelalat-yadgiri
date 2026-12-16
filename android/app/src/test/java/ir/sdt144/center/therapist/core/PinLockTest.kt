package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** قفل PIN اپ — مرحلهٔ ۳ رودمپ */
class PinLockTest {

    @Test
    fun `length rules 4 to 6`() {
        assertFalse(PinLock.isValid("123"))
        assertTrue(PinLock.isValid("1234"))
        assertTrue(PinLock.isValid("123456"))
        assertFalse(PinLock.isValid("1234567"))
    }

    @Test
    fun `non-digits rejected`() {
        assertFalse(PinLock.isValid("12a4"))
        assertFalse(PinLock.isValid(""))
        assertFalse(PinLock.isValid("۱۲۳۴")) // قبل از نرمال‌سازی
    }

    @Test
    fun `normalize accepts persian keypad input`() {
        assertEquals("1234", PinLock.normalize("۱۲۳۴"))
        assertEquals("1234", PinLock.normalize(" 1 2 3 4 "))
    }

    @Test
    fun `hash deterministic and salt-sensitive`() {
        val s1 = PinLock.newSalt()
        val s2 = PinLock.newSalt()
        assertEquals(PinLock.hash("1234", s1), PinLock.hash("1234", s1))
        assertNotEquals(PinLock.hash("1234", s1), PinLock.hash("1234", s2))
        assertNotEquals(s1, s2)
        assertEquals(64, PinLock.hash("1234", s1).length) // hex sha-256
    }

    @Test
    fun `verify accepts correct pin including persian digits`() {
        val salt = PinLock.newSalt()
        val h = PinLock.hash("9876", salt)
        assertTrue(PinLock.verify("9876", salt, h))
        assertTrue(PinLock.verify("۹۸۷۶", salt, h)) // ورودی کیبورد فارسی
    }

    @Test
    fun `verify rejects wrong pin and malformed input`() {
        val salt = PinLock.newSalt()
        val h = PinLock.hash("9876", salt)
        assertFalse(PinLock.verify("9877", salt, h))
        assertFalse(PinLock.verify("12", salt, h))
        assertFalse(PinLock.verify("9876", "", h))
        assertFalse(PinLock.verify("9876", salt, ""))
    }
}
