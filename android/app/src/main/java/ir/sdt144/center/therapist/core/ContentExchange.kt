package ir.sdt144.center.therapist.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * بستهٔ اشتراک آفلاین محتوا (بندهای ۵–۸ دیاگرام) — فایل/متن JSON بدون سرور.
 * قرارداد حریم: بسته فقط «محتوا» دارد؛ هیچ دادهٔ کودک/بالینی/نوبت مجاز نیست (privacyScan).
 * الگوی سریال‌سازی همان Wechsler.kt — بدون کتابخانهٔ جدید.
 */
object ContentExchange {

    const val FORMAT_VERSION = 1
    const val RCPT_PREFIX = "rcpt_"   // پیشوند id محلیِ دریافتی‌ها

    // ── DTO بسته ──

    @Serializable
    data class CardDto(
        val sourceId: String,
        val title: String,
        val description: String? = null,
        val format: String,                 // نام Format — worksheet | homework | ...
        val externalUrl: String? = null,
        val audience: List<String> = emptyList(),
        val durationMinutes: Int? = null,
        val method: String? = null,
        val materials: String? = null,
        val easier: String? = null,
        val harder: String? = null,
        val executionNote: String? = null,
        val tags: List<String> = emptyList(),
        val focus: List<String> = emptyList(),
        val version: Int = 1,
        val updatedAt: String = ""
    )

    @Serializable
    data class StepDto(
        val cardSourceId: String,
        val orderIndex: Int,
        val sessionNumber: Int? = null,
        val dosage: String? = null,
        val note: String? = null
    )

    @Serializable
    data class ProtocolDto(
        val sourceId: String,
        val title: String,
        val goal: String? = null,
        val version: Int = 1,
        val tags: List<String> = emptyList(),
        val focus: List<String> = emptyList(),
        val steps: List<StepDto> = emptyList(),
        val updatedAt: String = ""
    )

    @Serializable
    data class FeedbackMsg(
        val sourceId: String,               // مبدأ هدف بازخورد
        val targetKind: String,             // card | protocol
        val rating: String,                 // useful | needs_edit
        val experience: String,
        val suggestion: String? = null
    )

    @Serializable
    data class OutBundle(
        val formatVersion: Int = FORMAT_VERSION,
        val originLabel: String,
        val cards: List<CardDto> = emptyList(),
        val protocols: List<ProtocolDto> = emptyList(),
        val feedbacks: List<FeedbackMsg> = emptyList(),
        val exportedAt: String = ""
    )

    // ── ساخت و خواندن بسته ──

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun serialize(b: OutBundle): String = json.encodeToString(OutBundle.serializer(), b)

    /** فقط منتشرشدهٔ own + بازخوردهای draft در صف — caller از جداول محتوا می‌سازد */
    fun buildOutBundle(
        label: String,
        cards: List<CardDto>,
        protocols: List<ProtocolDto>,
        feedbacks: List<FeedbackMsg>,
        exportedAt: String
    ): OutBundle = OutBundle(
        originLabel = label, cards = cards, protocols = protocols,
        feedbacks = feedbacks, exportedAt = exportedAt
    )

    data class ParseResult(
        val originLabel: String,
        val cards: List<CardDto>,
        val protocols: List<ProtocolDto>,
        val feedbackCount: Int,
        val warnings: List<String>
    )

    /** JSON خراب یا نسخهٔ ناسازگار = warning، نه کرش */
    fun parse(raw: String): ParseResult {
        val warnings = mutableListOf<String>()
        val bundle = try {
            json.decodeFromString(OutBundle.serializer(), raw)
        } catch (e: Exception) {
            return ParseResult("", emptyList(), emptyList(), 0, listOf("بستهٔ نامعتبر: " + (e.message ?: "خطای خواندن JSON")))
        }
        if (bundle.formatVersion > FORMAT_VERSION) {
            warnings += "نسخهٔ بسته تازه‌تر از اپ است (${bundle.formatVersion}) — ممکن است کامل خوانده نشود."
        }
        return ParseResult(bundle.originLabel.ifBlank { "نامشخص" }, bundle.cards, bundle.protocols, bundle.feedbacks.size, warnings)
    }

    // ── دریافت و dedup ──

    data class ImportPlan(
        val newCards: List<CardDto>,
        val updatedCards: List<CardDto>,
        val newProtocols: List<ProtocolDto>,
        val updatedProtocols: List<ProtocolDto>,
        val skippedOwn: Int,
        val skippedSameVersion: Int
    )

    /**
     * قرارداد dedup: «خودی هرگز بازنویسی نمی‌شود».
     * sourceId تازه → new؛ موجود و نسخهٔ مبدأ تازه‌تر (updatedAt بزرگ‌تر) → update دریافتی؛
     * برابر/کهنه‌تر → skip. own → همیشه skip.
     */
    fun applyIncoming(
        incoming: ParseResult,
        ownSourceIds: Set<String>,
        receivedCardBySource: Map<String, String>,      // sourceId → updatedAt محلی
        receivedProtocolBySource: Map<String, String>
    ): ImportPlan {
        val newCards = mutableListOf<CardDto>()
        val updatedCards = mutableListOf<CardDto>()
        var skippedOwn = 0
        var skippedSame = 0
        incoming.cards.forEach { c ->
            when {
                c.sourceId in ownSourceIds -> skippedOwn++
                receivedCardBySource.containsKey(c.sourceId) ->
                    if ((receivedCardBySource[c.sourceId] ?: "") < c.updatedAt) updatedCards += c else skippedSame++
                else -> newCards += c
            }
        }
        val newProtocols = mutableListOf<ProtocolDto>()
        val updatedProtocols = mutableListOf<ProtocolDto>()
        incoming.protocols.forEach { p ->
            when {
                p.sourceId in ownSourceIds -> skippedOwn++
                receivedProtocolBySource.containsKey(p.sourceId) ->
                    if ((receivedProtocolBySource[p.sourceId] ?: "") < p.updatedAt) updatedProtocols += p else skippedSame++
                else -> newProtocols += p
            }
        }
        return ImportPlan(newCards, updatedCards, newProtocols, updatedProtocols, skippedOwn, skippedSame)
    }

    // ── متناسب‌سازی (بند ۷) ──

    /** «افزودن به فضای کاری من»: کپی own/پیش‌نویس — sourceId مبدأ حفظ می‌شود برای حلقهٔ بازخورد */
    fun forkAsOwn(record: Exercises.ExerciseRecord, newId: String): Exercises.ExerciseRecord =
        record.copy(id = newId, published = false, coCreatedBy = record.createdBy, createdBy = "")

    // ── بازخورد (بند ۸) ──

    /** تجربهٔ ≥۲۰ نویسه و امتیاز معتبر — خروجی خالی = مجاز */
    fun validateFeedback(experience: String, rating: String): List<String> {
        val issues = mutableListOf<String>()
        if (experience.trim().length < 20) issues += "تجربهٔ اجرا دست‌کم ۲۰ نویسه بنویسید."
        if (rating !in listOf("useful", "needs_edit")) issues += "امتیاز باید مفید یا نیازمند اصلاح باشد."
        return issues
    }

    // ── حریم داده ──

    /** کلیدهای ممنوع در بستهٔ اشتراک — دادهٔ کودک/بالینی هرگز از دستگاه خارج نمی‌شود */
    val PRIVACY_FORBIDDEN = listOf("student", "appointment", "daily_check", "guardian", "case_event", "game_session")

    /** پویش نهایی پیش از خروج — هر یافته = توقف ارسال */
    fun privacyScan(bundleJson: String): List<String> =
        PRIVACY_FORBIDDEN.filter { bundleJson.lowercase().contains(it) }
}
