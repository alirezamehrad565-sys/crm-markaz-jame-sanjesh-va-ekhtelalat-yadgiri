package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * تست هم‌ارزی موتور وکسلر — روی همان جدول نرم واقعی مرکز (wisc-norms.json در test resources).
 * مقادیر خام→خرد از جدول باند sq-8 با روش lookup کف‌محور موتور استخراج و با کد صحت‌سنجی شده است.
 */
class WechslerTest {

    private val norms: Wechsler.WiscNorms by lazy {
        val stream = javaClass.classLoader!!.getResourceAsStream("norms/wisc-norms.json")
            ?: throw IllegalStateException("norms resource missing")
        Wechsler.loadNorms(stream)
    }

    @Test
    fun `band for age clamps to 6 to 14`() {
        assertEquals("sq-6", Wechsler.bandForAge(5))
        assertEquals("sq-8", Wechsler.bandForAge(8))
        assertEquals("sq-14", Wechsler.bandForAge(15))
    }

    @Test
    fun `age from jalali dates`() {
        assertEquals(Triple(14, 6, 7), Wechsler.ageFromJalali(1405, 9, 24, 1398, 3, 10))
        assertEquals(Triple(0, 0, 0), Wechsler.ageFromJalali(1405, 9, 24, 1405, 9, 24))
    }

    @Test
    fun `scaled lookup from real norm table (sq-8, BD)`() {
        val raws = mapOf<String, Int?>(
            "BD" to 11, "SI" to null, "DS" to null, "PCn" to null, "CD" to null,
            "VC" to null, "LN" to null, "MR" to null, "CO" to null, "SS" to null,
            "PCm" to null, "CA" to null, "IN" to null, "AR" to null, "WR" to null
        )
        val s = Wechsler.scaledFor(norms, raws, years = 8)
        // جدول واقعی sq-8 BD: [0,1],[3,2],[4,4],[5,5],[6,6],[8,7],[11,8],[14,9],[17,10],[21,11],...
        assertEquals(8, s["BD"]) // raw=11 → کف: 11→8
        assertEquals(0, s["SI"])  // خام غایب → ۰
    }

    @Test
    fun `lookup is floor-based`() {
        val pairs = listOf(0 to 1, 0 to 2, 1 to 3, 10 to 10, 13 to 11)
        assertEquals(2, Wechsler.lookup(pairs, 0))   // تکرار کلید صفر → آخرین ردیف
        assertEquals(3, Wechsler.lookup(pairs, 1))
        assertEquals(3, Wechsler.lookup(pairs, 9))   // زیر کلید بعدی
        assertEquals(10, Wechsler.lookup(pairs, 11))
        assertEquals(11, Wechsler.lookup(pairs, 100)) // فراتر از آخرین کلید
    }

    @Test
    fun `gated substitutes only fill missing core`() {
        // همهٔ کلامی اصلی گرفته شده → جانشین IN صفر می‌شود
        val full = mapOf("SI" to 10, "VC" to 10, "CO" to 10, "IN" to 8)
        assertEquals(0, Wechsler.gatedSubstitutes(full)["IN"])
        // یکی از کلامی صفر است → جانشین IN نگه داشته می‌شود
        val gap = mapOf("SI" to 0, "VC" to 10, "CO" to 10, "IN" to 8)
        assertEquals(8, Wechsler.gatedSubstitutes(gap)["IN"])
    }

    @Test
    fun `index sums match members`() {
        val v = mapOf("BD" to 5, "SI" to 6, "DS" to 7, "PCn" to 4, "CD" to 3, "VC" to 6,
            "LN" to 5, "MR" to 5, "CO" to 6, "SS" to 4, "PCm" to 4, "CA" to 3, "IN" to 0, "AR" to 0, "WR" to 0)
        val sums = Wechsler.indexSums(v)
        assertEquals(18, sums["VCI"]) // 6+6+6+0+0
        assertEquals(18, sums["PRI"]) // 5+4+5+4
        assertEquals(12, sums["WMI"]) // 7+5+0
        assertEquals(10, sums["PSI"]) // 3+4+3
        assertEquals(58, sums["FSIQ"])
    }

    @Test
    fun `fsiq conversion is monotonic on real table`() {
        var last = -1
        for (total in 50..150) {
            val row = Wechsler.convertIndex(norms, "FSIQ", total)
            val scaled = row?.scaled ?: continue
            assertTrue("non-monotonic at $total", scaled >= last)
            last = scaled
        }
        assertTrue(last >= 100) // نزدیک جمع‌های بالا باید بالای ۱۰۰ برسد
    }

    @Test
    fun `analyze full profile`() {
        // خام‌ها طوری که همهٔ خردها ~۱۰ شوند (جمع شاخص‌ها ≈ ۱۰۰)
        val rawMap: Map<String, Int?> = Wechsler.SUBTEST_CODES.associateWith { code ->
            when (code) {
                "BD" -> 11 // → 10 در sq-7 (جدول واقعی: [11,10])
                else -> null
            }
        }
        val r = Wechsler.analyze(
            norms, rawMap,
            Jalali.JalaliParts(1405, 9, 24),
            Jalali.JalaliParts(1398, 3, 10)
        )
        assertEquals(7, r.age.years) // سن جلالی از 1405/9/24 تا 1398/3/10
        assertEquals("sq-7", r.age.band) // ۷ سال کامل — باند همان سال دقیق
        assertEquals(10, r.indices["FSIQ"]?.sum) // فقط BD با نمرهٔ ۱۰؛ بقیه خام غایب → صفر
    }
}
