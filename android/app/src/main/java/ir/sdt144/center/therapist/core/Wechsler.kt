package ir.sdt144.center.therapist.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.serializer
import java.io.InputStream

/**
 * پورت هستهٔ src/domain/wechsler-engine/engine.js روی دادهٔ assets/norms/wisc-norms.json.
 * lookup = کف‌محور (آخرین کلید ≤ مقدار) — همان رفتار مرکز؛ جستجوی نماد/خط زنی با کدِ ستون‌های خود مرکز.
 */
object Wechsler {

    const val NORM_MIN_AGE = 6
    const val NORM_MAX_BAND = 14

    val SUBTEST_FA = mapOf(
        "BD" to "تکمیل تصاویر", "SI" to "تشابهات", "DS" to "واژگان", "PCn" to "ادراک",
        "CD" to "مفاهیم تصویری", "VC" to "استدلال کلامی", "LN" to "فراخنای ارقام",
        "MR" to "توالی عدد-حرف", "CO" to "جستجوی نماد", "SS" to "سرعت پردازش",
        "PCm" to "استدلال تصویری", "CA" to "حساب", "IN" to "رمزگذاری",
        "AR" to "طراحی مکعب", "WR" to "خط زنی"
    )

    val SUBTEST_CODES = SUBTEST_FA.keys.toList()

    val INDEX_MEMBERS: Map<String, List<String>> = mapOf(
        "VCI" to listOf("SI", "VC", "CO", "IN", "WR"),
        "PRI" to listOf("BD", "PCn", "MR", "PCm"),
        "WMI" to listOf("DS", "LN", "AR"),
        "PSI" to listOf("CD", "SS", "CA"),
        "FSIQ" to SUBTEST_CODES
    )

    val GAI_MEMBERS = listOf("SI", "VC", "CO", "BD", "PCn", "MR")

    val INDEX_SPEC_FA = mapOf(
        "VCI" to "درک کلامی", "PRI" to "استدلال ادراکی", "WMI" to "حافظه فعال",
        "PSI" to "سرعت پردازش", "FSIQ" to "مقیاس کامل"
    )

    const val VALID_FA = "معتبر"
    const val INVALID_FA = "نامعتبر"

    // ── مدل دادهٔ نرم‌ها ──

    @Serializable
    data class SubtestDef(val code: String, val col: String = "", val fa: String = "")

    @Serializable
    data class IndexRow(val sum: Int, val scaled: Int, val percentile: String? = null, val ci95: String? = null) // percentile در جدول نُرم واقعی رشتهٔ «&lt;.1» هم دارد

    @Serializable
    data class IndexTable(val rows: List<IndexRow> = emptyList())

    @Serializable
    data class WiscNorms(
        val subtests: List<SubtestDef> = emptyList(),
        val bands: Map<String, Map<String, List<List<Int>>>> = emptyMap(),
        val indices: Map<String, IndexTable> = emptyMap()
    )

    fun parseNorms(text: String): WiscNorms = Json { ignoreUnknownKeys = true; isLenient = true }.decodeFromString(serializer(), text)

    fun loadNorms(stream: InputStream): WiscNorms = parseNorms(stream.readBytes().decodeToString())

    // ── توابع پایه (پورت مستقیم) ──

    /** پورت lookup — آخرین نتیجه با کلید ≤ مقدار */
    fun lookup(pairs: List<Pair<Int, Int>>, value: Int): Int? {
        var best: Int? = null
        for ((key, res) in pairs) {
            if (key <= value) best = res else break
        }
        return best
    }

    /** پورت num — نرمال‌سازی نویسه‌های <> و رشته */
    fun num(x: Any?): Int {
        if (x == null) return 0
        if (x is Boolean) return if (x) 1 else 0
        if (x is Number) return x.toInt()
        val t = x.toString().replace(Regex("^[<>.\\s]+"), "").trim()
        return t.toDoubleOrNull()?.toInt() ?: 0
    }

    fun bandForAge(years: Int): String = "sq-${years.coerceIn(NORM_MIN_AGE, NORM_MAX_BAND)}"

    data class WiscAge(val days: Int, val months: Int, val years: Int, val band: String)

    /** پورت ageFromJalali — همان انشعاب‌بندی مرکز روی تاریخ جلالی آزمون و تولد */
    fun ageFromJalali(ty: Int, tm: Int, td: Int, by: Int, bm: Int, bd: Int): Triple<Int, Int, Int> {
        val i8: Int = if (td >= bd) td - bd else td + 30 - bd
        val j8: Int = when {
            tm <= bm && td < bd -> tm - 1 + 12 - bm
            tm < bm -> tm + 12 - bm
            td < bd -> tm - 1 - bm
            bd > td && tm - 1 >= bm -> tm - bm
            else -> tm - bm
        }
        val k8: Int = when {
            tm < bm -> ty - 1 - by
            tm > bm -> ty - by
            tm == bm && td >= bd -> ty - by
            tm == bm && td < bd -> ty - 1 - by
            else -> ty - by
        }
        return Triple(i8, j8, k8)
    }

    fun wiscAge(testDate: Jalali.JalaliParts, birthDate: Jalali.JalaliParts): WiscAge {
        val (i8, j8, k8) = ageFromJalali(testDate.jy, testDate.jm, testDate.jd, birthDate.jy, birthDate.jm, birthDate.jd)
        return WiscAge(i8, j8, k8, bandForAge(k8))
    }

    // ── نمرهٔ خرد و شاخص‌ها ──

    /** پورت scaledFor — جدول باند سنی؛ خام غایب یا جدول غایب → صفر */
    fun scaledFor(norms: WiscNorms, rawScores: Map<String, Int?>, years: Int): Map<String, Int> {
        val band = bandForAge(years)
        val table = norms.bands[band] ?: emptyMap()
        val out = mutableMapOf<String, Int>()
        for (code in SUBTEST_CODES) {
            val raw = rawScores[code]
            val pairs = table[code]
            if (raw == null || pairs == null) {
                out[code] = 0
                continue
            }
            val hit = lookup(pairs.map { it[0] to it[1] }, raw)
            out[code] = hit ?: 0
        }
        return out
    }

    private fun anyZero(s: Map<String, Int>, codes: List<String>): Boolean = codes.any { s[it] == 0 }

    /** پورت gatedSubstitutes — آزمون‌های جانشین فقط وقتی مجازند که آزمون‌های اصلی گرفته شده باشند */
    fun gatedSubstitutes(s: Map<String, Int>): Map<String, Int> {
        val v = s.toMutableMap()
        v["PCm"] = if (anyZero(s, listOf("BD", "PCn", "MR"))) s["PCm"] ?: 0 else 0
        v["CA"] = if (anyZero(s, listOf("CD", "SS"))) s["CA"] ?: 0 else 0
        v["IN"] = if (anyZero(s, listOf("SI", "VC", "CO"))) s["IN"] ?: 0 else 0
        v["AR"] = if (anyZero(s, listOf("DS", "LN"))) s["AR"] ?: 0 else 0
        val verbalGap = anyZero(s, listOf("SI", "VC", "CO"))
        v["WR"] = if (verbalGap && (v["IN"] ?: 0) == 0) s["WR"] ?: 0 else 0
        return v
    }

    /** پورت indexSums — جمع نمرهٔ خرد هر شاخص روی نسخهٔ گیت‌شده */
    fun indexSums(v: Map<String, Int>): Map<String, Int> = mapOf(
        "VCI" to listOf("SI", "VC", "CO", "IN", "WR").sumOf { v[it] ?: 0 },
        "PRI" to listOf("BD", "PCn", "MR", "PCm").sumOf { v[it] ?: 0 },
        "WMI" to listOf("DS", "LN", "AR").sumOf { v[it] ?: 0 },
        "PSI" to listOf("CA", "SS", "CD").sumOf { v[it] ?: 0 },
        "FSIQ" to SUBTEST_CODES.sumOf { v[it] ?: 0 }
    )

    data class IndexResult(val sum: Int, val fa: String, val scaled: Int?, val percentile: String?, val ci95: String?)

    /** پورت convertIndex — تبدیل جمع به نمرهٔ معیار/صدکی/فاصلهٔ اطمینان از جدول شاخص */
    fun convertIndex(norms: WiscNorms, tableKey: String, total: Int): IndexRow? {
        val rows = norms.indices[tableKey]?.rows ?: return null
        var best: IndexRow? = null
        for (r in rows) {
            if (r.sum <= total) best = r else break
        }
        return best
    }

    fun indexScores(norms: WiscNorms, sums: Map<String, Int>): Map<String, IndexResult> {
        val out = mutableMapOf<String, IndexResult>()
        for (key in listOf("VCI", "PRI", "WMI", "PSI", "FSIQ")) {
            val total = sums[key] ?: 0
            val hit = convertIndex(norms, key, total)
            out[key] = IndexResult(
                sum = total,
                fa = INDEX_SPEC_FA[key] ?: key,
                scaled = hit?.scaled,
                percentile = hit?.percentile,
                ci95 = hit?.ci95
            )
        }
        return out
    }

    data class GaiResult(val total: Int, val scaled: Int?, val validity: String)

    /** پورت gaiResult — شاخص توان عمومی با اعتبارسنجی پراکندگی (اختلاف > ۲۳ → نامعتبر) */
    fun gaiResult(norms: WiscNorms, s: Map<String, Int>, vciScaled: Int?, priScaled: Int?): GaiResult {
        val total = GAI_MEMBERS.sumOf { s[it] ?: 0 }
        val hit = convertIndex(norms, "GAI", total)
        val diff = Math.abs((vciScaled ?: 0) - (priScaled ?: 0))
        val validity = if (diff > 23) INVALID_FA else VALID_FA
        return GaiResult(total, hit?.scaled, validity)
    }

    // ── تحلیل کامل ──

    data class WechslerResult(
        val age: WiscAge,
        val scaledRaw: Map<String, Int>,
        val scaled: Map<String, Int>,
        val gatedAway: List<String>,
        val indices: Map<String, IndexResult>,
        val gai: GaiResult?
    )

    fun analyze(norms: WiscNorms, rawScores: Map<String, Int?>, testDate: Jalali.JalaliParts, birthDate: Jalali.JalaliParts): WechslerResult {
        val age = wiscAge(testDate, birthDate)
        val s = scaledFor(norms, rawScores, age.years)
        val v = gatedSubstitutes(s)
        val gatedAway = SUBTEST_CODES.filter { (v[it] ?: 0) == 0 && (s[it] ?: 0) != 0 }
        val sums = indexSums(v)
        val idx = indexScores(norms, sums)
        val gai = gaiResult(norms, s, idx["VCI"]?.scaled, idx["PRI"]?.scaled)
        return WechslerResult(age, s, v, gatedAway, idx, gai)
    }
}
