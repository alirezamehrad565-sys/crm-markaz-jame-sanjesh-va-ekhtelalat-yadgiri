package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Dashboard
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Schedule
import ir.sdt144.center.therapist.data.AppointmentEntity
import kotlinx.coroutines.launch
import java.time.Instant

/**
 * «داشبورد درمانگر» — ادغام داشبورد و روز کاری (برندهٔ مسابقهٔ موج ۵: طرح هیرو-اپراتیو
 * + نوار شمارندهٔ حفرپذیر و نگاه هفتگی از طرح آمار-اول + ویزارد حالت خالی طرح جریان-کلینیکال).
 * صاحب کار: تعریف مراجع، نوبت و حضور/غیابِ روز کاری همه از همین صفحهٔ اصلی.
 */

@Composable
fun TodayScreen(container: AppContainer, onNavigate: (String) -> Unit = {}) {
    val appointments by container.db.appointmentDao().observeAll().collectAsState(initial = emptyList())
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    var filter by remember { mutableStateOf<String?>(null) }

    val nowMs = System.currentTimeMillis()
    val todayJ = Jalali.tehranTodayJalali()
    val todayYmd = Jalali.tehranTodayYmd()
    // jalaliFullLabel ورودی میلادی می‌گیرد — باگ از موج ۲ (روی هر دستگاه با همان خروجی خراب بود)
    val todayLabel = Jalali.todayGregorianTehran().let { Jalali.jalaliFullLabel(it.gy, it.gm, it.gd) }
    val appts = appointments.map { e ->
        Dashboard.ApptLite(
            id = e.id, studentId = e.studentId,
            startAtMs = runCatching { Instant.parse(e.startAt).toEpochMilli() }.getOrDefault(0L),
            endAtMs = runCatching { Instant.parse(e.endAt).toEpochMilli() }.getOrDefault(0L),
            durationMin = e.durationMin, status = e.status, attendance = e.attendance
        )
    }
    val (dayStartIso, dayEndIso) = Schedule.tehranMinuteWindow(todayYmd, 0, 1440)
    val dayStartMs = runCatching { Instant.parse(dayStartIso).toEpochMilli() }.getOrDefault(0L)
    val dayEndMs = runCatching { Instant.parse(dayEndIso).toEpochMilli() }.getOrDefault(0L)
    val day = Dashboard.dayApptsOf(appts, dayStartMs, dayEndMs)
    val summary = Dashboard.daySummary(appts, dayStartMs, dayEndMs)
    val hero = Dashboard.heroOf(day, nowMs)
    val overdue = Dashboard.pendingPastOf(appts, nowMs)
    val week = Dashboard.weekBars(appts, nowMs, Jalali.TEHRAN_OFFSET_MS)
    val weekAttended = week.sumOf { it.attended }
    val weekDecided = week.sumOf { it.decided }
    val studentNameOf = { id: String -> students.firstOrNull { it.id == id }?.fullName ?: "—" }

    val setAttendance: (AppointmentEntity, String) -> Unit = { appt, status ->
        if (appt.attendance != status) {
            val before = appt.attendance
            scope.launch {
                container.db.appointmentDao().upsert(appt.copy(attendance = status, updatedAt = todayYmd))
                val r = snackbar.showSnackbar(
                    "حضور «" + Exercises.truncateLabel(studentNameOf(appt.studentId), 20) + "»: " +
                        (Schedule.ATTENDANCE_LABELS_FA[status] ?: status),
                    actionLabel = "واگرد"
                )
                if (r == SnackbarResult.ActionPerformed) {
                    container.db.appointmentDao().upsert(appt.copy(attendance = before, updatedAt = todayYmd))
                }
            }
        }
    }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(12.dp)) {
            Text("داشبورد — $todayLabel", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(8.dp))

            // اکشن‌های سریع صاحب کار: تعریف مراجع و نوبت از همان صفحهٔ اصلی
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = { onNavigate("students?add=1") }, modifier = Modifier.weight(1f)) {
                    Text("＋ مراجع تازه")
                }
                OutlinedButton(onClick = { onNavigate("calendar?add=1") }, modifier = Modifier.weight(1f)) {
                    Text("＋ نوبت تازه")
                }
            }
            Spacer(Modifier.height(10.dp))

            // کارت هیرو فاز-آگاه — جلسهٔ بعدی/در حال اجرا/ثبت‌نشده‌های گذشته
            when (val h = hero) {
                is Dashboard.Hero.InProgress -> appointments.firstOrNull { it.id == h.appt.id }?.let { entity ->
                    HeroSoonCard(
                        titleFa = "در حال اجرا",
                        minutesLabel = Jalali.faDigits(h.minutesLeft) + " دقیقه مانده",
                        appt = entity,
                        studentName = studentNameOf(h.appt.studentId),
                        tint = MaterialTheme.colorScheme.primaryContainer,
                        onAttendance = { status -> setAttendance(entity, status) }
                    )
                }
                is Dashboard.Hero.Soon -> appointments.firstOrNull { it.id == h.appt.id }?.let { entity ->
                    HeroSoonCard(
                        titleFa = "جلسهٔ بعدی",
                        minutesLabel = "تا شروع: " + Jalali.faDigits(h.minutesUntil) + " دقیقه",
                        appt = entity,
                        studentName = studentNameOf(h.appt.studentId),
                        tint = MaterialTheme.colorScheme.secondaryContainer,
                        onAttendance = { status -> setAttendance(entity, status) }
                    )
                }
                is Dashboard.Hero.PastPending -> HeroPastPendingCard(
                    count = h.overdue.size,
                    tint = MaterialTheme.colorScheme.tertiaryContainer,
                    onSweep = { filter = "pending" }
                )
                Dashboard.Hero.None -> {}
            }
            Spacer(Modifier.height(10.dp))

            // نوار شمارنده‌های حفرپذیر — لم = فیلتر فهرست
            Spacer(Modifier.height(10.dp))
            Text("امروز", style = MaterialTheme.typography.titleSmall)
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StatTile("همه", summary.all, filter == null) { filter = null }
                StatTile("حاضر", summary.present, filter == "present") { filter = if (filter == "present") null else "present" }
                StatTile("تأخیر", summary.late, filter == "late") { filter = if (filter == "late") null else "late" }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 6.dp)) {
                StatTile("غایب", summary.absent, filter == "absent") { filter = if (filter == "absent") null else "absent" }
                StatTile("بی‌حضور", summary.pending, filter == "pending") { filter = if (filter == "pending") null else "pending" }
                if (overdue.isNotEmpty()) {
                    AssistChip(onClick = { filter = "pending" }, label = { Text("⚠ " + Jalali.faDigits(overdue.size) + " گذشتهٔ ثبت‌نشده") })
                }
            }

            // نگاه هفتگی — نرخ حضور + ۷ نوار کوچک (شنبه‌مبنا)
            Spacer(Modifier.height(10.dp))
            Text("هفته", style = MaterialTheme.typography.titleSmall)
            Spacer(Modifier.height(6.dp))
            WeekGlance(week, weekAttended, weekDecided)
            Spacer(Modifier.height(10.dp))

            // فهرست روز کاری
            val shown = if (filter == null) day else day.filter { it.attendance == filter }
            val entityOf = { id: String -> appointments.firstOrNull { it.id == id } }
            if (students.isEmpty()) {
                EmptyCard(
                    "شروع کنید",
                    "اول مراجعین خود را تعریف کنید؛ بعد برای امروز نوبت بچینید."
                ) { onNavigate("students?add=1") }
            } else if (shown.isEmpty() && filter == null) {
                EmptyCard("امروز خالی است", "از «نوبت تازه» یا تب تقویم برای امروز نوبت بچینید.") {
                    onNavigate("calendar?add=1")
                }
            } else if (shown.isEmpty()) {
                Text("در این دسته جلسه‌ای نیست.", style = MaterialTheme.typography.bodyMedium)
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(shown, key = { it.id }) { lite ->
                        entityOf(lite.id)?.let { appt ->
                            DayAppointmentRow(
                                appt = appt,
                                studentName = studentNameOf(appt.studentId),
                                onAttendance = { status -> setAttendance(appt, status) }
                            )
                        }
                    }
                }
            }
        }
        SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp))
    }
}

/** کارت هیرو — جلسهٔ بعدی/در حال اجرا با حضور درجا (طرح هیرو-اپراتیو) */
@Composable
private fun HeroSoonCard(
    titleFa: String,
    minutesLabel: String,
    appt: AppointmentEntity,
    studentName: String,
    tint: Color,
    onAttendance: (String) -> Unit
) {
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = tint)) {
        Column(Modifier.padding(14.dp)) {
            Text(titleFa, style = MaterialTheme.typography.labelMedium)
            Text(studentName, style = MaterialTheme.typography.headlineSmall)
            Text(
                Dashboard.faTimeLabel(appt.startAt, appt.endAt) + " · " + Jalali.faDigits(appt.durationMin) + " دقیقه · " +
                    (Schedule.SESSION_TYPES.firstOrNull { it.key == appt.sessionType }?.label ?: appt.sessionType) +
                    " · " + minutesLabel,
                style = MaterialTheme.typography.bodySmall
            )
            Spacer(Modifier.height(8.dp))
            AttendanceSegment(appt.attendance, onAttendance)
        }
    }
}

@Composable
private fun HeroPastPendingCard(count: Int, tint: Color, onSweep: () -> Unit) {
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = tint)) {
        Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("روز رو به پایان است", style = MaterialTheme.typography.labelMedium)
                Text(Jalali.faDigits(count) + " جلسهٔ امروز ثبت‌نشده مانده", style = MaterialTheme.typography.titleMedium)
            }
            Button(onClick = onSweep) { Text("ثبت کن") }
        }
    }
}

/** کنترل حضور سگمنت‌دسته‌ای M3 — حالت انتخاب واقعی + idempotent */
@Composable
private fun AttendanceSegment(attendance: String, onAttendance: (String) -> Unit) {
    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
        listOf("present", "late", "absent").forEachIndexed { i, key ->
            SegmentedButton(
                selected = attendance == key,
                onClick = { onAttendance(key) },
                shape = SegmentedButtonDefaults.itemShape(index = i, count = 3)
            ) {
                Text(Schedule.ATTENDANCE_LABELS_FA[key] ?: key)
            }
        }
    }
}

/** کاشی شمارنده — حفر: لم همان زیرمجموعه را نشان می‌دهد */
@Composable
private fun StatTile(labelFa: String, count: Int, selected: Boolean, onClick: () -> Unit) {
    Card(
        onClick = onClick,
        colors = CardDefaults.cardColors(
            containerColor = if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f) else MaterialTheme.colorScheme.surfaceVariant
        )
    ) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(Jalali.faDigits(count), style = MaterialTheme.typography.titleLarge)
            Text(labelFa, style = MaterialTheme.typography.labelSmall)
        }
    }
}

/** نگاه هفتگی — نرخ حضور + ۷ نوار (شنبه‌مبنا) */
@Composable
private fun WeekGlance(week: List<Dashboard.WeekBar>, attended: Int, decided: Int) {
    val maxCount = maxOf(1, week.maxOf { it.count })
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            Text(
                if (decided == 0) "نرخ حضور هفته: —"
                else "نرخ حضور هفته: ٪" + Jalali.faDigits(((attended * 100) / decided).toString()),
                style = MaterialTheme.typography.bodySmall
            )
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                week.forEach { bar ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .height((if (bar.count == 0) 4 else (bar.count * 48) / maxCount).dp)
                                .clip(RoundedCornerShape(4.dp))
                                .background(if (bar.count > 0) MaterialTheme.colorScheme.primary.copy(alpha = 0.55f) else MaterialTheme.colorScheme.surfaceVariant)
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(bar.dayLabelFa, style = MaterialTheme.typography.labelSmall)
                        Text(Jalali.faDigits(bar.count), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }
    }
}

/** ردیف روز کاری — زمان، مراجع، کنترل حضور سگمنت‌دسته‌ای */
@Composable
private fun DayAppointmentRow(appt: AppointmentEntity, studentName: String, onAttendance: (String) -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(Dashboard.faTimeLabel(appt.startAt, appt.endAt), style = MaterialTheme.typography.titleMedium)
                Text(Jalali.faDigits(appt.durationMin) + " دقیقه", style = MaterialTheme.typography.bodySmall)
            }
            Text(studentName, style = MaterialTheme.typography.titleMedium)
            Text(
                Schedule.SESSION_TYPES.firstOrNull { it.key == appt.sessionType }?.label ?: appt.sessionType,
                style = MaterialTheme.typography.bodySmall
            )
            appt.note.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            Spacer(Modifier.height(8.dp))
            AttendanceSegment(appt.attendance, onAttendance)
        }
    }
}

/** حالت خالی راهنما — جایگزین return@Column نقدشده */
@Composable
private fun EmptyCard(titleFa: String, bodyFa: String, onCta: () -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp)) {
            Text(titleFa, style = MaterialTheme.typography.titleMedium)
            Text(bodyFa, style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(8.dp))
            Button(onClick = onCta) { Text("بریم") }
        }
    }
}
