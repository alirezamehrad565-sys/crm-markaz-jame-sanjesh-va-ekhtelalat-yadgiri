package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Clinical
import ir.sdt144.center.therapist.core.ClinicalRules
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.core.Jalali
import androidx.compose.foundation.horizontalScroll
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.rememberCoroutineScope
import ir.sdt144.center.therapist.core.DailyCheck
import ir.sdt144.center.therapist.core.Wechsler
import ir.sdt144.center.therapist.data.DailyCheckEntity
import ir.sdt144.center.therapist.data.StudentEntity
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

/**
 * ارزیابی: سه بخش — «مسیر تشخیص» (پورت موتور شواهد/هم‌رأیی مرکز)، «وکسلر» (پورت هستهٔ نرم‌ها)
 * و «سنجش روزانه» (درخواست ۱۴۰۵/۹/۲۴ — ثبت روزانهٔ پنج حوزهٔ پایه با منطق core/DailyCheck.kt).
 */
@Composable
fun AssessmentScreen(container: AppContainer) {
    var segment by remember { mutableStateOf(0) }
    Column(Modifier.fillMaxSize().padding(12.dp).verticalScroll(rememberScrollState())) {
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FilterChip(selected = segment == 0, onClick = { segment = 0 }, label = { Text("مسیر تشخیص") })
            FilterChip(selected = segment == 1, onClick = { segment = 1 }, label = { Text("وکسلر") })
            FilterChip(selected = segment == 2, onClick = { segment = 2 }, label = { Text("سنجش روزانه") })
        }
        Spacer(Modifier.height(8.dp))
        when (segment) {
            0 -> ClinicalSection()
            1 -> WechslerSection(container)
            else -> DailyCheckSection(container)
        }
    }
}

@Composable
private fun ClinicalSection() {
    var targetIdx by remember { mutableStateOf(0) }
    val targets = ClinicalRules.RULES
    val ruleSet = targets[targetIdx]
    var dangerKeys by remember { mutableStateOf(setOf<String>()) }
    var warnKeys by remember { mutableStateOf(setOf<String>()) }
    var anamnesis by remember { mutableStateOf(false) }
    var fsiqInput by remember { mutableStateOf("") }

    val keyOf = { rule: Clinical.EvidenceRule -> rule.toolKey + "#" + (rule.subscaleId ?: "") + "#" + rule.band }
    val events = buildList {
        ruleSet.evidence.forEach { rule ->
            val key = keyOf(rule)
            when {
                rule.band == "danger" && key in dangerKeys -> add(Clinical.EvidenceEvent(rule.toolKey, "danger", rule.subscaleId, "2026-01-01T00:00:00Z"))
                rule.band == "warn" && key in warnKeys -> add(Clinical.EvidenceEvent(rule.toolKey, "warn", rule.subscaleId, "2026-01-01T00:00:00Z"))
            }
        }
    }
    val fsiq = fsiqInput.toIntOrNull()
    val input = Clinical.InferInput(
        events = events,
        wechslerFsiq = fsiq,
        anamnesisTargets = if (anamnesis) setOf(ruleSet.targetKey) else emptySet()
    )
    val hyp = Clinical.infer(ruleSet, ClinicalRules.TARGET_TITLES_FA[ruleSet.targetKey] ?: ruleSet.targetKey, input)

    Text("هدف تشخیصی:", style = MaterialTheme.typography.titleSmall)
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        targets.take(5).forEachIndexed { i, r ->
            FilterChip(
                selected = targetIdx == i,
                onClick = { targetIdx = i; dangerKeys = emptySet(); warnKeys = emptySet() },
                label = { Text(ClinicalRules.TARGET_TITLES_FA[r.targetKey] ?: r.targetKey) }
            )
        }
    }
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        targets.drop(5).forEachIndexed { i, r ->
            FilterChip(
                selected = targetIdx == i + 5,
                onClick = { targetIdx = i + 5; dangerKeys = emptySet(); warnKeys = emptySet() },
                label = { Text(ClinicalRules.TARGET_TITLES_FA[r.targetKey] ?: r.targetKey) }
            )
        }
    }

    Spacer(Modifier.height(8.dp))
    Text("شواهد — لم روی هر مورد یعنی ثبت در همان باند:", style = MaterialTheme.typography.titleSmall)
    Column {
        ruleSet.evidence.forEach { rule ->
            val key = keyOf(rule)
            val selectedNow = (rule.band == "danger" && key in dangerKeys) || (rule.band == "warn" && key in warnKeys)
            FilterChip(
                selected = selectedNow,
                onClick = {
                    when (rule.band) {
                        "danger" -> dangerKeys = if (key in dangerKeys) dangerKeys - key else dangerKeys + key
                        "warn" -> warnKeys = if (key in warnKeys) warnKeys - key else warnKeys + key
                    }
                },
                label = {
                    Text((if (rule.band == "danger") "[خطر] " else "[هشدار] ") + rule.toolKey + (rule.subscaleId?.let { "/$it" } ?: ""))
                }
            )
        }
    }
    if (ruleSet.evidence.any { it.kind == Clinical.EvidenceKind.ANAMNESIS }) {
        FilterChip(selected = anamnesis, onClick = { anamnesis = !anamnesis }, label = { Text("پرچم شرح‌حال") })
    }
    if (ruleSet.evidence.any { it.kind == Clinical.EvidenceKind.WECHSLER }) {
        OutlinedTextField(
            value = fsiqInput,
            onValueChange = { fsiqInput = it.filter { c -> c.isDigit() }.take(3) },
            label = { Text("هوش‌بهر کل وکسلر") }
        )
    }

    Spacer(Modifier.height(10.dp))
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            Text("${hyp.targetTitle} — نمرهٔ شواهد: ${Jalali.faDigits(hyp.score)}", style = MaterialTheme.typography.titleMedium)
            Text("اطمینان: ${hyp.confidence}", style = MaterialTheme.typography.titleSmall)
            hyp.evidenceFa.forEach { Text("• $it", style = MaterialTheme.typography.bodySmall) }
            if (hyp.consensusOneSided) {
                Text("• گزارش خانه و مدرسه هم‌رأی نیست — هیچ‌کدام را قطعی نگیرید.", style = MaterialTheme.typography.bodySmall)
            }
            hyp.missingFa.forEach { Text("▢ $it", style = MaterialTheme.typography.bodySmall) }
            if (hyp.differentialsFa.isNotEmpty()) {
                Spacer(Modifier.height(4.dp))
                Text("تفریب‌ها:", style = MaterialTheme.typography.labelMedium)
                hyp.differentialsFa.forEach { Text("→ $it", style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}

@Composable
private fun WechslerSection(container: AppContainer) {
    var bjy by remember { mutableStateOf("1398") }
    var bjm by remember { mutableStateOf("1") }
    var bjd by remember { mutableStateOf("1") }
    val todayJ = Jalali.tehranTodayJalali()
    var raws by remember { mutableStateOf(mapOf<String, String>()) }
    var result by remember { mutableStateOf<Wechsler.WechslerResult?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    Text("تاریخ تولد (جلالی):", style = MaterialTheme.typography.titleSmall)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(value = bjy, onValueChange = { bjy = it.filter { c -> c.isDigit() }.take(4) }, label = { Text("سال") })
        OutlinedTextField(value = bjm, onValueChange = { bjm = it.filter { c -> c.isDigit() }.take(2) }, label = { Text("ماه") })
        OutlinedTextField(value = bjd, onValueChange = { bjd = it.filter { c -> c.isDigit() }.take(2) }, label = { Text("روز") })
    }
    Text("آزمون امروز: " + Jalali.faDigits("${todayJ.jy}/${Jalali.pad2(todayJ.jm)}/${Jalali.pad2(todayJ.jd)}"), style = MaterialTheme.typography.bodySmall)

    Spacer(Modifier.height(6.dp))
    Wechsler.SUBTEST_CODES.chunked(3).forEach { rowCodes ->
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            rowCodes.forEach { code ->
                OutlinedTextField(
                    value = raws[code] ?: "",
                    onValueChange = { v -> raws = raws + (code to v.filter { c -> c.isDigit() }.take(3)) },
                    label = { Text(code) }
                )
            }
        }
    }
    Spacer(Modifier.height(6.dp))
    Button(onClick = {
        val y = bjy.toIntOrNull(); val m = bjm.toIntOrNull(); val d = bjd.toIntOrNull()
        when {
            y == null || m == null || d == null || m !in 1..12 || d !in 1..Jalali.monthLength(y, m) ->
                error = "تاریخ تولد نامعتبر است"
            else -> {
                error = null
                val rawMap: Map<String, Int?> = Wechsler.SUBTEST_CODES.associateWith { raws[it]?.toIntOrNull() }
                result = Wechsler.analyze(
                    container.norms, rawMap,
                    Jalali.JalaliParts(todayJ.jy, todayJ.jm, todayJ.jd),
                    Jalali.JalaliParts(y, m, d)
                )
            }
        }
    }) { Text("محاسبهٔ نیم‌رخ") }
    error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }

    result?.let { r ->
        Spacer(Modifier.height(8.dp))
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text(
                    "سن آزمودنی: ${Jalali.faDigits(r.age.years)} سال، ${Jalali.faDigits(r.age.months)} ماه، ${Jalali.faDigits(r.age.days)} روز — باند نرم: ${r.age.band}",
                    style = MaterialTheme.typography.bodySmall
                )
                r.indices.forEach { (key, idx) ->
                    Text(
                        "${idx.fa} ($key): جمع ${Jalali.faDigits(idx.sum)} → نمرهٔ معیار " +
                            (idx.scaled?.let { Jalali.faDigits(it) } ?: "—") +
                            (idx.percentile?.let { " · صدک ${Jalali.faDigits(it)}" } ?: ""),
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
                r.gai?.let { gai ->
                    Text(
                        "شاخص توان عمومی (GAI): جمع ${Jalali.faDigits(gai.total)} → ${gai.scaled?.let { Jalali.faDigits(it) } ?: "—"} — ${gai.validity}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
                r.indices["FSIQ"]?.scaled?.let { scaled ->
                    Text("باند هوش‌بهر کل: ${Clinical.fsiqBandOf(scaled).fa}", style = MaterialTheme.typography.bodyMedium)
                }
                if (r.gatedAway.isNotEmpty()) {
                    Text("گیت جانشین‌ها فعال شد: ${r.gatedAway.joinToString("، ")}", style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}

/** بخش سنجش روزانه (درخواست ۱۴۰۵/۹/۲۴) — پنج حوزه با مقیاس ۰–۴؛ ذخیره در daily_checks */
@Composable
private fun DailyCheckSection(container: AppContainer) {
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val recent by container.db.dailyCheckDao().observeRecent().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    var picked by remember { mutableStateOf<StudentEntity?>(null) }
    var scores by remember { mutableStateOf<Map<String, Int>>(emptyMap()) }
    var done by remember { mutableStateOf<Pair<DailyCheck.Headline, List<DailyCheck.Entry>>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    if (students.isEmpty()) {
        Text("برای سنجش روزانه، اول یک مراجع در تب «مراجع» تعریف کنید.", style = MaterialTheme.typography.bodyMedium)
        return
    }

    Text("مراجع امروز:", style = MaterialTheme.typography.labelMedium)
    Row(
        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        students.forEach { st ->
            FilterChip(
                selected = picked?.id == st.id,
                onClick = { picked = st; done = null },
                label = { Text(Exercises.truncateLabel(st.fullName, 12)) }
            )
        }
    }
    Spacer(Modifier.height(8.dp))

    if (picked != null) {
        Text("برای هر حوزه امتیاز ۰ تا ۴ بدهید (۰ خیلی ضعیف تا ۴ عالی):", style = MaterialTheme.typography.labelMedium)
        Spacer(Modifier.height(4.dp))
        DailyCheck.DOMAINS.forEach { d ->
            Text(d.labelFa, style = MaterialTheme.typography.labelSmall)
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                DailyCheck.SCALE_LABELS.forEachIndexed { idx, _ ->
                    FilterChip(
                        selected = scores[d.key] == idx,
                        onClick = { scores = scores + (d.key to idx) },
                        label = { Text(Jalali.faDigits(idx)) }
                    )
                }
            }
            Spacer(Modifier.height(4.dp))
        }
        error?.let {
            Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }
        Button(
            onClick = {
                val entries = scores.map { DailyCheck.Entry(it.key, it.value) }
                if (!DailyCheck.validate(entries)) {
                    error = "حداقل یک حوزه را امتیاز دهید"
                } else {
                    error = null
                    val target = picked!!
                    val nowMs = System.currentTimeMillis()
                    val day = Jalali.tehranTodayYmd(nowMs)
                    val h = DailyCheck.headline(entries)
                    scope.launch {
                        container.db.dailyCheckDao().insertAll(
                            entries.map { e ->
                                DailyCheckEntity(
                                    id = UUID.randomUUID().toString().take(12),
                                    studentId = target.id,
                                    dayYmd = day,
                                    domain = e.domain,
                                    score = e.score,
                                    statusKind = h.statusKind,
                                    epochMs = nowMs,
                                    createdAt = Instant.ofEpochMilli(nowMs).toString()
                                )
                            }
                        )
                    }
                    done = h to entries
                    scores = emptyMap()
                }
            },
            modifier = Modifier.fillMaxWidth()
        ) { Text("ثبت سنجش امروز") }

        done?.let { (h, es) ->
            Spacer(Modifier.height(8.dp))
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp)) {
                    Text("ثبت شد — تحلیل امروز", style = MaterialTheme.typography.labelMedium)
                    Text(h.headlineFa, style = MaterialTheme.typography.titleSmall)
                    DailyCheck.weakest(es)?.let { w ->
                        Text("ضعیف‌ترین حوزه: " + w.labelFa, style = MaterialTheme.typography.bodySmall)
                    }
                    DailyCheck.strongest(es)?.let { s ->
                        Text("قوی‌ترین حوزه: " + s.labelFa, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    } else {
        Text("اول مراجع را انتخاب کنید.", style = MaterialTheme.typography.bodySmall)
    }

    Spacer(Modifier.height(12.dp))
    Text("ثبت‌های اخیر (${Jalali.faDigits(recent.size)})", style = MaterialTheme.typography.titleSmall)
    if (recent.isEmpty()) {
        Text("هنوز سنجشی ثبت نشده است.", style = MaterialTheme.typography.bodySmall)
    }
    recent.take(12)
        .groupBy { it.studentId to it.dayYmd }
        .entries.take(6)
        .forEach { (_, rows) ->
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(8.dp)) {
                    val name = students.firstOrNull { it.id == rows.first().studentId }?.fullName ?: "بدون پرونده"
                    Text(name + " · " + rows.first().dayYmd, style = MaterialTheme.typography.bodySmall)
                    Text(
                        rows.joinToString(" · ") { DailyCheck.labelOf(it.domain) + " " + Jalali.faDigits(it.score) },
                        style = MaterialTheme.typography.labelSmall
                    )
                }
            }
            Spacer(Modifier.height(6.dp))
        }
}
