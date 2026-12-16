package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** هستهٔ خالص کتابخانه — فهرست یکپارچه، فیلترها، دروازهٔ انتشار و شمارنده‌ها */
class LibraryTest {

    private fun item(
        key: String, title: String, isProtocol: Boolean = false,
        origin: Library.Origin = Library.Origin.OWN, published: Boolean = false,
        format: Exercises.Format? = Exercises.Format.WORKSHEET,
        search: String = title, updatedAt: String = "1405-01-0" + (key.length % 9 + 1)
    ) = Library.Item(
        key = key, id = key.removePrefix("c:").removePrefix("p:"), isProtocol = isProtocol,
        title = title, subtitleFa = "", origin = origin, published = published, version = 1,
        sourceOrigin = if (origin == Library.Origin.OWN) "" else "مرکز نمونه",
        format = format, searchText = search, updatedAt = updatedAt
    )

    @Test
    fun `merge and filter searches across cards and protocols`() {
        val cards = listOf(
            item("c:1", "مثلث حروف"),
            item("c:2", "توجه پیوسته", format = Exercises.Format.GAME)
        )
        val protocols = listOf(item("p:9", "پروتکل توجه", isProtocol = true))
        val r = Library.mergeAndFilter(cards, protocols, Library.Filters(q = "توجه"))
        assertEquals(2, r.total) // کارت توجه + پروتکل توجه — یک جست‌وجو روی هر دو
        assertTrue(r.items.all { it.title.contains("توجه") })
    }

    @Test
    fun `publishedOnly never returns received records`() {
        val cards = listOf(
            item("c:1", "خودی منتشر", origin = Library.Origin.OWN, published = true),
            item("c:2", "خودی پیش‌نویس", origin = Library.Origin.OWN, published = false),
            item("c:3", "دریافتی منتشر-نما", origin = Library.Origin.RECEIVED, published = false),
            item("c:4", "منتخب", origin = Library.Origin.NETWORK_PICK, published = false)
        )
        val r = Library.mergeAndFilter(cards, emptyList(), Library.Filters(publishedOnly = true))
        assertEquals(listOf("خودی منتشر"), r.items.map { it.title })
    }

    @Test
    fun `lifecycle derives from origin and published only`() {
        assertEquals(Library.Lifecycle.DRAFT, Library.lifecycleOf(Library.Origin.OWN, false))
        assertEquals(Library.Lifecycle.PUBLISHED, Library.lifecycleOf(Library.Origin.OWN, true))
        assertEquals(Library.Lifecycle.RECEIVED, Library.lifecycleOf(Library.Origin.RECEIVED, true))
        assertEquals(Library.Lifecycle.NETWORK_PICK, Library.lifecycleOf(Library.Origin.NETWORK_PICK, false))
    }

    @Test
    fun `format filter excludes protocols`() {
        val cards = listOf(item("c:1", "بازی توجه", format = Exercises.Format.GAME))
        val protocols = listOf(item("p:9", "پروتکل", isProtocol = true, format = null))
        val r = Library.mergeAndFilter(cards, protocols, Library.Filters(format = Exercises.Format.GAME))
        assertEquals(1, r.total)
        assertTrue(r.items.none { it.isProtocol })
    }

    @Test
    fun `publish gate rejects incomplete card and thin protocol`() {
        val incomplete = Library.validateForPublish(
            isProtocol = false, title = "کارت", goal = null,
            card = recordOf(audience = emptyList(), duration = null, method = null, note = null),
            steps = emptyList(), cardExists = { true }
        )
        assertTrue(incomplete.any { it.contains("مخاطب") })
        assertTrue(incomplete.any { it.contains("مدت") })
        assertTrue(incomplete.any { it.contains("روش اجرا") })

        val thin = Library.validateForPublish(
            isProtocol = true, title = "پروتکل", goal = "",
            card = null,
            steps = listOf(Protocol.StepRef("c:1", 0)),
            cardExists = { true }
        )
        assertTrue(thin.any { it.contains("هدف") })
        assertTrue(thin.any { it.contains("۲ گام") })

        val ok = Library.validateForPublish(
            isProtocol = true, title = "پروتکل توجه", goal = "ارتقای توجه پیوسته",
            card = null,
            steps = listOf(Protocol.StepRef("c:1", 0), Protocol.StepRef("c:2", 1)),
            cardExists = { true }
        )
        assertTrue(ok.isEmpty())
    }

    @Test
    fun `counters reflect lifecycle chips`() {
        val items = listOf(
            item("c:1", "a", published = true),
            item("c:2", "b", published = false),
            item("c:3", "c", origin = Library.Origin.RECEIVED),
            item("p:4", "d", isProtocol = true, origin = Library.Origin.NETWORK_PICK, format = null)
        )
        val c = Library.counters(items)
        assertEquals(4, c.all)
        assertEquals(2, c.own)
        assertEquals(1, c.received)
        assertEquals(1, c.networkPick)
        assertEquals(1, c.drafts)
        assertEquals(1, c.published)
    }

    private fun recordOf(
        audience: List<String>, duration: Int?, method: String?, note: String?
    ): Exercises.ExerciseRecord = Exercises.ExerciseRecord(
        id = "c:x", title = "کارت", description = null, format = Exercises.Format.WORKSHEET,
        published = false, externalUrl = null, audience = audience, durationMinutes = duration,
        method = method, materials = null, easier = null, harder = null, executionNote = note,
        tags = emptyList(), focus = emptyList(), files = emptyList(),
        createdBy = "", coCreatedBy = null, createdAt = "", updatedAt = ""
    )
}
