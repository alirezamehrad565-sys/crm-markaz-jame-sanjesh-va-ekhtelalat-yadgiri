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
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Wechsler

/**
 * ارزیابی: دو بخش — «مسیر تشخیص» (پورت موتور شواهد/هم‌رأیی مرکز) و «وکسلر» (پورت هستهٔ نرم‌ها).
 */
@Composable
fun AssessmentScreen(container: AppContainer) {
    var segment by remember { mutableStateOf(0) }
    Column(Modifier.fillMaxSize().padding(12.dp).verticalScroll(rememberScrollState())) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = segment == 0, onClick = { segment = 0 }, label = { Text("مسیر تشخیص") })
            FilterChip(selected = segment == 1, onClick = { segment = 1 }, label = { Text("وکسلر") })
        }
        Spacer(Modifier.height(8.dp))
        if (segment == 0) ClinicalSection() else WechslerSection(container)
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
