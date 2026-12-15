package ir.sdt144.center.therapist.core

/**
 * گردش پروندهٔ مراجع — حکم کارفرما ۱۴۰۵/۹/۲۴: رودمپ از نگاه درمانگر.
 * منطق خالص (بدون Android) — قابل تست JVM؛ ذخیرهٔ تغییر مراحل در case_events (Room v۳).
 */
object CaseFlow {

    data class Stage(val key: String, val labelFa: String, val hintFa: String)

    val STAGES = listOf(
        Stage("intake", "پذیرش", "ثبت اولیهٔ مراجع و شرح شکایت"),
        Stage("screening", "غربالگری", "نمونه‌های غربالگری و پرسشنامه‌های کف"),
        Stage("assessment", "ارزیابی", "وکسلر و مسیر تشخیص بالینی"),
        Stage("protocol", "مداخله", "جلسات پروتکل و بانک تمرین"),
        Stage("followup", "پیگیری", "پیگیری پس از مداخله"),
        Stage("closed", "پایان پرونده", "پرونده بسته شد؛ بازگشایی فقط به پیگیری")
    )

    val ORDER: List<String> = STAGES.map { it.key }

    fun stageOf(key: String): Stage = STAGES.firstOrNull { it.key == key } ?: STAGES.first()
    fun labelOf(key: String): String = stageOf(key).labelFa
    fun hintOf(key: String): String = stageOf(key).hintFa
    fun index(key: String): Int = ORDER.indexOf(key).let { if (it < 0) 0 else it }

    /**
     * مقصدهای مجاز از مرحلهٔ فعلی:
     * - رو به جلو: هر تعداد مرحله (پرش مجاز است — واقعیت درمانی)
     * - رو به عقب: فقط یک مرحله (بازبینی)
     * - پایان پرونده: فقط بازگشایی به پیگیری
     */
    fun allowedTargets(current: String): List<String> {
        if (current == "closed") return listOf("followup")
        val i = index(current)
        val back = ORDER.getOrNull(i - 1)?.let { listOf(it) } ?: emptyList()
        return ORDER.drop(i + 1) + back
    }

    fun isAllowed(from: String, to: String): Boolean = to != from && to in allowedTargets(from)
}
