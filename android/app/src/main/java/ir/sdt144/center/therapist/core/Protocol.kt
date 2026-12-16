package ir.sdt144.center.therapist.core

/**
 * هستهٔ خالص پروتکل درمانی — ترکیب مرتب کارت‌های کتابخانه برای جلسه‌به‌جلسه.
 * برندهٔ مسابقهٔ طراحی موج «کتابخانه» (طرح کتابخانه‌محور + عنوان‌های لحظه‌ای از طرح جریان‌محور).
 * بی‌وابستگی اندروید؛ Room و UI فقط ذخیره/نمایش.
 */
object Protocol {

    /** گام پروتکل — ارجاع مرتب به کارت کتابخانه؛ عنوان کارت هنگام نمایش از کتابخانه گرفته می‌شود */
    data class StepRef(
        val cardId: String,
        val orderIndex: Int,              // 0..n-1 پیوسته — قرارداد reorder
        val sessionNumber: Int? = null,   // null = همهٔ جلسات؛ else جلسهٔ n (از ۱)
        val dosage: String? = null,       // «۲×۱۰ دقیقه»
        val note: String? = null
    )

    data class ProtocolRecord(
        val id: String,
        val title: String,
        val goal: String?,
        val published: Boolean,
        val origin: Library.Origin,
        val sourceOrigin: String = "",
        val sourceId: String? = null,
        val version: Int = 1,
        val tags: List<String> = emptyList(),
        val focus: List<String> = emptyList(),
        val steps: List<StepRef> = emptyList(),
        val createdBy: String = "",
        val createdAt: String = "",
        val updatedAt: String = ""
    )

    /** جابه‌جایی گام از→به؛ خروجی همیشه orderIndex پیوستهٔ 0..n-1 */
    fun reorder(steps: List<StepRef>, from: Int, to: Int): List<StepRef> {
        if (steps.isEmpty()) return steps
        val f = from.coerceIn(0, steps.size - 1)
        val t = to.coerceIn(0, steps.size - 1)
        if (f == t) return reindex(steps)
        val m = steps.toMutableList()
        val item = m.removeAt(f)
        m.add(t, item)
        return reindex(m)
    }

    private fun reindex(steps: List<StepRef>): List<StepRef> =
        steps.mapIndexed { i, s -> s.copy(orderIndex = i) }

    /** گامِ کارتِ ناموجود یا ترتیب تکراری = ایراد؛ خروجی خالی = معتبر */
    fun validate(steps: List<StepRef>, cardExists: (String) -> Boolean): List<String> {
        val issues = mutableListOf<String>()
        if (steps.isEmpty()) issues += "پروتکل بدون گام معنا ندارد."
        steps.forEach { s ->
            if (!cardExists(s.cardId)) issues += "کارت گام ${Jalali.faDigits(s.orderIndex + 1)} در کتابخانه نیست."
        }
        val dup = steps.groupBy { it.orderIndex }.filterValues { it.size > 1 }.keys
        if (dup.isNotEmpty()) {
            issues += "ترتیب تکراری گام‌ها: " + dup.sorted().joinToString("، ") { Jalali.faDigits(it + 1) }
        }
        return issues
    }

    /**
     * برنامهٔ جلسه‌به‌جلسه — گامِ sessionNumber=null در همهٔ جلسات تکرار می‌شود.
     * خروجی مرتب بر کلید جلسه؛ فقط جلساتی که گام دارند.
     */
    fun sessionPlan(
        steps: List<StepRef>,
        totalSessions: Int,
        cardTitleOf: (String) -> String
    ): Map<Int, List<String>> {
        val out = sortedMapOf<Int, MutableList<String>>()
        for (session in 1..maxOf(1, totalSessions)) {
            val lines = steps
                .filter { it.sessionNumber == null || it.sessionNumber == session }
                .sortedBy { it.orderIndex }
                .map { g -> cardTitleOf(g.cardId) + (g.dosage?.let { " ($it)" } ?: "") }
            if (lines.isNotEmpty()) out[session] = lines.toMutableList()
        }
        return out
    }
}
