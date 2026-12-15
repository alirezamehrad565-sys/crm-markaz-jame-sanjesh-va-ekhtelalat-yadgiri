package ir.sdt144.center.therapist.core

/**
 * پورت هستهٔ src/domain/clinical-engine/rules.ts + منطق نمره‌دهی infer.ts
 * ثابت‌ها عیناً از مرکز؛ توابع نمره‌دهی مرحلهٔ ۱ (شواهد + هم‌رأیی + شرح‌حال + مسیرهای ملاکی ODD/اتیزم).
 * تعامل کامل با DSM و استثناها در مرحلهٔ ۳ ROADMAP است.
 */
object Clinical {

    const val PROBE_DANGER = 2
    const val INSTRUMENT_DANGER = 2
    const val INSTRUMENT_WARN = 1
    const val SDQ_DANGER = 1
    const val ANAMNESIS_FLAG = 1
    const val CONSENSUS_MULTIPLIER = 1.5

    const val THRESHOLD_MEDIUM = 2.0
    const val THRESHOLD_HIGH = 3.5

    const val ODD_MIN_FULL_CRITERIA = 4
    const val ASD_B_FULL_CRITERIA = 2
    const val SCARED_SCHOOL_CUTOFF = 3
    const val BIF_IQ_MIN = 70
    const val BIF_IQ_MAX = 85
    const val ID_PATH_MAX_FSIQ = BIF_IQ_MIN
    const val SCATTER_UNIFORM_MAX = 23

    // ── باندهای هوش‌بهر کلی — پورت FSIQ_BAND_RANGES از signals.ts ──

    data class FsiqBand(val band: String, val min: Int, val max: Int, val fa: String)

    val FSIQ_BAND_RANGES = listOf(
        FsiqBand("ID", 0, 69, "بازه ناتوانی هوشی (≤۶۹)"),
        FsiqBand("BIF", 70, 84, "بازه مرزی/دیرآموزی (۷۰–۸۴)"),
        FsiqBand("LOW_BORDER", 85, 89, "مرز پایین (۸۵–۸۹)"),
        FsiqBand("AVERAGE", 90, 109, "متوسط (۹۰–۱۰۹)"),
        FsiqBand("HIGH_AVERAGE", 110, 119, "بالاتر از متوسط (۱۱۰–۱۱۹)"),
        FsiqBand("SUPERIOR", 120, 129, "عالی (۱۲۰–۱۲۹)"),
        FsiqBand("GIFTED", 130, 200, "استعداد (۱۳۰+)")
    )

    fun fsiqBandOf(score: Int): FsiqBand =
        FSIQ_BAND_RANGES.firstOrNull { score >= it.min && score <= it.max } ?: FSIQ_BAND_RANGES.last()

    // ── مدل قواعد و شواهد ──

    enum class EvidenceKind { PROBE, INSTRUMENT, SDQ, ANAMNESIS, WECHSLER }

    data class EvidenceRule(
        val kind: EvidenceKind,
        val toolKey: String,
        val band: String,           // danger | warn
        val weight: Int,
        val fa: String,
        val subscaleId: String? = null
    )

    data class Consensus(val parent: String, val teacher: String)

    data class CriteriaMapEntry(val criterionId: String, val toolKey: String, val itemRefs: List<String>, val passScore: Int)

    data class Differential(val targetKey: String, val fa: String)

    data class RuleSet(
        val targetKey: String,
        val batteryVersion: String,
        val evidence: List<EvidenceRule>,
        val consensus: Consensus?,
        val criteriaMap: List<CriteriaMapEntry>,
        val differentials: List<Differential>,
        val nextInstrument: List<String>
    )

    data class EvidenceEvent(
        val toolKey: String,
        val band: String,           // danger | warn | ok
        val subscaleId: String? = null,
        val occurredAt: String? = null
    )

    data class Hypothesis(
        val targetKey: String,
        val targetTitle: String,
        val score: Double,
        val confidence: String,     // کم | متوسط | زیاد
        val evidenceFa: List<String>,
        val missingFa: List<String>,
        val differentialsFa: List<String>,
        val consensusOneSided: Boolean
    )

    fun confidenceOf(score: Double): String =
        if (score >= THRESHOLD_HIGH) "زیاد" else if (score >= THRESHOLD_MEDIUM) "متوسط" else "کم"

    // ── پورت dangerWeightOf + consensusOf ──

    /**
     * وزن خطر ابزار: قاعدهٔ هم‌ابزار با band=danger که رویداد آن هم danger است.
     * ساده‌سازی مرحلهٔ ۱ نسبت به ruleColor مرکز: تطبیق band و subscaleId به‌جای پرچم‌های تحلیل.
     */
    private fun dangerWeightOf(rules: List<EvidenceRule>, toolKey: String, event: EvidenceEvent): Int? {
        for (rule in rules) {
            if (rule.toolKey != toolKey || rule.band != "danger") continue
            if (rule.kind == EvidenceKind.ANAMNESIS) continue
            val colorOk = event.band == "danger" &&
                (rule.subscaleId == null || event.subscaleId == rule.subscaleId)
            if (colorOk) return rule.weight
        }
        return null
    }

    data class ConsensusResult(val bonus: Double, val oneSided: Boolean)

    fun consensusOf(ruleSet: RuleSet, perTool: Map<String, List<EvidenceEvent>>): ConsensusResult {
        val consensus = ruleSet.consensus ?: return ConsensusResult(0.0, false)
        val parentEvents = perTool[consensus.parent] ?: emptyList()
        val teacherEvents = if (consensus.teacher == consensus.parent) parentEvents.drop(1) else perTool[consensus.teacher] ?: emptyList()
        val pw = parentEvents.firstOrNull()?.let { dangerWeightOf(ruleSet.evidence, consensus.parent, it) }
        val tw = teacherEvents.firstOrNull()?.let { dangerWeightOf(ruleSet.evidence, consensus.teacher, it) }
        if (pw != null && tw != null) return ConsensusResult(pw * 0.5 + tw * 0.5, false)
        if (parentEvents.isNotEmpty() && teacherEvents.isNotEmpty() && (pw != null) != (tw != null)) {
            return ConsensusResult(0.0, true)
        }
        return ConsensusResult(0.0, false)
    }

    // ── ملاک‌های کامل (پورت fullCriteriaCount با ساده‌سازی مرحلهٔ ۱) ──

    /** پاس‌شدگی ملاک از پاسخ‌های خام آیتم‌ها: همهٔ itemRefs به passScore رسیده باشند */
    fun fullCriteriaIds(ruleSet: RuleSet, itemResponses: Map<String, Int>): Set<String> =
        ruleSet.criteriaMap
            .filter { it.itemRefs.isNotEmpty() && it.itemRefs.all { ref -> (itemResponses[ref] ?: 0) >= it.passScore } }
            .map { it.criterionId }
            .toSet()

    // ── نمره‌دهی یک هدف ──

    data class InferInput(
        val events: List<EvidenceEvent>,
        val itemResponses: Map<String, Int> = emptyMap(),
        val wechslerFsiq: Int? = null,          // اگر وکسلر گرفته شده باشد
        val anamnesisTargets: Set<String> = emptySet()  // هدف‌هایی که پرچم شرح‌حال ثبت شده
    )

    fun infer(ruleSet: RuleSet, title: String, input: InferInput): Hypothesis {
        val evidenceFa = mutableListOf<String>()
        var score = 0.0

        val perToolLatest: Map<String, EvidenceEvent> = input.events
            .groupBy { it.toolKey }
            .mapValues { (_, v) -> v.maxByOrNull { it.occurredAt ?: "" }!! }

        // ۱) شواهد ابزار/پروب/SDQ — تطبیق toolKey + subscaleId + band
        for (rule in ruleSet.evidence) {
            if (rule.kind == EvidenceKind.ANAMNESIS || rule.kind == EvidenceKind.WECHSLER) continue
            val hit = input.events.any { e ->
                e.toolKey == rule.toolKey && e.band == rule.band &&
                    (rule.subscaleId == null || e.subscaleId == rule.subscaleId)
            }
            if (hit) {
                score += rule.weight
                evidenceFa.add(rule.fa)
            }
        }

        // ۲) شاهد وکسلر — برای slow_learner: FSIQ در بازهٔ مرزی؛ برای SLD هم‌گرایی نیم‌رخ در مرحلهٔ ۳
        val wechslerRule = ruleSet.evidence.firstOrNull { it.kind == EvidenceKind.WECHSLER }
        if (wechslerRule != null && input.wechslerFsiq != null &&
            input.wechslerFsiq >= BIF_IQ_MIN && input.wechslerFsiq <= BIF_IQ_MAX
        ) {
            score += wechslerRule.weight
            evidenceFa.add(wechslerRule.fa)
        }

        // ۳) شرح‌حال — پورت anamFired: score += 1
        val anamRule = ruleSet.evidence.firstOrNull { it.kind == EvidenceKind.ANAMNESIS }
        val anamFired = anamRule != null && ruleSet.targetKey in input.anamnesisTargets
        if (anamFired) {
            score += 1
            if (anamRule != null) evidenceFa.add(anamRule.fa)
        }

        // ۴) هم‌رأیی خانه×مدرسه — پورت consensusOf
        val perTool: Map<String, List<EvidenceEvent>> = input.events
            .groupBy { it.toolKey }
            .mapValues { (_, v) -> v.sortedBy { it.occurredAt ?: "" } }
        val consensus = consensusOf(ruleSet, perTool)
        score += consensus.bonus
        if (consensus.bonus > 0) evidenceFa.add("گزارش خانه و مدرسه هم‌رأی است — وزن شواهد بیشتر شد.")

        // ۵) مسیرهای ملاکی — ODD و اتیزم (پورت addFa + score += 1)
        val full = fullCriteriaIds(ruleSet, input.itemResponses)
        if (ruleSet.targetKey == "odd") {
            val aCount = full.count { it.startsWith("odd.a") }
            if (aCount >= ODD_MIN_FULL_CRITERIA) {
                evidenceFa.add("$aCount ملاک A نافرمانی با نمرهٔ کامل گزارش شده است (حداقل لازم: $ODD_MIN_FULL_CRITERIA).")
                score += 1
            }
        }
        if (ruleSet.targetKey == "autism") {
            val aMet = full.any { it == "autism.a1" } && full.any { it == "autism.a2" } && full.any { it == "autism.a3" }
            val bMet = full.count { it.startsWith("autism.b") }
            if (aMet && bMet >= ASD_B_FULL_CRITERIA) {
                evidenceFa.add("هر سه ملاک A و $bMet ملاک B اتیزم برآورده شده است (حداقل B لازم: $ASD_B_FULL_CRITERIA).")
                score += 1
            }
        }

        val confidence = confidenceOf(score)
        val differentialsFa = if (confidence == "کم") emptyList() else ruleSet.differentials.map { it.fa }
        val missingFa = ruleSet.nextInstrument
            .filter { tool -> input.events.none { it.toolKey == tool } }
            .map { "ابزار «$tool» هنوز گرفته نشده است." }

        return Hypothesis(
            targetKey = ruleSet.targetKey,
            targetTitle = title,
            score = Math.round(score * 10.0) / 10.0,
            confidence = confidence,
            evidenceFa = evidenceFa.toList(),
            missingFa = missingFa,
            differentialsFa = differentialsFa,
            consensusOneSided = consensus.oneSided
        )
    }

    fun inferAll(
        rules: List<RuleSet>,
        titles: Map<String, String>,
        input: InferInput,
        top: Int = 3
    ): List<Hypothesis> =
        rules.map { infer(it, titles[it.targetKey] ?: it.targetKey, input) }
            .filter { it.score > 0 }
            .sortedByDescending { it.score }
            .take(top)
}
