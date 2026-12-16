package ir.sdt144.center.therapist.core

/**
 * ماژول سنجش روزانه (درخواست ۱۴۰۵/۹/۲۴) — ثبت روزانهٔ عملکرد مراجع در پنج حوزهٔ پایه
 * با مقیاس ۰ تا ۴. خروجی تحلیل همان قرارداد موتور مرکز: status_kind + headline_fa.
 * منطق خالص JVM — بدون وابستگی به اندروید؛ ثبت در تب «ارزیابی»، بخش سوم.
 */
object DailyCheck {

    const val SCALE_MIN = 0
    const val SCALE_MAX = 4

    data class Domain(val key: String, val labelFa: String)

    /** پنج حوزهٔ پایهٔ سنجش روزانه مرکز */
    val DOMAINS = listOf(
        Domain("reading", "خواندن"),
        Domain("spelling", "نوشتن و املاء"),
        Domain("math", "ریاضی"),
        Domain("attention", "توجه و تمرکز"),
        Domain("motor", "حرکت ظریف دست")
    )

    /** برچسب امتیازهای ۰ تا ۴ */
    val SCALE_LABELS = listOf("خیلی ضعیف", "ضعیف", "متوسط", "خوب", "عالی")

    fun labelOf(key: String): String =
        DOMAINS.firstOrNull { it.key == key }?.labelFa ?: key

    data class Entry(val domain: String, val score: Int)

    /** اعتبار ثبت: حداقل یک حوزه، امتیاز در بازه، بدون حوزهٔ تکراری یا ناشناخته */
    fun validate(entries: List<Entry>): Boolean =
        entries.isNotEmpty() &&
            entries.all { it.score in SCALE_MIN..SCALE_MAX } &&
            entries.map { it.domain }.toSet().size == entries.size &&
            entries.all { e -> DOMAINS.any { it.key == e.domain } }

    fun mean(entries: List<Entry>): Double =
        if (entries.isEmpty()) 0.0
        else entries.sumOf { it.score }.toDouble() / entries.size

    data class Headline(val statusKind: String, val headlineFa: String)

    /** قرارداد موتور تحلیل مرکز — میانگین ۳/۵ و بالاتر خوب، ۲/۵ تا ۳/۴ معمولی، پایین‌تر نیازمند توجه */
    fun headline(entries: List<Entry>): Headline {
        val m = mean(entries)
        val kind = when {
            m >= 3.5 -> "good"
            m >= 2.5 -> "normal"
            else -> "watch"
        }
        val fa = when (kind) {
            "good" -> "سطح امروز خوب — روند تمرین حفظ شود"
            "normal" -> "در محدودهٔ متوسط — حوزه‌های ضعیف‌تر را غنی‌تر تمرین کنید"
            else -> "نیاز به توجه — ثبت امروز پایین‌تر از سطح مطلوب است"
        }
        return Headline(kind, fa)
    }

    /** ضعیف‌ترین حوزهٔ ثبت امروز — راهنمای تمرین فردا */
    fun weakest(entries: List<Entry>): Domain? =
        entries.minByOrNull { it.score }?.let { e -> DOMAINS.firstOrNull { it.key == e.domain } }

    /** قوی‌ترین حوزهٔ ثبت امروز */
    fun strongest(entries: List<Entry>): Domain? =
        entries.maxByOrNull { it.score }?.let { e -> DOMAINS.firstOrNull { it.key == e.domain } }
}
