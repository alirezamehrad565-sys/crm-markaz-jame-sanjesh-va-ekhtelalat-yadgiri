package ir.sdt144.center.therapist.core

/**
 * پورت مدل و منطق خالص src/domain/exercise-bank/types.ts + pure.ts
 * (صفحه‌بندی و نرمال‌سازی عیناً؛ فیلتر فهرست در مرکز SQL است — معناشناسی معادل در کاتلین پیاده شده)
 */
object Exercises {

    enum class Format(val fa: String) {
        WORKSHEET("کاربرگ"), HOMEWORK("تکلیف"), GAME("بازی"), INSTRUCTION("راهنما"), FAMILY("خانواده‌محور");

        companion object {
            fun of(key: String): Format? = entries.firstOrNull { it.name.equals(key, ignoreCase = true) || it.fa == key }
        }
    }

    enum class Audience(val fa: String, val key: String) {
        CHILD("کودک", "child"), THERAPIST("درمانگر", "therapist"),
        FAMILY("خانواده", "family"), TEACHER("آموزگار", "teacher");

        companion object {
            fun of(key: String): Audience? = entries.firstOrNull { it.key == key }
        }
    }

    enum class Sort { NEWEST, UPDATED, ALPHA }

    data class FileMeta(val filename: String, val mime: String, val size: Long)

    data class TagRef(val id: String, val label: String)

    /** پورت ExerciseRecord — فیلدها عیناً (پیوست‌های چندگانهٔ مرکز برای مرحلهٔ انتقال ساده شدند) */
    data class ExerciseRecord(
        val id: String,
        val title: String,
        val description: String?,
        val format: Format,
        val published: Boolean,
        val externalUrl: String?,
        val audience: List<String>,
        val durationMinutes: Int?,
        val method: String?,
        val materials: String?,
        val easier: String?,
        val harder: String?,
        val executionNote: String?,
        val tags: List<TagRef>,
        val focus: List<String>,
        val files: List<FileMeta>,
        val createdBy: String,
        val coCreatedBy: String?,
        val createdAt: String,
        val updatedAt: String
    )

    /** پورت ListExercisesFilters */
    data class ListFilters(
        val q: String? = null,
        val format: Format? = null,
        val focus: List<String> = emptyList(),
        val audience: List<String> = emptyList(),
        val sort: Sort = Sort.NEWEST,
        val publishedOnly: Boolean = false,
        val page: Int = 1,
        val pageSize: Int = 20
    )

    data class ListResult(
        val items: List<ExerciseRecord>,
        val total: Int,
        val page: Int,
        val pageSize: Int,
        val totalPages: Int,
        val hasMore: Boolean
    )

    // ── پورت pure.ts ──

    fun normalizeExerciseTitle(raw: String): String = raw.replace(Regex("\\s+"), " ").trim()

    fun clampPage(page: Int?): Int = if (page != null && page >= 1) page else 1

    fun truncateLabel(raw: String, max: Int = 26): String {
        val s = raw.trim()
        return if (s.length <= max) s else s.take(max - 1) + "…"
    }

    fun pageWindow(total: Int, page: Int, pageSize: Int): Triple<Int, Int, Boolean> {
        val totalPages = maxOf(1, kotlin.math.ceil(total.toDouble() / pageSize).toInt())
        val safePage = minOf(page, totalPages)
        return Triple(safePage, (safePage - 1) * pageSize, safePage < totalPages)
    }

    /** معناشناسی معادل list سمت مرکز — برای بانک محلی Room */
    fun applyFilters(all: List<ExerciseRecord>, f: ListFilters): ListResult {
        var items = all.asSequence()
        if (f.publishedOnly) items = items.filter { it.published }
        f.format?.let { fmt -> items = items.filter { it.format == fmt } }
        if (f.audience.isNotEmpty()) items = items.filter { rec -> rec.audience.any { it in f.audience } }
        if (f.focus.isNotEmpty()) items = items.filter { rec -> rec.focus.any { it in f.focus } }
        f.q?.takeIf { it.isNotBlank() }?.let { q ->
            val needle = q.trim().lowercase()
            items = items.filter { rec ->
                (rec.title + " " + (rec.description ?: "") + " " + rec.tags.joinToString(" ") { it.label })
                    .lowercase().contains(needle)
            }
        }
        val filtered = items.toList()
        val sorted = when (f.sort) {
            Sort.NEWEST, Sort.UPDATED -> filtered.sortedByDescending { it.updatedAt }
            Sort.ALPHA -> filtered.sortedBy { it.title }
        }
        val (page, _, hasMore) = pageWindow(sorted.size, clampPage(f.page), f.pageSize)
        val from = (page - 1) * f.pageSize
        val slice = sorted.drop(from).take(f.pageSize)
        return ListResult(slice, sorted.size, page, f.pageSize, maxOf(1, kotlin.math.ceil(sorted.size.toDouble() / f.pageSize).toInt()), hasMore)
    }
}
