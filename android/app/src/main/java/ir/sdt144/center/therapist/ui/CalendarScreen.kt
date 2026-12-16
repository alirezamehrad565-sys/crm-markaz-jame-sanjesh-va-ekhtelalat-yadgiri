package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.core.Digits
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Schedule
import ir.sdt144.center.therapist.data.AppointmentEntity
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

/**
 * تقویم جلالی — ستون فقرات اپ (طرح جِ برندهٔ مسابقه): شبکهٔ ماه، اسلات ۱۵ دقیقه‌ای،
 * ثبت نوبت با چک تعارض درجا و پیشنهاد اولین اسلات آزاد (مغز اسلات).
 */
@Composable
fun CalendarScreen(container: AppContainer) {
    val appointments by container.db.appointmentDao().observeAll().collectAsState(initial = emptyList())
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    val todayJ = Jalali.tehranTodayJalali()
    var viewJy by remember { mutableStateOf(todayJ.jy) }
    var viewJm by remember { mutableStateOf(todayJ.jm) }
    var selectedDay by remember { mutableStateOf<Pair<Int, Int>?>(null) } // (jm, jd)
    var showAdd by remember { mutableStateOf(false) }
    var conflictMsg by remember { mutableStateOf<String?>(null) }

    val monthLen = Jalali.monthLength(viewJy, viewJm)
    val firstG = Jalali.jalaliToGregorian(viewJy, viewJm, 1)
    val firstWeekday = Jalali.iranianWeekdayOfYmd(Jalali.ymdOf(firstG.gy, firstG.gm, firstG.gd))

    val countOf = { jd: Int ->
        val g = Jalali.jalaliToGregorian(viewJy, viewJm, jd)
        val (s, e) = Schedule.tehranMinuteWindow(Jalali.ymdOf(g.gy, g.gm, g.gd), 0, 1440)
        appointments.count { it.startAt >= s && it.startAt < e && it.status != Schedule.STATUS_CANCELLED }
    }

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            TextButton(onClick = {
                if (viewJm == 1) { viewJm = 12; viewJy -= 1 } else viewJm -= 1
            }) { Text("◂") }
            Text("${Jalali.JALALI_MONTHS_FA[viewJm - 1]} ${Jalali.faDigits(viewJy)}", style = MaterialTheme.typography.titleLarge)
            TextButton(onClick = {
                if (viewJm == 12) { viewJm = 1; viewJy += 1 } else viewJm += 1
            }) { Text("▸") }
        }

        LazyVerticalGrid(columns = GridCells.Fixed(7), modifier = Modifier.height(240.dp)) {
            items(Jalali.WEEKDAY_NAMES_FA) { d ->
                Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) { Text(d.take(1), style = MaterialTheme.typography.labelSmall) }
            }
            items(List(firstWeekday) { null }) { _ -> Box(Modifier.size(40.dp)) }
            items((1..monthLen).toList()) { jd ->
                val isToday = viewJy == todayJ.jy && viewJm == todayJ.jm && jd == todayJ.jd
                val n = countOf(jd)
                Box(
                    Modifier.size(40.dp).clickable { selectedDay = viewJm to jd }
                        .background(if (isToday) MaterialTheme.colorScheme.primary.copy(alpha = 0.15f) else Color.Transparent),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(Jalali.faDigits(jd), style = MaterialTheme.typography.bodySmall)
                        if (n > 0) Text(Jalali.faDigits(n), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                    }
                }
            }
        }

        val sel = selectedDay
        if (sel != null) {
            val g = Jalali.jalaliToGregorian(viewJy, sel.first, sel.second)
            val ymd = Jalali.ymdOf(g.gy, g.gm, g.gd)
            val (s, e) = Schedule.tehranMinuteWindow(ymd, 0, 1440)
            val dayAppts = appointments.filter { it.startAt >= s && it.startAt < e && it.status != Schedule.STATUS_CANCELLED }
                .sortedBy { it.startAt }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(Jalali.jalaliFullLabel(g.gy, g.gm, g.gd), style = MaterialTheme.typography.titleMedium)
                Button(onClick = { showAdd = true }) { Text("نوبت تازه") }
            }
            if (conflictMsg != null) {
                Text(conflictMsg!!, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            LazyColumn {
                items(dayAppts, key = { it.id }) { appt ->
                    val start = Instant.parse(appt.startAt).plusMillis(Jalali.TEHRAN_OFFSET_MS)
                    val hh = start.atOffset(java.time.ZoneOffset.UTC).hour
                    val mm = start.atOffset(java.time.ZoneOffset.UTC).minute
                    Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                        Column(Modifier.padding(10.dp)) {
                            Text("${Jalali.faDigits("%02d:%02d".format(hh, mm))} — " +
                                (students.firstOrNull { it.id == appt.studentId }?.fullName ?: "—"))
                            Text(
                                (Schedule.SESSION_TYPES.firstOrNull { it.key == appt.sessionType }?.label ?: "") +
                                    " · حضور: " + (Schedule.ATTENDANCE_LABELS_FA[appt.attendance] ?: appt.attendance),
                                style = MaterialTheme.typography.bodySmall
                            )
                            TextButton(onClick = {
                                scope.launch {
                                    container.db.appointmentDao().upsert(appt.copy(status = Schedule.STATUS_CANCELLED, updatedAt = Jalali.tehranTodayYmd()))
                                }
                            }) { Text("لغو") }
                        }
                    }
                }
            }
        }

        if (showAdd && sel != null) {
            AddAppointmentDialog(
                container = container,
                jalaliDay = Triple(viewJy, sel.first, sel.second),
                existing = appointments,
                onDismiss = { showAdd = false; conflictMsg = null },
                onSave = { appt, warnings ->
                    if (warnings.isEmpty()) {
                        scope.launch { container.db.appointmentDao().upsert(appt) }
                        showAdd = false; conflictMsg = null
                    } else {
                        conflictMsg = warnings.joinToString(" | ")
                    }
                }
            )
        }
    }
}

@Composable
private fun AddAppointmentDialog(
    container: AppContainer,
    jalaliDay: Triple<Int, Int, Int>,
    existing: List<AppointmentEntity>,
    onDismiss: () -> Unit,
    onSave: (AppointmentEntity, List<String>) -> Unit
) {
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    var studentId by remember { mutableStateOf(students.firstOrNull()?.id ?: "") }
    var typeIdx by remember { mutableStateOf(0) }
    var hour by remember { mutableStateOf("9") }
    var minute by remember { mutableStateOf("0") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("ثبت نوبت") },
        text = {
            Column {
                if (students.isEmpty()) {
                    Text("اول یک مراجع در تب «مراجعین» تعریف کنید.")
                    return@Column
                }
                Text("مراجع:", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    students.take(4).forEach { st ->
                        OutlinedButton(
                            onClick = { studentId = st.id },
                            modifier = Modifier.border(1.dp, if (studentId == st.id) MaterialTheme.colorScheme.primary else Color.Transparent)
                        ) { Text(Exercises.truncateLabel(st.fullName, 10)) }
                    }
                }
                Text("نوع جلسه:", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Schedule.SESSION_TYPES.take(3).forEachIndexed { i, t ->
                        OutlinedButton(onClick = { typeIdx = i }) { Text(t.label) }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Schedule.SESSION_TYPES.drop(3).forEachIndexed { i, t ->
                        OutlinedButton(onClick = { typeIdx = i + 3 }) { Text(t.label) }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = hour, onValueChange = { hour = Digits.digitsOnly(it).take(2) }, label = { Text("ساعت") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.size(width = 90.dp, height = 70.dp))
                    OutlinedTextField(value = minute, onValueChange = { minute = Digits.digitsOnly(it).take(2) }, label = { Text("دقیقه") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.size(width = 90.dp, height = 70.dp))
                }
                Text(Schedule.SESSION_TYPES[typeIdx].hint, style = MaterialTheme.typography.labelSmall)
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            }
        },
        confirmButton = {
            Button(onClick = {
                val h = hour.toIntOrNull(); val m = minute.toIntOrNull()
                when {
                    studentId.isEmpty() -> error = "مراجع را انتخاب کنید"
                    h == null || h !in 0..23 -> error = "ساعت نامعتبر است"
                    m == null || m !in 0..59 || m % Schedule.SLOT_MINUTES != 0 -> error = "دقیقه باید مضرب ${Schedule.SLOT_MINUTES} باشد"
                    else -> {
                        val g = Jalali.jalaliToGregorian(jalaliDay.first, jalaliDay.second, jalaliDay.third)
                        val ymd = Jalali.ymdOf(g.gy, g.gm, g.gd)
                        val startMin = h * 60 + m
                        val type = Schedule.SESSION_TYPES[typeIdx]
                        val duration = Schedule.clampDuration(type.durationMin)
                        val (wStart, _) = Schedule.tehranMinuteWindow(ymd, startMin, startMin + Schedule.SLOT_MINUTES)
                        val startIso = Schedule.snapToSlot(wStart)
                        val endIso = Schedule.addMinutes(startIso, duration.toLong())
                        val staffId = "therapist-local"
                        val warnings = Schedule.findOverlaps(
                            existing.map { Schedule.ExistingAppointment(it.id, it.staffId, it.startAt, it.endAt, it.status) },
                            Schedule.ProposedWindow(staffId, startIso, endIso)
                        ).map { "تعارض با جلسهٔ موجود: ${Instant.parse(it.existingStartAt)} تا ${Instant.parse(it.existingEndAt)}" }
                        val nowYmd = Jalali.tehranTodayYmd()
                        onSave(
                            AppointmentEntity(
                                id = UUID.randomUUID().toString().take(12),
                                studentId = studentId, staffId = staffId,
                                sessionType = type.key,
                                startAt = startIso, endAt = endIso, durationMin = duration,
                                status = Schedule.STATUS_SCHEDULED, attendance = "pending",
                                note = "", createdAt = nowYmd, updatedAt = nowYmd
                            ),
                            warnings
                        )
                    }
                }
            }) { Text("ثبت") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}
