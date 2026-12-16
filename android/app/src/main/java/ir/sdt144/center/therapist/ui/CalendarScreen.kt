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
import androidx.compose.runtime.LaunchedEffect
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
fun CalendarScreen(container: AppContainer, autoAddToday: Boolean = false) {
    val appointments by container.db.appointmentDao().observeAll().collectAsState(initial = emptyList())
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    val todayJ = Jalali.tehranTodayJalali()
    var viewJy by remember { mutableStateOf(todayJ.jy) }
    var viewJm by remember { mutableStateOf(todayJ.jm) }
    var selectedDay by remember { mutableStateOf<Pair<Int, Int>?>(null) } // (jm, jd)
    var showAdd by remember { mutableStateOf(false) }
    var conflictMsg by remember { mutableStateOf<String?>(null) }
    // اکشن سریع داشبورد: انتخاب امروز و بازشدن خودکار فرم نوبت
    LaunchedEffect(autoAddToday) {
        if (autoAddToday) {
            selectedDay = todayJ.jm to todayJ.jd
            showAdd = true
        }
    }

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
