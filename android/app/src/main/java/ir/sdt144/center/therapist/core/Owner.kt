package ir.sdt144.center.therapist.core

/**
 * حکم کارفرما ۱۴۰۵/۹/۲۴ — اپ مستقل شخصی: دیتابیس فقط یک فرم ثبت‌نام از صاحب اپ می‌گیرد؛
 * بعد از ثبت‌نام، تقویم و مدیریت مراجع به‌صورت کامل محلی استفاده می‌شود.
 * منطق خالص (بدون Android) — قابل تست JVM.
 */
object OwnerForm {

    /** گزینه‌های مجاز مدت جلسه — مضرب اسلات ۱۵ دقیقه‌ای موتور تعارض */
    val SESSION_MIN_OPTIONS = listOf(15, 30, 45, 60, 90)
    const val DEFAULT_SESSION_MIN = 30

    data class Result(
        val ok: Boolean,
        val error: String? = null,
        val fullName: String = "",
        val phone: String = "",
        val sessionMin: Int = DEFAULT_SESSION_MIN
    )

    /** نرمال‌سازی تلفن همراه ایران: +98/98/09/9… → 09xxxxxxxxx؛ نامعتبر → null */
    fun normalizePhone(raw: String): String? {
        val d = raw.filter { it.isDigit() }
        val candidate = when {
            d.startsWith("98") && d.length == 12 -> "0" + d.drop(2)
            d.startsWith("09") && d.length == 11 -> d
            d.startsWith("9") && d.length == 10 -> "0$d"
            else -> null
        }
        val re = Regex("^09\\d{9}$")
        return if (candidate != null && re.matches(candidate)) candidate else null
    }

    /**
     * اعتبارسنجی فرم ثبت‌نام. نام لازم است؛ تلفن اگر پر شود باید موبایل معتبر باشد؛
     * مدت جلسه باید از گزینه‌های مجاز باشد.
     */
    fun validate(fullName: String, phone: String, sessionMin: Int): Result = when {
        fullName.isBlank() -> Result(false, "نام و نام خانوادگی لازم است")
        sessionMin !in SESSION_MIN_OPTIONS ->
            Result(false, "مدت جلسه باید یکی از ${SESSION_MIN_OPTIONS.joinToString("، ")} دقیقه باشد")
        phone.isNotBlank() && normalizePhone(phone) == null ->
            Result(false, "تلفن همراه معتبر نیست (نمونهٔ درست: ۰۹۱۲۳۴۵۶۷۸۹)")
        else -> Result(
            ok = true,
            fullName = fullName.trim(),
            phone = normalizePhone(phone) ?: "",
            sessionMin = sessionMin
        )
    }
}
