package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.CaseFlow
import ir.sdt144.center.therapist.core.DailyCheck
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Stats
import java.time.Instant
import java.util.Locale
import kotlin.math.roundToInt

/**
 * آمار درمانگر (درخواست ۱۴۰۵/۹/۲۴) — نمای ۷ روز اخیر از دادهٔ کاملاً محلی.
 * محاسبه در core/Stats.kt (خالص و تست‌پذیر با nowMs تزریقی)؛ این صفحه فقط مپ و نمایش است.
 */
@Composable
fun StatsScreen(container: AppContainer) {
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val sessions by container.db.gameSessionDao().observeRecent().collectAsState(initial = emptyList())
    val appts by container.db.appointmentDao().observeAll().collectAsState(initial = emptyList())
    val checks by container.db.dailyCheckDao().observeRecent().collectAsState(initial = emptyList())

    val nowMs = remember { System.currentTimeMillis() }
    val summary = remember(students, sessions, appts, checks, nowMs) {
        Stats.summarize(
            students.map { Stats.StudentInput(it.id, it.caseStage) },
            sessions.mapNotNull { s ->
                runCatching {
                    Stats.SessionInput(s.score, s.statusKind, Instant.parse(s.endedAt).toEpochMilli(), s.studentId)
                }.getOrNull()
            },
            appts.mapNotNull { a ->
                runCatching { Stats.ApptInput(a.status, Instant.parse(a.startAt).toEpochMilli()) }.getOrNull()
            },
            checks.map { c -> Stats.CheckInput(c.studentId, c.dayYmd, c.epochMs, c.domain, c.score) },
            nowMs
        )
    }

    Column(Modifier.fillMaxSize().padding(12.dp).verticalScroll(rememberScrollState())) {
        Text("آمار درمانگر", style = MaterialTheme.typography.titleLarge)
        Text(
            "پنجرهٔ " + Jalali.faDigits(7) + " روز اخیر — همه‌چیز فقط از دادهٔ همین دستگاه.",
            style = MaterialTheme.typography.bodySmall
        )
        Spacer(Modifier.height(10.dp))

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text("مراجعین: " + Jalali.faDigits(summary.studentsTotal), style = MaterialTheme.typography.titleMedium)
                if (summary.stageCounts.isEmpty()) {
                    Text("هنوز مراجعی ثبت نشده است.", style = MaterialTheme.typography.bodySmall)
                }
                summary.stageCounts.forEach { (stage, count) ->
                    Text(CaseFlow.labelOf(stage) + ": " + Jalali.faDigits(count), style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        Spacer(Modifier.height(8.dp))

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text("بازی در ۷ روز اخیر", style = MaterialTheme.typography.titleMedium)
                if (summary.sessions7d == 0) {
                    Text("جلسهٔ بازی‌ای در این پنجره نیست.", style = MaterialTheme.typography.bodySmall)
                }
                Text(
                    "جلسات: " + Jalali.faDigits(summary.sessions7d) +
                        " · میانگین امتیاز: " + Jalali.faDigits(summary.avgScore7d) +
                        " · بهترین: " + Jalali.faDigits(summary.bestScore7d),
                    style = MaterialTheme.typography.bodySmall
                )
                Text(
                    "خوب " + Jalali.faDigits(summary.goodCount7d) +
                        " · متوسط " + Jalali.faDigits(summary.normalCount7d) +
                        " · نیازمند توجه " + Jalali.faDigits(summary.watchCount7d),
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }
        Spacer(Modifier.height(8.dp))

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text("نوبت‌ها در ۷ روز اخیر", style = MaterialTheme.typography.titleMedium)
                Text(
                    "برنامه‌ریزی‌شده: " + Jalali.faDigits(summary.appts7d) +
                        " · لغوشده: " + Jalali.faDigits(summary.apptsCancelled7d),
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }
        Spacer(Modifier.height(8.dp))

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text("سنجش روزانه در ۷ روز اخیر", style = MaterialTheme.typography.titleMedium)
                Text(
                    "ثبت‌ها: " + Jalali.faDigits(summary.checks7d) +
                        " · روزهای سنجش: " + Jalali.faDigits(summary.checkDays7d),
                    style = MaterialTheme.typography.bodySmall
                )
                if (summary.domainAverages.isEmpty()) {
                    Text("هنوز سنجشی ثبت نشده — از تب «ارزیابی» بخش «سنجش روزانه».", style = MaterialTheme.typography.bodySmall)
                }
                summary.domainAverages.forEach { p ->
                    Text(
                        DailyCheck.labelOf(p.first) + ": " + Jalali.faDigits(fmt1(p.second)) + " از " + Jalali.faDigits(4),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }
    }
}

/** نمایش میانگین با یک رقم اعشار به سبک فارسی (۳/۲) */
private fun fmt1(v: Double): String {
    val r = (v * 10).roundToInt() / 10.0
    return if (r == r.toInt().toDouble()) r.toInt().toString()
    else String.format(Locale.US, "%.1f", r).replace('.', '/')
}
