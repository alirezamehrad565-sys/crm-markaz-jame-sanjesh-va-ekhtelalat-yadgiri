package ir.sdt144.center.therapist.core

/**
 * پورت کامل RULES از src/domain/clinical-engine/rules.ts (۱۰ مجموعه‌قاعدهٔ battery-v1)
 * — متن‌های شواهد و تفریب‌ها عیناً از مرکز؛ فقط ساختار به کاتلین برگردانده شده است.
 */
object ClinicalRules {

    private val W = Clinical

    val TARGET_TITLES_FA = mapOf(
        "dyslexia" to "نارساخوانی",
        "dysgraphia" to "نارسانویسی",
        "dyscalculia" to "نارساریاضی",
        "adhd" to "بیش‌فعالی/کم‌توجهی",
        "autism" to "اوتیزم",
        "speech_language" to "اختلال زبان و گفتار",
        "anxiety" to "اضطراب",
        "motor_coordination" to "هماهنگی حرکتی",
        "odd" to "نافرمانی",
        "slow_learner" to "دیرآموزی (BIF)"
    )

    val RULES: List<Clinical.RuleSet> = listOf(
        Clinical.RuleSet(
            targetKey = "dyslexia",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.PROBE, "ce-probe-read-v1", "danger", W.PROBE_DANGER, "در پروب خواندن، سرعت یا دقت پایین‌تر از انتظار پایه بود."),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-sld-read-v1", "danger", W.INSTRUMENT_DANGER, "چک‌لیست ملاکی خواندن، نشانه‌های محوری را بالا گزارش کرده است.", "crita"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-sld-read-v1", "warn", W.INSTRUMENT_WARN, "چند نشانهٔ محوری خواندن گزارش شده است.", "crita")
            ),
            consensus = Clinical.Consensus("ce-sld-read-v1", "ce-sld-read-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("dyslexia.a1", "ce-sld-read-v1", listOf("rA1", "rA2"), 2),
                Clinical.CriteriaMapEntry("dyslexia.a2", "ce-sld-read-v1", listOf("rA3", "rA4", "rA5"), 2),
                Clinical.CriteriaMapEntry("dyslexia.a3", "ce-sld-read-v1", listOf("rA6"), 2),
                Clinical.CriteriaMapEntry("sld.b", "ce-sld-read-v1", listOf("rB1", "rB2"), 2),
                Clinical.CriteriaMapEntry("sld.c", "ce-sld-read-v1", listOf("rC1"), 2),
                Clinical.CriteriaMapEntry("sld.d", "ce-sld-read-v1", listOf("rD1"), 2)
            ),
            differentials = listOf(
                Clinical.Differential("opportunity_gap", "اگر استدلال سالم است، شکاف در پایه‌های مشخص و سابقهٔ جابه‌جایی/غیبت دارد → فقر فرصت آموزشی را بررسی کنید."),
                Clinical.Differential("dysgraphia", "اگر خطای املای آوایی با WCPM پایین همراه است، خواندن و نوشتن با هم ارزیابی شوند.")
            ),
            nextInstrument = listOf("ce-probe-read-v1", "ce-sld-read-v1")
        ),
        Clinical.RuleSet(
            targetKey = "dysgraphia",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.PROBE, "ce-probe-write-v1", "danger", W.PROBE_DANGER, "در پروب نوشتن، خطای دیکته یا روانی نوشتن پایین‌تر از انتظار پایه بود."),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-sld-wri-v1", "danger", W.INSTRUMENT_DANGER, "چک‌لیست ملاکی نوشتن، نشانه‌های محوری را بالا گزارش کرده است.", "crita"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-sld-wri-v1", "warn", W.INSTRUMENT_WARN, "چند نشانهٔ محوری نوشتن گزارش شده است.", "crita")
            ),
            consensus = Clinical.Consensus("ce-sld-wri-v1", "ce-sld-wri-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("dysgraphia.a1", "ce-sld-wri-v1", listOf("wA1", "wA3", "wA4"), 2),
                Clinical.CriteriaMapEntry("dysgraphia.a2", "ce-sld-wri-v1", listOf("wA2"), 2),
                Clinical.CriteriaMapEntry("dysgraphia.a3", "ce-sld-wri-v1", listOf("wA5"), 2),
                Clinical.CriteriaMapEntry("sld.b", "ce-sld-wri-v1", listOf("wB1", "wB2"), 2),
                Clinical.CriteriaMapEntry("sld.c", "ce-sld-wri-v1", listOf("wC1"), 2),
                Clinical.CriteriaMapEntry("sld.d", "ce-sld-wri-v1", listOf("wD1"), 2)
            ),
            differentials = listOf(
                Clinical.Differential("motor_coordination", "اگر دکمه/قیچی/توپ هم مشکل دارند → DCDQ بگیرید؛ مشکل ممکن است حرکتی باشد نه صرفاً نوشتاری."),
                Clinical.Differential("dyslexia", "خطای دیکتهٔ آوایی + WCPM پایین → نارساخوانی همراه را بررسی کنید.")
            ),
            nextInstrument = listOf("ce-probe-write-v1", "ce-sld-wri-v1")
        ),
        Clinical.RuleSet(
            targetKey = "dyscalculia",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.PROBE, "ce-probe-calc-v1", "danger", W.PROBE_DANGER, "در پروب حساب، سلیقه یا مقایسهٔ مقدار پایین‌تر از انتظار پایه بود."),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-sld-calc-v1", "danger", W.INSTRUMENT_DANGER, "چک‌لیست ملاکی ریاضی، نشانه‌های محوری را بالا گزارش کرده است.", "crita"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-sld-calc-v1", "warn", W.INSTRUMENT_WARN, "چند نشانهٔ محوری ریاضی گزارش شده است.", "crita")
            ),
            consensus = Clinical.Consensus("ce-sld-calc-v1", "ce-sld-calc-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("dyscalculia.a1", "ce-sld-calc-v1", listOf("cA1", "cA6"), 2),
                Clinical.CriteriaMapEntry("dyscalculia.a2", "ce-sld-calc-v1", listOf("cA2", "cA3", "cA4"), 2),
                Clinical.CriteriaMapEntry("dyscalculia.a3", "ce-sld-calc-v1", listOf("cA5"), 2),
                Clinical.CriteriaMapEntry("sld.b", "ce-sld-calc-v1", listOf("cB1", "cB2"), 2),
                Clinical.CriteriaMapEntry("sld.c", "ce-sld-calc-v1", listOf("cC1"), 2),
                Clinical.CriteriaMapEntry("sld.d", "ce-sld-calc-v1", listOf("cD1"), 2)
            ),
            differentials = listOf(
                Clinical.Differential("opportunity_gap", "اگر فقط جدول ضرب نخوانده و استدلال سالم است → فقر فرصت آموزشی."),
                Clinical.Differential("test_anxiety", "اگر خطا فقط زیر فشار ارزشیابی است → اضطراب امتحان را بررسی کنید.")
            ),
            nextInstrument = listOf("ce-probe-calc-v1", "ce-sld-calc-v1")
        ),
        Clinical.RuleSet(
            targetKey = "adhd",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-snap-iv-p-v1", "danger", W.INSTRUMENT_DANGER, "نمرهٔ کم‌توجهی در فرم والد بالای حد انتظار است.", "ia"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-snap-iv-p-v1", "danger", W.INSTRUMENT_DANGER, "نمرهٔ بیش‌فعالی/تکانشگری در فرم والد بالای حد انتظار است.", "hi"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-snap-iv-t-v1", "danger", W.INSTRUMENT_DANGER, "نمرهٔ کم‌توجهی در فرم معلم بالای حد انتظار است.", "ia"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-snap-iv-t-v1", "danger", W.INSTRUMENT_DANGER, "نمرهٔ بیش‌فعالی/تکانشگری در فرم معلم بالای حد انتظار است.", "hi"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.SDQ, "sdq-parent", "danger", W.SDQ_DANGER, "زیرمقیاس بیش‌فعالی SDQ والد قابل توجه است.", "hyper"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.SDQ, "ce-sdq-t-v1", "danger", W.SDQ_DANGER, "زیرمقیاس بیش‌فعالی SDQ معلم قابل توجه است.", "hyper")
            ),
            consensus = Clinical.Consensus("ce-snap-iv-p-v1", "ce-snap-iv-t-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("adhd.a1", "ce-snap-iv-p-v1", (1..9).map { "s%02d".format(it) }, 2),
                Clinical.CriteriaMapEntry("adhd.a1", "ce-snap-iv-t-v1", (1..9).map { "s%02d".format(it) }, 2),
                Clinical.CriteriaMapEntry("adhd.a2", "ce-snap-iv-p-v1", (10..18).map { "s%02d".format(it) }, 2),
                Clinical.CriteriaMapEntry("adhd.a2", "ce-snap-iv-t-v1", (10..18).map { "s%02d".format(it) }, 2),
                Clinical.CriteriaMapEntry("adhd.c", "ce-snap-iv-p-v1", (1..18).map { "s%02d".format(it) }, 2),
                Clinical.CriteriaMapEntry("adhd.c", "ce-snap-iv-t-v1", (1..18).map { "s%02d".format(it) }, 2)
            ),
            differentials = listOf(
                Clinical.Differential("odd", "اگر نافرمانی بر تکانشگری غالب است → چک‌لیست ODD بگیرید و تفکیک کنید."),
                Clinical.Differential("working_memory", "اگر فقط دستورهای چندمرحله‌ای ناقص می‌ماند ولی کار کوتاه را کامل می‌کند → حافظهٔ کاری را بررسی کنید."),
                Clinical.Differential("anxiety", "اگر بی‌دقتی با نگرانی فراوان و نشانهٔ جسمانی همراه است → SCARED بگیرید.")
            ),
            nextInstrument = listOf("ce-snap-iv-t-v1", "ce-snap-iv-p-v1")
        ),
        Clinical.RuleSet(
            targetKey = "autism",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-asd-criteria-v1", "danger", W.INSTRUMENT_DANGER, "نشانه‌های محوری ارتباط اجتماعی بالا گزارش شده است.", "crita"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-asd-criteria-v1", "danger", W.INSTRUMENT_DANGER, "الگوهای تکراری/حسی بالا گزارش شده است.", "critb"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-asd-criteria-v1", "warn", W.INSTRUMENT_WARN, "چند نشانهٔ اجتماعی گزارش شده است.", "crita")
            ),
            consensus = Clinical.Consensus("ce-asd-criteria-v1", "ce-asd-criteria-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("autism.a1", "ce-asd-criteria-v1", listOf("aA1", "aA2", "aA3"), 2),
                Clinical.CriteriaMapEntry("autism.a2", "ce-asd-criteria-v1", listOf("aA4", "aA5"), 2),
                Clinical.CriteriaMapEntry("autism.a3", "ce-asd-criteria-v1", listOf("aA6"), 2),
                Clinical.CriteriaMapEntry("autism.b1", "ce-asd-criteria-v1", listOf("aB1", "aB2"), 2),
                Clinical.CriteriaMapEntry("autism.b2", "ce-asd-criteria-v1", listOf("aB3", "aB4"), 2),
                Clinical.CriteriaMapEntry("autism.b3", "ce-asd-criteria-v1", listOf("aB5"), 2),
                Clinical.CriteriaMapEntry("autism.b4", "ce-asd-criteria-v1", listOf("aB6", "aB7"), 2)
            ),
            differentials = listOf(
                Clinical.Differential("speech_language", "اگر فقط فهم/بیان زبان دشوار است و الگوی تکراری/حسی ندارد → چک‌لیست زبان بگیرید."),
                Clinical.Differential("anxiety", "اگر اجتناب اجتماعی فقط در جمع‌های جدید است و رابطهٔ صمیمی سالم دارد → اضطراب اجتماعی را بررسی کنید.")
            ),
            nextInstrument = listOf("ce-asd-criteria-v1")
        ),
        Clinical.RuleSet(
            targetKey = "speech_language",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-speech-criteria-v1", "danger", W.INSTRUMENT_DANGER, "فهم/ساخت زبان بالای حد انتظار گزارش شده است.", "lang"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-speech-criteria-v1", "danger", W.INSTRUMENT_DANGER, "تلفظ اصوات بالای حد انتظار گزارش شده است.", "speech"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-speech-criteria-v1", "danger", W.INSTRUMENT_DANGER, "روانی گفتار بالای حد انتظار گزارش شده است.", "fluency")
            ),
            consensus = Clinical.Consensus("ce-speech-criteria-v1", "ce-speech-criteria-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("speech.a1", "ce-speech-criteria-v1", listOf("spL1", "spL2", "spL3", "spL4", "spL5", "spL6"), 2),
                Clinical.CriteriaMapEntry("speech.a2", "ce-speech-criteria-v1", listOf("spS1", "spS2", "spS3", "spF1", "spF2"), 2),
                Clinical.CriteriaMapEntry("speech.d", "ce-speech-criteria-v1", listOf("spB1"), 2),
                Clinical.CriteriaMapEntry("speech.e", "ce-speech-criteria-v1", listOf("spR1"), 0)
            ),
            differentials = listOf(
                Clinical.Differential("autism", "اگر الگوی تکراری/حسی و کمبود تقابل اجتماعی هست → چک‌لیست اتیزم بگیرید."),
                Clinical.Differential("opportunity_gap", "اگر زبان خانهٔ غیرفارسی/دوزبانه و محرک کم است → بررسی محیط زبانی.")
            ),
            nextInstrument = listOf("ce-speech-criteria-v1")
        ),
        Clinical.RuleSet(
            targetKey = "anxiety",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-scared-p-v1", "danger", W.INSTRUMENT_DANGER, "نمرهٔ کل SCARED بالای مرز ۲۵ است."),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-scared-p-v1", "danger", W.INSTRUMENT_DANGER, "عامل اضطراب فراگیر بالای حد انتظار است.", "gad"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.SDQ, "sdq-parent", "danger", W.SDQ_DANGER, "زیرمقیاس هیجانی SDQ والد قابل توجه است.", "emo"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.SDQ, "ce-sdq-t-v1", "danger", W.SDQ_DANGER, "زیرمقیاس هیجانی SDQ معلم قابل توجه است.", "emo"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.ANAMNESIS, "ce-anamnesis-v3", "danger", W.ANAMNESIS_FLAG, "نشانهٔ جسمانی صبحگاهی بدون علت پزشکی در شرح‌حال ثبت شده است.")
            ),
            consensus = Clinical.Consensus("ce-scared-p-v1", "ce-sdq-t-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("anxiety.a1", "ce-scared-p-v1", listOf("sc04", "sc14", "sc16"), 2),
                Clinical.CriteriaMapEntry("anxiety.a3", "ce-scared-p-v1", listOf("sc02", "sc11", "sc21"), 2)
            ),
            differentials = listOf(
                Clinical.Differential("test_anxiety", "اگر فقط به موقعیت ارزشیابی محدود است → اضطراب امتحان (وضعیت غیراختلالی)."),
                Clinical.Differential("family_stress", "اگر شروع ناگهانی هم‌زمان با بحران خانوادگی است → استرس محیطی را بررسی کنید."),
                Clinical.Differential("autism", "اگر اجتناب اجتماعی همه‌جانبه و با الگوی حسی همراه است → چک‌لیست اتیزم.")
            ),
            nextInstrument = listOf("ce-scared-p-v1")
        ),
        Clinical.RuleSet(
            targetKey = "motor_coordination",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-dcdq-v1", "danger", W.INSTRUMENT_DANGER, "نمرهٔ کل DCDQ پایین‌تر از مرزِ گروه سنی است."),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-dcdq-v1", "warn", W.INSTRUMENT_WARN, "نمرهٔ کل DCDQ بسته به سن در بازهٔ مرزی است — با مرزِ گروه سنی مقایسه شود.")
            ),
            consensus = null,
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("dcd.a", "ce-dcdq-v1", (1..15).map { "d%02d".format(it) }, 4),
                Clinical.CriteriaMapEntry("dcd.b", "ce-dcdq-v1", emptyList(), 0)
            ),
            differentials = listOf(
                Clinical.Differential("dysgraphia", "اگر فقط نوشتن ضعیف است → چک‌لیست نوشتن و پروب دیکته بگیرید."),
                Clinical.Differential("adhd", "اگر افتادگی از تکانشگری است (نه بی‌برنامگی حرکت) → SNAP-IV.")
            ),
            nextInstrument = listOf("ce-dcdq-v1")
        ),
        Clinical.RuleSet(
            targetKey = "odd",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-odd-criteria-v1", "danger", W.INSTRUMENT_DANGER, "الگوی مقابله‌گری بالای حد انتظار گزارش شده است.", "crita"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-odd-criteria-v1", "warn", W.INSTRUMENT_WARN, "چند ملاک مقابله‌گری با نمرهٔ کامل گزارش شده است.", "crita"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.INSTRUMENT, "ce-snap-iv-p-v1", "danger", W.INSTRUMENT_WARN, "زیرمقیاس نافرمانی SNAP-IV والد بالای حد انتظار است.", "odd"),
                Clinical.EvidenceRule(Clinical.EvidenceKind.SDQ, "sdq-parent", "danger", W.SDQ_DANGER, "زیرمقیاس رفتاری SDQ والد قابل توجه است.", "cond")
            ),
            consensus = Clinical.Consensus("ce-odd-criteria-v1", "ce-odd-criteria-v1"),
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("odd.a1", "ce-odd-criteria-v1", listOf("oA1"), 2),
                Clinical.CriteriaMapEntry("odd.a2", "ce-odd-criteria-v1", listOf("oA2"), 2),
                Clinical.CriteriaMapEntry("odd.a3", "ce-odd-criteria-v1", listOf("oA3"), 2),
                Clinical.CriteriaMapEntry("odd.a4", "ce-odd-criteria-v1", listOf("oA4"), 2),
                Clinical.CriteriaMapEntry("odd.a5", "ce-odd-criteria-v1", listOf("oA5"), 2),
                Clinical.CriteriaMapEntry("odd.a6", "ce-odd-criteria-v1", listOf("oA6"), 2),
                Clinical.CriteriaMapEntry("odd.a7", "ce-odd-criteria-v1", listOf("oA7"), 2),
                Clinical.CriteriaMapEntry("odd.a8", "ce-odd-criteria-v1", listOf("oA8"), 2),
                Clinical.CriteriaMapEntry("odd.a1", "ce-snap-iv-p-v1", listOf("s19"), 2),
                Clinical.CriteriaMapEntry("odd.a1", "ce-snap-iv-t-v1", listOf("s19"), 2),
                Clinical.CriteriaMapEntry("odd.a2", "ce-snap-iv-p-v1", listOf("s20"), 2),
                Clinical.CriteriaMapEntry("odd.a2", "ce-snap-iv-t-v1", listOf("s20"), 2),
                Clinical.CriteriaMapEntry("odd.a3", "ce-snap-iv-p-v1", listOf("s21"), 2),
                Clinical.CriteriaMapEntry("odd.a3", "ce-snap-iv-t-v1", listOf("s21"), 2),
                Clinical.CriteriaMapEntry("odd.a4", "ce-snap-iv-p-v1", listOf("s22"), 2),
                Clinical.CriteriaMapEntry("odd.a4", "ce-snap-iv-t-v1", listOf("s22"), 2),
                Clinical.CriteriaMapEntry("odd.a5", "ce-snap-iv-p-v1", listOf("s23"), 2),
                Clinical.CriteriaMapEntry("odd.a5", "ce-snap-iv-t-v1", listOf("s23"), 2),
                Clinical.CriteriaMapEntry("odd.a6", "ce-snap-iv-p-v1", listOf("s24"), 2),
                Clinical.CriteriaMapEntry("odd.a6", "ce-snap-iv-t-v1", listOf("s24"), 2),
                Clinical.CriteriaMapEntry("odd.a7", "ce-snap-iv-p-v1", listOf("s25"), 2),
                Clinical.CriteriaMapEntry("odd.a7", "ce-snap-iv-t-v1", listOf("s25"), 2),
                Clinical.CriteriaMapEntry("odd.a8", "ce-snap-iv-p-v1", listOf("s26"), 2),
                Clinical.CriteriaMapEntry("odd.a8", "ce-snap-iv-t-v1", listOf("s26"), 2),
                Clinical.CriteriaMapEntry("odd.b", "ce-odd-criteria-v1", listOf("oB1"), 2),
                Clinical.CriteriaMapEntry("odd.c", "ce-odd-criteria-v1", listOf("oC1"), 2),
                Clinical.CriteriaMapEntry("odd.d", "ce-odd-criteria-v1", listOf("oD1"), 2)
            ),
            differentials = listOf(
                Clinical.Differential("adhd", "اگر بدرفتاری از تکانه است (نه مقابله‌گری هدفمند) → SNAP-IV هر دو مرجع."),
                Clinical.Differential("family_stress", "اگر شروع هم‌زمان با بحران خانوادگی است → استرس محیطی را بررسی کنید.")
            ),
            nextInstrument = listOf("ce-odd-criteria-v1")
        ),
        Clinical.RuleSet(
            targetKey = "slow_learner",
            batteryVersion = "battery-v1",
            evidence = listOf(
                Clinical.EvidenceRule(Clinical.EvidenceKind.WECHSLER, "ce-wechsler-w4-v1", "danger", W.INSTRUMENT_DANGER, "هوشبهر کلی وکسلر در محدودهٔ مرزی (۷۰ تا ۸۵) است."),
                Clinical.EvidenceRule(Clinical.EvidenceKind.ANAMNESIS, "ce-anamnesis-v3", "danger", W.ANAMNESIS_FLAG, "افت تحصیلی تدریجی همه‌درسی در شرح‌حال ثبت شده است.")
            ),
            consensus = null,
            criteriaMap = listOf(
                Clinical.CriteriaMapEntry("bif.a", "ce-wechsler-w4-v1", emptyList(), 0),
                Clinical.CriteriaMapEntry("bif.b", "ce-anamnesis-v3", emptyList(), 0),
                Clinical.CriteriaMapEntry("bif.c", "ce-anamnesis-v3", emptyList(), 0)
            ),
            differentials = listOf(
                Clinical.Differential("opportunity_gap", "اگر استدلال سالم و شکاف پایه‌ای است → فقر فرصت؛ وکسلر فرق اصلی را می‌گوید."),
                Clinical.Differential("working_memory", "اگر فقط بار پردازش مشکل دارد و استدلال خوب است → حافظهٔ کاری.")
            ),
            nextInstrument = listOf("ce-anamnesis-v3")
        )
    )

    fun rulesOf(targetKey: String): Clinical.RuleSet? = RULES.firstOrNull { it.targetKey == targetKey }
}
