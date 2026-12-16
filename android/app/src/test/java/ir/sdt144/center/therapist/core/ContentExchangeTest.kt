package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** بستهٔ اشتراک آفلاین — ساخت، خواندن، dedup، fork و حریم داده */
class ContentExchangeTest {

    private fun cardDto(sourceId: String, title: String, updatedAt: String = "1405-01-01") =
        ContentExchange.CardDto(sourceId = sourceId, title = title, format = "worksheet", updatedAt = updatedAt)

    private fun protocolDto(sourceId: String, title: String, cardSourceId: String, updatedAt: String = "1405-01-01") =
        ContentExchange.ProtocolDto(
            sourceId = sourceId, title = title, updatedAt = updatedAt,
            steps = listOf(ContentExchange.StepDto(cardSourceId = cardSourceId, orderIndex = 0))
        )

    @Test
    fun `bundle roundtrip keeps content and passes privacy scan`() {
        val bundle = ContentExchange.buildOutBundle(
            label = "مرکز نمونه — درمانگر الف",
            cards = listOf(cardDto("src1", "مثلث حروف")),
            protocols = listOf(protocolDto("src2", "پروتکل توجه", "src1")),
            feedbacks = listOf(ContentExchange.FeedbackMsg("src1", "card", "useful", "تجربهٔ اجرا در سه جلسه بسیار خوب بود.")),
            exportedAt = "1405/09/24"
        )
        val json = ContentExchange.serialize(bundle)
        val parsed = ContentExchange.parse(json)
        assertEquals(1, parsed.cards.size)
        assertEquals(1, parsed.protocols.size)
        assertEquals(1, parsed.feedbackCount)
        assertEquals("مرکز نمونه — درمانگر الف", parsed.originLabel)
        assertTrue(parsed.warnings.isEmpty())
        // قرارداد حریم: هیچ کلید دادهٔ کودک/بالینی در بسته نیست
        assertTrue(ContentExchange.privacyScan(json).isEmpty())
    }

    @Test
    fun `privacy scan catches forbidden keys`() {
        val dirty = """{"originLabel":"x","students":[{"fullName":" child "}],"cards":[]}"""
        assertTrue(ContentExchange.privacyScan(dirty).contains("student"))
    }

    @Test
    fun `parse returns warning not crash on broken json`() {
        val r = ContentExchange.parse("این اصلا JSON نیست")
        assertTrue(r.cards.isEmpty())
        assertTrue(r.warnings.isNotEmpty())
        assertTrue(r.warnings.first().contains("بستهٔ نامعتبر"))
    }

    @Test
    fun `apply incoming skips own updates received and adds new`() {
        val incoming = ContentExchange.ParseResult(
            originLabel = "مرکز",
            cards = listOf(
                cardDto("own1", "خودی"),                       // skip
                cardDto("rcv1", "دریافتی کهنه‌تر", "1405-01-01"), // skip: هم‌نسخه
                cardDto("rcv1", "دریافتی تازه‌تر", "1405-02-01"), // update
                cardDto("new1", "تازه")                         // add
            ),
            protocols = listOf(protocolDto("own2", "پروتکل خودی", "own1")), // skip
            feedbackCount = 0, warnings = emptyList()
        )
        val plan = ContentExchange.applyIncoming(
            incoming,
            ownSourceIds = setOf("own1", "own2"),
            receivedCardBySource = mapOf("rcv1" to "1405-01-01"),
            receivedProtocolBySource = emptyMap()
        )
        assertEquals(listOf("new1"), plan.newCards.map { it.sourceId })
        assertEquals(listOf("rcv1"), plan.updatedCards.map { it.sourceId })
        assertEquals(2, plan.skippedOwn)
        assertEquals(1, plan.skippedSameVersion)
        assertTrue(plan.newProtocols.isEmpty())
    }

    @Test
    fun `forkAsOwn makes local draft with preserved lineage`() {
        val record = Exercises.ExerciseRecord(
            id = "rcpt_abc", title = "کارت دریافتی", description = null, format = Exercises.Format.GAME,
            published = true, externalUrl = null, audience = listOf("child"), durationMinutes = 10,
            method = null, materials = null, easier = null, harder = null, executionNote = null,
            tags = emptyList(), focus = emptyList(), files = emptyList(),
            createdBy = "درمانگر مبدأ", coCreatedBy = null, createdAt = "1405-01-01", updatedAt = "1405-01-01"
        )
        val fork = ContentExchange.forkAsOwn(record, newId = "own12345")
        assertEquals("own12345", fork.id)
        assertEquals(false, fork.published) // پیش‌نویسِ فضای کاری من
        assertEquals("درمانگر مبدأ", fork.coCreatedBy) // نسب مبدأ حفظ می‌شود
    }

    @Test
    fun `feedback validation enforces length and rating`() {
        assertTrue(ContentExchange.validateFeedback("کوتاه", "useful").isNotEmpty())
        assertTrue(ContentExchange.validateFeedback("این تجربهٔ اجرا بیش از بیست نویسه دارد و کامل است.", "بی‌معنا").isNotEmpty())
        assertTrue(ContentExchange.validateFeedback("این تجربهٔ اجرا بیش از بیست نویسه دارد و کامل است.", "needs_edit").isEmpty())
    }
}
