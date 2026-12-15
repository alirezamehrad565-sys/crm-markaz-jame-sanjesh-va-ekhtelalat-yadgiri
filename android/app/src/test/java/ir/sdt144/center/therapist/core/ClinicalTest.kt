package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * سناریوهای مرجع از سند سناریوهای موتور مرکز (gen05) — اعداد با ثابت‌های پورت‌شده می‌خوانند:
 * سناریو A: پروب خواندن(۲) + چک‌لیست ملاکی خطر(۲) + هم‌رأیی خانه×مدرسه (۲×۰٫۵)+(۲×۰٫۵) → ۶ = اطمینان «زیاد»
 * سناریو B: فقط هشدار چک‌لیست (۱) → «کم»
 * سناریو F: وکسلر مرزی (۲) + افت همه‌درسی شرح‌حال (۱) → ۳ = «متوسط»
 */
class ClinicalTest {

    private val dyslexia = ClinicalRules.rulesOf("dyslexia")!!

    @Test
    fun `scenario A - three corroborating witnesses gives high confidence`() {
        val events = listOf(
            Clinical.EvidenceEvent("ce-probe-read-v1", "danger", occurredAt = "2026-01-01T10:00:00Z"),
            Clinical.EvidenceEvent("ce-sld-read-v1", "danger", "crita", "2026-01-02T10:00:00Z"),
            Clinical.EvidenceEvent("ce-sld-read-v1", "danger", "crita", "2026-01-03T10:00:00Z")
        )
        val hyp = Clinical.infer(dyslexia, "نارساخوانی", Clinical.InferInput(events))
        assertEquals(6.0, hyp.score, 0.001)
        assertEquals("زیاد", hyp.confidence)
        assertTrue(hyp.evidenceFa.isNotEmpty())
        assertTrue(hyp.differentialsFa.isNotEmpty())
    }

    @Test
    fun `scenario B - single warn only gives low confidence and hides differentials`() {
        val events = listOf(
            Clinical.EvidenceEvent("ce-sld-read-v1", "warn", "crita", "2026-01-02T10:00:00Z")
        )
        val hyp = Clinical.infer(dyslexia, "نارساخوانی", Clinical.InferInput(events))
        assertEquals(1.0, hyp.score, 0.001)
        assertEquals("کم", hyp.confidence)
        assertTrue(hyp.differentialsFa.isEmpty())
    }

    @Test
    fun `scenario F - slow learner BIF plus anamnesis gives medium`() {
        val slowLearner = ClinicalRules.rulesOf("slow_learner")!!
        val hyp = Clinical.infer(
            slowLearner, "دیرآموزی (BIF)",
            Clinical.InferInput(
                events = emptyList(),
                wechslerFsiq = 78,
                anamnesisTargets = setOf("slow_learner")
            )
        )
        assertEquals(3.0, hyp.score, 0.001)
        assertEquals("متوسط", hyp.confidence)
        // FSIQ خارج بازهٔ ۷۰–۸۵ → هیچ
        val none = Clinical.infer(
            slowLearner, "دیرآموزی (BIF)",
            Clinical.InferInput(events = emptyList(), wechslerFsiq = 95, anamnesisTargets = emptySet())
        )
        assertEquals(0.0, none.score, 0.001)
    }

    @Test
    fun `one-sided consensus flags discrepancy without bonus`() {
        val events = listOf(
            Clinical.EvidenceEvent("ce-sld-read-v1", "danger", "crita", "2026-01-02T10:00:00Z"),
            Clinical.EvidenceEvent("ce-sld-read-v1", "ok", "crita", "2026-01-03T10:00:00Z")
            // هر دو مرجع رویداد دارند ولی فقط والد در باند خطر → oneSided (پورت دقیق انشعاب موتور)
        )
        val hyp = Clinical.infer(dyslexia, "نارساخوانی", Clinical.InferInput(events))
        assertEquals(2.0, hyp.score, 0.001) // فقط ابزار خطر؛ بدون پاداش هم‌رأیی
        assertTrue(hyp.consensusOneSided)
    }

    @Test
    fun `odd criteria path adds bonus`() {
        val odd = ClinicalRules.rulesOf("odd")!!
        val responses = (1..8).associate { "oA$it" to 2 } // هشت ملاک A کامل
        val events = listOf(Clinical.EvidenceEvent("ce-odd-criteria-v1", "danger", "crita", "2026-01-02T10:00:00Z"))
        val hyp = Clinical.infer(odd, "نافرمانی", Clinical.InferInput(events, itemResponses = responses))
        // ابزار خطر (۲) + هم‌رأیی خودِ ابزار با دو رویداد؟ فقط یک رویداد → بدون پاداش؛ ملاک‌ها (۱)
        assertEquals(3.0, hyp.score, 0.001)
        assertTrue(hyp.evidenceFa.any { it.contains("ملاک A") })
    }

    @Test
    fun `fsiq band mapping`() {
        assertEquals("ID", Clinical.fsiqBandOf(65).band)
        assertEquals("BIF", Clinical.fsiqBandOf(70).band)
        assertEquals("BIF", Clinical.fsiqBandOf(84).band)
        assertEquals("AVERAGE", Clinical.fsiqBandOf(100).band)
        assertEquals("GIFTED", Clinical.fsiqBandOf(130).band)
    }

    @Test
    fun `inferAll ranks and caps at three`() {
        val events = listOf(
            Clinical.EvidenceEvent("ce-probe-read-v1", "danger", occurredAt = "2026-01-01T10:00:00Z"),
            Clinical.EvidenceEvent("ce-sld-read-v1", "danger", "crita", "2026-01-02T10:00:00Z"),
            Clinical.EvidenceEvent("ce-sld-read-v1", "danger", "crita", "2026-01-03T10:00:00Z")
        )
        val hyps = Clinical.inferAll(ClinicalRules.RULES, ClinicalRules.TARGET_TITLES_FA, Clinical.InferInput(events))
        assertTrue(hyps.size <= 3)
        assertEquals("dyslexia", hyps.first().targetKey)
        assertTrue(hyps.all { it.score > 0 })
    }
}
