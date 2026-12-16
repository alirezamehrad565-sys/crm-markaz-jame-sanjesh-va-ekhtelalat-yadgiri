package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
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
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.ui.Modifier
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
 * دیالوگ ثبت نوبت — استخراج‌شده از CalendarScreen (برندهٔ مسابقهٔ موج ۵: طرح هیرو-اپراتیو + DB)
 * تا داشبورد هم «نوبت تازه» را بدون کپی فرم صدا بزند.
 * رفع بگ take(4) یافتهٔ نقد: انتخاب مراجع با StudentPickerDialog جست‌وجویی و کامل.
 */
@Composable
fun AddAppointmentDialog(
    container: AppContainer,
    jalaliDay: Triple<Int, Int, Int>,
    existing: List<AppointmentEntity>,
    onDismiss: () -> Unit,
    onSave: (AppointmentEntity, List<String>) -> Unit
) {
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    var studentId by remember { mutableStateOf(students.firstOrNull()?.id ?: "") }
    var pickerOpen by remember { mutableStateOf(false) }
    var typeIdx by remember { mutableStateOf(0) }
    var hour by remember { mutableStateOf("9") }
    var minute by remember { mutableStateOf("0") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("ثبت نوبت") },
        text = {
            Column {
                Text("مراجع:", style = MaterialTheme.typography.labelMedium)
                OutlinedButton(
                    onClick = { pickerOpen = true },
                    modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp)
                ) {
                    Text(
                        students.firstOrNull { it.id == studentId }?.let { Exercises.truncateLabel(it.fullName, 24) }
                            ?: "انتخاب مراجع…"
                    )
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
                    OutlinedTextField(value = hour, onValueChange = { hour = Digits.digitsOnly(it).take(2) }, label = { Text("ساعت") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.padding(0.dp))
                    OutlinedTextField(value = minute, onValueChange = { minute = Digits.digitsOnly(it).take(2) }, label = { Text("دقیقه") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.padding(0.dp))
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

    if (pickerOpen) {
        StudentPickerDialog(
            students = students.filter { it.caseStage != "ended" },
            selectedId = studentId,
            onSelect = { studentId = it.id },
            onDismiss = { pickerOpen = false }
        )
    }
}
