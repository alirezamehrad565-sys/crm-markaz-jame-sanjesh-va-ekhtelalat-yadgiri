package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Schedule
import ir.sdt144.center.therapist.data.AppointmentEntity
import kotlinx.coroutines.launch
import java.time.Instant

/**
 * صفحهٔ روز کاری (رودمپ از نگاه درمانگر — ۱۴۰۵/۹/۲۴): خلاصهٔ امروز + جلسهٔ بعدی + اکشن حضور.
 * همه‌چیز آفلاین از Room محلی؛ شمارنده‌ها «حفر» دارند — لم روی هر چیپ همان زیرمجموعه را نشان می‌دهد (قانون ۳).
 */
@Composable
fun TodayScreen(container: AppContainer) {
    val appointments by container.db.appointmentDao().observeAll().collectAsState(initial = emptyList())
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    var filter by remember { mutableStateOf<String?>(null) }

    val todayJ = Jalali.tehranTodayJalali()
    val todayYmd = Jalali.tehranTodayYmd()
    val (dayStart, dayEnd) = Schedule.tehranMinuteWindow(todayYmd, 0, 1440)
    val dayAppts = appointments.filter { it.startAt >= dayStart && it.startAt < dayEnd && it.status != Schedule.STATUS_CANCELLED }
    val studentNameOf = { id: String -> students.firstOrNull { it.id == id }?.fullName ?: "—" }
    val attendanceCounts = dayAppts.groupBy { it.attendance }.mapValues { (_, v) -> v.size }
    val nowMs = System.currentTimeMillis()
    val nextAppt = dayAppts
        .filter { it.attendance == "pending" && runCatching { Instant.parse(it.startAt).toEpochMilli() >= nowMs }.getOrDefault(false) }
        .minByOrNull { runCatching { Instant.parse(it.startAt).toEpochMilli() }.getOrDefault(Long.MAX_VALUE) }

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Text("روز کاری — " + Jalali.jalaliFullLabel(todayJ.jy, todayJ.jm, todayJ.jd), style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(8.dp))

        // خلاصهٔ روز با حفر — هر چیپ به فهرست خودش می‌رود
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AssistChip(onClick = { filter = null }, label = { Text("همهٔ امروز ${Jalali.faDigits(dayAppts.size)}") })
            AssistChip(
                onClick = { filter = "present" },
                label = { Text("حاضر ${Jalali.faDigits(attendanceCounts["present"] ?: 0)}") }
            )
            AssistChip(
                onClick = { filter = "late" },
                label = { Text("تأخیر ${Jalali.faDigits(attendanceCounts["late"] ?: 0)}") }
            )
        }
        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AssistChip(
                onClick = { filter = "absent" },
                label = { Text("غایب ${Jalali.faDigits(attendanceCounts["absent"] ?: 0)}") }
            )
            AssistChip(
                onClick = { filter = "pending" },
                label = { Text("بی‌حضور ${Jalali.faDigits(attendanceCounts["pending"] ?: 0)}") }
            )
        }
        Spacer(Modifier.height(8.dp))

        // جلسهٔ بعدی — نوبت بی‌حضورِ زودترین امروز
        nextAppt?.let { appt ->
            Card(
                Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
            ) {
                Column(Modifier.padding(12.dp)) {
                    Text("جلسهٔ بعدی", style = MaterialTheme.typography.labelMedium)
                    val start = Instant.parse(appt.startAt).plusMillis(Jalali.TEHRAN_OFFSET_MS)
                    val timeLabel = "%02d:%02d".format(start.atOffset(java.time.ZoneOffset.UTC).hour, start.atOffset(java.time.ZoneOffset.UTC).minute)
                    Text(Jalali.faDigits(timeLabel) + " — " + studentNameOf(appt.studentId), style = MaterialTheme.typography.titleMedium)
                    Text(
                        Schedule.SESSION_TYPES.firstOrNull { it.key == appt.sessionType }?.label ?: appt.sessionType,
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
        }

        val shown = if (filter == null) dayAppts else dayAppts.filter { it.attendance == filter }
        if (shown.isEmpty()) {
            Text("جلسه‌ای برای این فهرست نیست — از تب «تقویم» نوبت بچینید.", style = MaterialTheme.typography.bodyMedium)
            return@Column
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(shown, key = { it.id }) { appt ->
                AppointmentCard(
                    appt = appt,
                    studentName = studentNameOf(appt.studentId),
                    onAttendance = { status ->
                        scope.launch { container.db.appointmentDao().upsert(appt.copy(attendance = status, updatedAt = todayYmd)) }
                    }
                )
            }
        }
    }
}

@Composable
private fun AppointmentCard(appt: AppointmentEntity, studentName: String, onAttendance: (String) -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            val start = Instant.parse(appt.startAt).plusMillis(Jalali.TEHRAN_OFFSET_MS)
            val timeLabel = "%02d:%02d".format(start.atOffset(java.time.ZoneOffset.UTC).hour, start.atOffset(java.time.ZoneOffset.UTC).minute)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(timeLabel, style = MaterialTheme.typography.titleMedium)
                Text(Jalali.faDigits(appt.durationMin) + " دقیقه", style = MaterialTheme.typography.bodySmall)
            }
            Text(studentName, style = MaterialTheme.typography.titleMedium)
            Text(
                Schedule.SESSION_TYPES.firstOrNull { it.key == appt.sessionType }?.label ?: appt.sessionType,
                style = MaterialTheme.typography.bodySmall
            )
            appt.note.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Spacer(Modifier.width(0.dp))
                TextButton(onClick = { onAttendance("present") }) { Text("حاضر") }
                TextButton(onClick = { onAttendance("late") }) { Text("تأخیر") }
                TextButton(onClick = { onAttendance("absent") }) { Text("غایب") }
            }
            Text(
                "وضعیت: " + (Schedule.ATTENDANCE_LABELS_FA[appt.attendance] ?: appt.attendance),
                style = MaterialTheme.typography.labelSmall
            )
        }
    }
}
