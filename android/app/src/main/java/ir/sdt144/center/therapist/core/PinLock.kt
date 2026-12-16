package ir.sdt144.center.therapist.core

import java.security.MessageDigest
import java.security.SecureRandom

/**
 * قفل اپ با رمز عددی ۴–۶ رقمی (مرحلهٔ ۳ رودمپ: PIN و قفل اپ).
 * منطق خالص JVM: hash SHA-256 با salt تصادفی + مقایسهٔ ثابت‌زمان؛
 * Keystore/بایومتریک برای داده‌های حساس‌تر به موج بعدی می‌ماند.
 */
object PinLock {

    const val MIN_LEN = 4
    const val MAX_LEN = 6

    /** نرمال‌سازی ورودی: ارقام فارسی→لاتین و حذف هر کاراکتر غیررقمی */
    fun normalize(input: String): String = Digits.digitsOnly(input)

    fun isValid(pin: String): Boolean =
        pin.length in MIN_LEN..MAX_LEN && pin.all { it in '0'..'9' }

    /** salt هگز ۱۶ نویسه‌ای تصادفی */
    fun newSalt(): String {
        val bytes = ByteArray(8)
        SecureRandom().nextBytes(bytes)
        return bytes.joinToString("") { String.format(java.util.Locale.ROOT, "%02x", it) }
    }

    /** hash = SHA-256(salt + ":" + pin) به صورت هگز */
    fun hash(pin: String, salt: String): String {
        require(isValid(pin)) { "INVALID_PIN" }
        val digest = MessageDigest.getInstance("SHA-256").digest((salt + ":" + pin).toByteArray())
        return digest.joinToString("") { String.format(java.util.Locale.ROOT, "%02x", it) }
    }

    /** مقایسهٔ ثابت‌زمان — هم ارقام فارسی ورودی را نرمال می‌کند */
    fun verify(input: String, salt: String, expectedHash: String): Boolean {
        val pin = normalize(input)
        if (!isValid(pin) || salt.isBlank() || expectedHash.isBlank()) return false
        return MessageDigest.isEqual(
            hash(pin, salt).toByteArray(),
            expectedHash.lowercase().toByteArray()
        )
    }
}
