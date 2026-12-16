package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.CaseFlow
import ir.sdt144.center.therapist.core.Digits
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Schedule
import ir.sdt144.center.therapist.data.CaseEventEntity
import ir.sdt144.center.therapist.data.ProtocolEntity
import ir.sdt144.center.therapist.data.StudentEntity
import kotlinx.coroutines.launch
import java.util.UUID

/**
 * مدیریت مراجعین + گردش پرونده (رودمپ از نگاه درمانگر — ۱۴۰۵/۹/۲۴):
 * هر مراجع یک مرحلهٔ پرونده دارد (CaseFlow) و هر تغییر مرحله در case_events محلی ثبت می‌شود.
 * ویزارد تعریف با پیشنهاد پروتکل از NEED_PROTOCOL_SUGGESTIONS (پورت مرکز)؛ بدون سید فیک.
 */
@Composable
fun StudentsScreen(container: AppContainer, autoAdd: Boolean = false) {
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val caseEvents by container.db.caseEventDao().observeAll().collectAsState(initial = emptyList())
    val libraryProtocols by container.db.protocolDao().observeAll().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    var showAdd by remember { mutableStateOf(false) }
    // اکشن سریع داشبورد: بازشدن خودکار فرم تعریف مراجع
    LaunchedEffect(autoAdd) { if (autoAdd) showAdd = true }
    var flowTarget by remember { mutableStateOf<StudentEntity?>(null) }
    var historyTarget by remember { mutableStateOf<StudentEntity?>(null) }
    var query by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<StudentEntity?>(null) }
    var confirmDelete by remember { mutableStateOf<StudentEntity?>(null) }

    val lastEventOf = { id: String -> caseEvents.firstOrNull { it.studentId == id } }

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Text("مدیریت مراجعین (${Jalali.faDigits(students.size)})", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(8.dp))
        Button(onClick = { editing = null; showAdd = true }, modifier = Modifier.fillMaxWidth()) { Text("تعریف مراجع") }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("جستجوی نام مراجع…") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(8.dp))
        val shown = if (query.isBlank()) students else students.filter { it.fullName.contains(query.trim(), ignoreCase = true) }
        if (students.isEmpty()) {
            Text("هنوز مراجعی ثبت نشده است — با دکمهٔ «تعریف مراجع» اولین پرونده را بسازید. همه‌چیز آفلاین روی همین دستگاه ذخیره می‌شود.", style = MaterialTheme.typography.bodyMedium)
        }
        if (students.isNotEmpty() && shown.isEmpty()) {
            Text("نتیجه‌ای برای «" + query.trim() + "» یافت نشد.", style = MaterialTheme.typography.bodyMedium)
        }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(shown, key = { it.id }) { st ->
                StudentCard(
                    st = st,
                    lastEvent = lastEventOf(st.id),
                    onFlow = { flowTarget = st },
                    onHistory = { historyTarget = st },
                    onEdit = { editing = st; showAdd = true },
                    onDelete = { confirmDelete = st }
                )
            }
        }
    }

    if (showAdd) {
        AddStudentDialog(
            initial = editing,
            onDismiss = { showAdd = false },
            libraryProtocols = libraryProtocols.filter { it.origin == "own" && !it.archived },
            onSave = { st ->
                scope.launch {
                    container.db.studentDao().upsert(st)
                    if (editing == null) {
                        container.db.caseEventDao().insert(
                            CaseEventEntity(
                                id = UUID.randomUUID().toString().take(12),
                                studentId = st.id,
                                fromStage = "",
                                toStage = "intake",
                                note = "تعریف مراجع",
                                createdAt = java.time.Instant.now().toString()
                            )
                        )
                    }
                }
                showAdd = false
            }
        )
    }

    flowTarget?.let { target ->
        CaseFlowDialog(
            student = target,
            onDismiss = { flowTarget = null },
            onMove = { to, note ->
                scope.launch {
                    container.db.studentDao().upsert(target.copy(caseStage = to, updatedAt = Jalali.tehranTodayYmd()))
                    container.db.caseEventDao().insert(
                        CaseEventEntity(
                            id = UUID.randomUUID().toString().take(12),
                            studentId = target.id,
                            fromStage = target.caseStage,
                            toStage = to,
                            note = note,
                            createdAt = java.time.Instant.now().toString()
                        )
                    )
                }
                flowTarget = null
            }
        )
    }

    historyTarget?.let { target ->
        CaseHistoryDialog(
            student = target,
            events = caseEvents.filter { it.studentId == target.id },
            onDismiss = { historyTarget = null }
        )
    }

    confirmDelete?.let { target ->
        AlertDialog(
            onDismissRequest = { confirmDelete = null },
            title = { Text("حذف نهایی؟") },
            text = {
                Text(
                    "پروندهٔ " + target.fullName + " و رویدادهای گردش آن حذف می‌شود؛ جلسات بازی و نوبت‌های ثبت‌شده با برچسب «بدون پرونده» می‌مانند. این کار برگشت ندارد."
                )
            },
            confirmButton = {
                Button(onClick = {
                    scope.launch {
                        container.db.caseEventDao().deleteByStudent(target.id)
                        container.db.studentDao().delete(target.id)
                    }
                    confirmDelete = null
                }) { Text("حذف نهایی") }
            },
            dismissButton = { TextButton(onClick = { confirmDelete = null }) { Text("انصراف") } }
        )
    }
}

@Composable
private fun StudentCard(
    st: StudentEntity,
    lastEvent: CaseEventEntity?,
    onFlow: () -> Unit,
    onHistory: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit
) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(st.fullName, style = MaterialTheme.typography.titleMedium)
                AssistChip(onClick = onFlow, label = { Text(CaseFlow.labelOf(st.caseStage)) })
            }
            val age = Jalali.ageFromJalali(
                Jalali.tehranTodayJalali().jy, Jalali.tehranTodayJalali().jm, Jalali.tehranTodayJalali().jd,
                st.birthJy, st.birthJm, st.birthJd
            )
            Text(
                "سن: ${Jalali.faDigits(age.first)} سال و ${Jalali.faDigits(age.second)} ماه · تولد: " +
                    Jalali.faDigits("${st.birthJy}/${Jalali.pad2(st.birthJm)}/${Jalali.pad2(st.birthJd)}"),
                style = MaterialTheme.typography.bodySmall
            )
            Text(Schedule.PROTOCOL_LABELS_FA[st.protocol] ?: st.protocol, style = MaterialTheme.typography.bodySmall)
            st.guardianPhone.takeIf { it.isNotBlank() }?.let {
                Text("سرپرست: ${st.guardianName} — ${Jalali.faDigits(it)}", style = MaterialTheme.typography.bodySmall)
            }
            lastEvent?.let {
                Text(
                    "آخرین گردش: " + CaseFlow.labelOf(it.toStage),
                    style = MaterialTheme.typography.labelSmall
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                TextButton(onClick = onFlow) { Text("گردش پرونده") }
                TextButton(onClick = onHistory) { Text("تاریخچه") }
                TextButton(onClick = onEdit) { Text("ویرایش") }
                TextButton(onClick = onDelete) { Text("حذف") }
            }
        }
    }
}

/** دیالوگ گردش — فقط مقصدهای مجاز CaseFlow + یادداشت */
@Composable
private fun CaseFlowDialog(student: StudentEntity, onDismiss: () -> Unit, onMove: (String, String) -> Unit) {
    var selected by remember { mutableStateOf<String?>(null) }
    var note by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("گردش پرونده — " + student.fullName) },
        text = {
            Column {
                Text("مرحلهٔ فعلی: " + CaseFlow.labelOf(student.caseStage), style = MaterialTheme.typography.bodySmall)
                Text(CaseFlow.hintOf(student.caseStage), style = MaterialTheme.typography.labelSmall)
                Spacer(Modifier.height(8.dp))
                CaseFlow.allowedTargets(student.caseStage).forEach { key ->
                    OutlinedButton(
                        onClick = { selected = key },
                        modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp)
                    ) {
                        Text((if (selected == key) "✓ " else "") + CaseFlow.labelOf(key) + " — " + CaseFlow.hintOf(key), style = MaterialTheme.typography.bodySmall)
                    }
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("یادداشت گردش") }, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(
                onClick = { selected?.let { onMove(it, note.trim()) } },
                enabled = selected != null
            ) { Text("ثبت گردش") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}

/** تاریخچهٔ گردش پرونده از case_events محلی */
@Composable
private fun CaseHistoryDialog(student: StudentEntity, events: List<CaseEventEntity>, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("تاریخچهٔ گردش — " + student.fullName) },
        text = {
            Column {
                if (events.isEmpty()) {
                    Text("هنوز گردشی ثبت نشده است.", style = MaterialTheme.typography.bodySmall)
                }
                LazyColumn {
                    items(events, key = { it.id }) { ev ->
                        Column(Modifier.padding(vertical = 4.dp)) {
                            Text(
                                if (ev.fromStage.isBlank()) CaseFlow.labelOf(ev.toStage)
                                else CaseFlow.labelOf(ev.fromStage) + " ← " + CaseFlow.labelOf(ev.toStage),
                                style = MaterialTheme.typography.bodyMedium
                            )
                            val g = runCatching {
                                val d = java.time.Instant.parse(ev.createdAt).plusMillis(Jalali.TEHRAN_OFFSET_MS)
                                    .atOffset(java.time.ZoneOffset.UTC)
                                Jalali.jalaliFullLabel(d.year, d.monthValue, d.dayOfMonth)
                            }.getOrDefault("")
                            if (g.isNotBlank()) Text(g, style = MaterialTheme.typography.labelSmall)
                            ev.note.takeIf { it.isNotBlank() }?.let {
                                Text("یادداشت: " + it, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("بستن") } }
    )
}

@Composable
private fun AddStudentDialog(
    initial: StudentEntity? = null,
    onDismiss: () -> Unit,
    onSave: (StudentEntity) -> Unit,
    libraryProtocols: List<ProtocolEntity> = emptyList()
) {
    var fullName by remember { mutableStateOf(initial?.fullName ?: "") }
    var jy by remember { mutableStateOf(initial?.birthJy?.toString() ?: "1398") }
    var jm by remember { mutableStateOf(initial?.birthJm?.toString() ?: "1") }
    var jd by remember { mutableStateOf(initial?.birthJd?.toString() ?: "1") }
    var guardianName by remember { mutableStateOf(initial?.guardianName ?: "") }
    var phone by remember { mutableStateOf(initial?.guardianPhone ?: "") }
    var specialNeed by remember { mutableStateOf(initial?.specialNeed ?: "") }
    var pickedProtocols by remember { mutableStateOf(initial?.protocolIdList() ?: emptyList()) }
    var showProtocolPicker by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    val needKeys = Schedule.NEED_PROTOCOL_SUGGESTIONS.keys.toList()
    val suggestion = Schedule.NEED_PROTOCOL_SUGGESTIONS[specialNeed]
    val todayJ = Jalali.tehranTodayJalali()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initial == null) "تعریف مراجع" else "ویرایش مراجع") },
        text = {
            Column {
                OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("نام و نام خانوادگی") })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = jy, onValueChange = { jy = Digits.digitsOnly(it).take(4) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), label = { Text("سال تولد") })
                    OutlinedTextField(value = jm, onValueChange = { jm = Digits.digitsOnly(it).take(2) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), label = { Text("ماه") })
                    OutlinedTextField(value = jd, onValueChange = { jd = Digits.digitsOnly(it).take(2) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), label = { Text("روز") })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = guardianName, onValueChange = { guardianName = it }, label = { Text("سرپرست") })
                    OutlinedTextField(value = phone, onValueChange = { phone = Digits.digitsOnly(it).take(11) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), label = { Text("تلفن") })
                }
                Text("نیاز ویژه (پیشنهاد پروتکل خودکار):", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    needKeys.take(5).forEach { key ->
                        OutlinedButton(onClick = { specialNeed = key }) { Text(key) }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    needKeys.drop(5).forEach { key ->
                        OutlinedButton(onClick = { specialNeed = key }) { Text(key) }
                    }
                }
                suggestion?.let {
                    Text(
                        "پروتکل پیشنهادی: " + (Schedule.PROTOCOL_LABELS_FA[it.protocol] ?: it.protocol) +
                            (it.secondary?.let { s -> " + " + (Schedule.PROTOCOL_LABELS_FA[s] ?: s) } ?: ""),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
                // پروتکل‌های کتابخانه — استفاده در جلسات درمان (بند ۷ دیاگرام)
                OutlinedButton(onClick = { showProtocolPicker = true }, modifier = Modifier.fillMaxWidth()) {
                    Text("پروتکل‌های کتابخانه (" + Jalali.faDigits(pickedProtocols.size) + ")")
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            }
        },
        confirmButton = {
            Button(onClick = {
                val y = jy.toIntOrNull(); val m = jm.toIntOrNull(); val d = jd.toIntOrNull()
                when {
                    fullName.isBlank() -> error = "نام لازم است"
                    y == null || y !in 1370..todayJ.jy -> error = "سال تولد نامعتبر است"
                    m == null || m !in 1..12 -> error = "ماه نامعتبر است"
                    d == null || d !in 1..Jalali.monthLength(y, m) -> error = "روز نامعتبر است"
                    else -> {
                        val now = Jalali.tehranTodayYmd()
                        onSave(
                            StudentEntity(
                                id = initial?.id ?: UUID.randomUUID().toString().take(12),
                                fullName = fullName.trim(),
                                birthJy = y, birthJm = m, birthJd = d,
                                guardianName = guardianName.trim(),
                                guardianPhone = phone,
                                specialNeed = specialNeed,
                                protocol = suggestion?.protocol ?: initial?.protocol ?: "learning",
                                caseStage = initial?.caseStage ?: "intake",
                                notes = initial?.notes ?: "",
                                protocolIds = pickedProtocols.joinToString(","),
                                createdAt = initial?.createdAt ?: now,
                                updatedAt = now
                            )
                        )
                    }
                }
            }) { Text("ثبت") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )

    if (showProtocolPicker) {
        AlertDialog(
            onDismissRequest = { showProtocolPicker = false },
            title = { Text("انتخاب پروتکل از کتابخانه") },
            text = {
                Column {
                    if (libraryProtocols.isEmpty()) {
                        Text("هنوز پروتکلی در کتابخانه نیست — از تب «کتابخانه» بسازید.")
                    }
                    libraryProtocols.forEach { p ->
                        FilterChip(
                            selected = p.id in pickedProtocols,
                            onClick = {
                                pickedProtocols = if (p.id in pickedProtocols) pickedProtocols - p.id else pickedProtocols + p.id
                            },
                            label = { Text(p.title) }
                        )
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showProtocolPicker = false }) { Text("ثبت") } }
        )
    }
}
