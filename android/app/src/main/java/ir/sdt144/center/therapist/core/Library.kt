package ir.sdt144.center.therapist.core

/**
 * هستهٔ خالص «کتابخانه» — یک مرجع واحد برای کل محتوای درمانگر (کارت + پروتکل).
 * کشف محتوا با یک جست‌وجو؛ تفسیر «حالت مشتق» فقط همین‌جاست (publishedOnly فقط روی خودی اثر دارد).
 */
object Library {

    enum class Origin(val fa: String) { OWN("خودم"), RECEIVED("دریافتی"), NETWORK_PICK("منتخب شبکه") }

    /** حالت مشتق — ستون جداگانه ذخیره نمی‌شود؛ lifecycleOf تنها نقطهٔ تفسیر published */
    enum class Lifecycle(val fa: String) { DRAFT("پیش‌نویس"), PUBLISHED("منتشرشده"), RECEIVED("دریافتی"), NETWORK_PICK("منتخب شبکه") }

    fun lifecycleOf(origin: Origin, published: Boolean): Lifecycle = when (origin) {
        Origin.RECEIVED -> Lifecycle.RECEIVED
        Origin.NETWORK_PICK -> Lifecycle.NETWORK_PICK
        Origin.OWN -> if (published) Lifecycle.PUBLISHED else Lifecycle.DRAFT
    }

    /** آیتم فهرست یکپارچه — key ترکیبی برای LazyColumn؛ searchText در UI ساخته می‌شود */
    data class Item(
        val key: String,                        // "c:<id>" کارت | "p:<id>" پروتکل
        val id: String,
        val isProtocol: Boolean,
        val title: String,
        val subtitleFa: String,                 // «کاربرگ» / «۵ گام»
        val origin: Origin,
        val published: Boolean,
        val version: Int,
        val sourceOrigin: String,
        val format: Exercises.Format?,          // فقط کارت
        val searchText: String,
        val updatedAt: String
    )

    data class Filters(
        val q: String? = null,
        val origin: Origin? = null,
        val lifecycle: Lifecycle? = null,       // زیرچیپ «خودم»: پیش‌نویس/منتشرشده
        val protocolOnly: Boolean? = null,
        val format: Exercises.Format? = null,
        val publishedOnly: Boolean = false,     // قرارداد: رکورد غیر-خودی هرگز برنمی‌گردد
        val sort: Exercises.Sort = Exercises.Sort.NEWEST,
        val page: Int = 1,
        val pageSize: Int = 20
    )

    data class MergedResult(val items: List<Item>, val total: Int, val page: Int, val hasMore: Boolean)

    /** فهرست یکپارچهٔ کارت+پروتکل — یک جست‌وجو روی همهٔ محتوا، مرتب و صفحه‌بندی مشترک */
    fun mergeAndFilter(cards: List<Item>, protocols: List<Item>, f: Filters): MergedResult {
        var items = (cards + protocols).asSequence()
        if (f.protocolOnly != null) items = items.filter { it.isProtocol == f.protocolOnly }
        f.origin?.let { o -> items = items.filter { it.origin == o } }
        f.lifecycle?.let { lc -> items = items.filter { lifecycleOf(it.origin, it.published) == lc } }
        f.format?.let { fmt -> items = items.filter { !it.isProtocol && it.format == fmt } }
        if (f.publishedOnly) {
            items = items.filter { it.origin == Origin.OWN && it.published }
        }
        f.q?.takeIf { it.isNotBlank() }?.let { q ->
            val needle = q.trim().lowercase()
            items = items.filter { it.searchText.lowercase().contains(needle) }
        }
        val filtered = items.toList()
        val sorted = when (f.sort) {
            Exercises.Sort.NEWEST, Exercises.Sort.UPDATED -> filtered.sortedByDescending { it.updatedAt }
            Exercises.Sort.ALPHA -> filtered.sortedBy { it.title }
        }
        val (page, _, hasMore) = Exercises.pageWindow(sorted.size, Exercises.clampPage(f.page), f.pageSize)
        val slice = sorted.drop((page - 1) * f.pageSize).take(f.pageSize)
        return MergedResult(slice, sorted.size, page, hasMore)
    }

    /** دروازهٔ انتشار — خروجی خالی = مجاز؛ همان Dialog گیت‌دار برای کارت و پروتکل */
    fun validateForPublish(
        isProtocol: Boolean,
        title: String,
        goal: String?,
        card: Exercises.ExerciseRecord?,
        steps: List<Protocol.StepRef>,
        cardExists: (String) -> Boolean
    ): List<String> {
        val issues = mutableListOf<String>()
        if (title.trim().length < 3) issues += "عنوان دست‌کم ۳ نویسه باشد."
        if (isProtocol) {
            if (goal.isNullOrBlank()) issues += "هدف درمانی را بنویسید."
            issues += Protocol.validate(steps, cardExists)
            if (steps.size < 2) issues += "پروتکل برای انتشار دست‌کم ۲ گام لازم دارد."
        } else {
            val c = card ?: return issues + "رکورد کارت یافت نشد."
            if (c.audience.isEmpty()) issues += "مخاطب کارت را مشخص کنید."
            if (c.durationMinutes == null) issues += "مدت دقیقه را بنویسید."
            if (c.method.isNullOrBlank() && c.executionNote.isNullOrBlank()) {
                issues += "روش اجرا یا نکتهٔ اجرا لازم است."
            }
        }
        return issues
    }

    /** شمارندهٔ چیپ‌های وضعیت — الگوی حفر TodayScreen */
    data class Counters(
        val all: Int, val own: Int, val received: Int, val networkPick: Int,
        val drafts: Int, val published: Int
    )

    fun counters(items: List<Item>): Counters = Counters(
        all = items.size,
        own = items.count { it.origin == Origin.OWN },
        received = items.count { it.origin == Origin.RECEIVED },
        networkPick = items.count { it.origin == Origin.NETWORK_PICK },
        drafts = items.count { lifecycleOf(it.origin, it.published) == Lifecycle.DRAFT },
        published = items.count { lifecycleOf(it.origin, it.published) == Lifecycle.PUBLISHED }
    )
}
