package ir.sdt144.center.therapist.core

/**
 * ارقام فارسی/عربی → لاتین — برای پارس هر ورودی عددی کاربر (مرحلهٔ ۳ رودمپ: کیبورد عددی فارسی).
 * کاربر با کیبورد فارسی «۱۳۹۸» می‌نویسد؛ این لایه آن را قبل از پارس نرمال می‌کند.
 */
object Digits {

    private val MAP = mapOf(
        '۰' to '0', '۱' to '1', '۲' to '2', '۳' to '3', '۴' to '4',
        '۵' to '5', '۶' to '6', '۷' to '7', '۸' to '8', '۹' to '9',
        '٠' to '0', '١' to '1', '٢' to '2', '٣' to '3', '٤' to '4',
        '٥' to '5', '٦' to '6', '٧' to '7', '٨' to '8', '٩' to '9'
    )

    /** تبدیل همهٔ ارقام فارسی/عربی به لاتین؛ بقیهٔ کاراکترها دست‌نخورده */
    fun faToEn(input: String): String = buildString {
        input.forEach { ch -> append(MAP[ch] ?: ch) }
    }

    /** فقط ارقام لاتین — برای فیلدهای تلفن/تولد/ساعت/PIN */
    fun digitsOnly(input: String): String = faToEn(input).filter { it in '0'..'9' }
}
