package ir.sdt144.center.therapist.core

import kotlin.math.roundToInt
import kotlin.random.Random

/**
 * ماژول بازی آفلاین «شولته ۵×۵» — منطق خالص قابل تست JVM.
 * هم‌قرانداد با لایهٔ سادهٔ موتور تحلیل بازی مرکز (docs/games/GAME-ANALYSIS-ENGINE.fa.md):
 * خروجی برای درمانگر = status_kind + headline_fa.
 */
object Schulte {

    const val GAME_KEY = "schulte_5x5"
    const val GRID_N = 25

    /** جدول کامل و بدون تکرار ۱ تا ۲۵ */
    fun newGrid(random: Random = Random.Default): List<Int> {
        val grid = (1..GRID_N).toMutableList()
        grid.shuffle(random)
        return grid
    }

    fun isValidGrid(grid: List<Int>): Boolean =
        grid.size == GRID_N && grid.sorted() == (1..GRID_N).toList()

    /** امتیاز: هدف‌ها × ۱۰۰۰ تقسیم بر (ثانیه + ۳×خطا) — خطا سه‌برابر جریمه می‌شود */
    fun score(elapsedMs: Long, errors: Int, n: Int = GRID_N): Int {
        val sec = elapsedMs.coerceAtLeast(1L) / 1000.0
        return ((n * 1000.0) / (sec + errors * 3.0)).roundToInt().coerceIn(1, 100000)
    }

    data class Headline(val statusKind: String, val headlineFa: String)

    /** لایهٔ سادهٔ تحلیل — همان قرارداد headline_fa / status_kind مرکز */
    fun headline(elapsedMs: Long, errors: Int, n: Int = GRID_N): Headline {
        val perTargetSec = (elapsedMs.coerceAtLeast(1L) / 1000.0) / n
        val kind = when {
            errors == 0 && perTargetSec <= 0.8 -> "good"
            errors <= 2 && perTargetSec <= 1.2 -> "normal"
            else -> "watch"
        }
        val fa = when (kind) {
            "good" -> "سرعت و دقت خوب — ادامهٔ تمرین با همین سطح"
            "normal" -> "در محدودهٔ طبیعی — با تمرین منظم بهتر می‌شود"
            else -> "نیاز به توجه — زمان یا خطاها بالاست"
        }
        return Headline(kind, fa)
    }

    /** بهترین رکورد از میان امتیازها (مبنای مسابقهٔ شخصی) — خالی = null */
    fun bestOf(scores: List<Int>): Int? = scores.maxOrNull()

    /**
     * برچسب روند مسابقه — امتیازها از جدید به قدیم (ترتیب کوئری‌های DAO).
     * مقایسهٔ میانگین ۳ جلسهٔ اخیر با جلسه‌های قبل؛ زیر ۴ جلسه معنا ندارد.
     */
    fun trendLabel(scores: List<Int>): String {
        if (scores.size < 4) return "کم‌نمونه"
        val recent = scores.take(3).average()
        val older = scores.drop(3).average()
        return when {
            recent >= older * 1.1 -> "رو به بهبود"
            recent <= older * 0.9 -> "رو به افت"
            else -> "ثابت"
        }
    }
}
