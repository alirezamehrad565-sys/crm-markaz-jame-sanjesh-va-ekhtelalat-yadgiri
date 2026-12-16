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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import ir.sdt144.center.therapist.core.Digits
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Library
import ir.sdt144.center.therapist.core.Protocol
import ir.sdt144.center.therapist.data.ExerciseEntity
import ir.sdt144.center.therapist.data.ProtocolEntity
import ir.sdt144.center.therapist.data.ProtocolStepEntity
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

/**
 * ویرایشگرهای استودیو — کارت‌ساز و پروتکل‌ساز با برنامهٔ جلسه‌به‌جلسه (موج کتابخانه).
 * منطق ترتیب/اعتبارسنجی/گروه‌بندی در هستهٔ خالص Protocol است؛ این‌جا فقط نمایش و ذخیره.
 */

private fun nowIso(): String = Instant.now().toString()

/** کارت‌ساز — ساخت و ویرایش کارت؛ ستون‌های کتابخانه از رکورد قبلی حفظ می‌شوند */
@Composable
fun CardEditorDialog(
    initial: ExerciseEntity?,
    onSave: (ExerciseEntity) -> Unit,
    onDismiss: () -> Unit
) {
    var title by remember { mutableStateOf(initial?.title ?: "") }
    var description by remember { mutableStateOf(initial?.description ?: "") }
    var format by remember { mutableStateOf(initial?.let { Exercises.Format.of(it.format) } ?: Exercises.Format.WORKSHEET) }
    var audience by remember { mutableStateOf(initial?.audienceList()?.toSet() ?: emptySet()) }
    var duration by remember { mutableStateOf(initial?.durationMinutes?.toString() ?: "") }
    var method by remember { mutableStateOf(initial?.method ?: "") }
    var executionNote by remember { mutableStateOf(initial?.executionNote ?: "") }
    var tags by remember { mutableStateOf(initial?.tagList()?.joinToString("، ") ?: "") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initial == null) "کارت تازه" else "ویرایش کارت") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("عنوان *") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text("توضیح") }, modifier = Modifier.fillMaxWidth())
                Text("قالب:", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Exercises.Format.entries.forEach { f ->
                        FilterChip(selected = format == f, onClick = { format = f }, label = { Text(f.fa) })
                    }
                }
                Text("مخاطب:", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Exercises.Audience.entries.forEach { a ->
                        FilterChip(
                            selected = a.key in audience,
                            onClick = { audience = if (a.key in audience) audience - a.key else audience + a.key },
                            label = { Text(a.fa) }
                        )
                    }
                }
                OutlinedTextField(
                    value = duration, onValueChange = { duration = Digits.digitsOnly(it).take(3) },
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Number),
                    label = { Text("مدت (دقیقه)") }, modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(value = method, onValueChange = { method = it }, label = { Text("روش اجرا") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = executionNote, onValueChange = { executionNote = it }, label = { Text("نکتهٔ اجرا") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = tags, onValueChange = { tags = it }, label = { Text("برچسب‌ها (با ،)") }, modifier = Modifier.fillMaxWidth())
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            }
        },
        confirmButton = {
            Button(onClick = {
                if (title.trim().length < 3) {
                    error = "عنوان دست‌کم ۳ نویسه باشد."
                } else {
                    val now = nowIso()
                    onSave(
                        ExerciseEntity(
                            id = initial?.id ?: UUID.randomUUID().toString().take(12),
                            title = title.trim(), description = description.trim().ifBlank { null },
                            format = format.name.lowercase(), published = initial?.published ?: false,
                            externalUrl = initial?.externalUrl,
                            audience = audience.joinToString(","), durationMinutes = duration.toIntOrNull(),
                            method = method.trim().ifBlank { null },
                            materials = initial?.materials, easier = initial?.easier, harder = initial?.harder,
                            executionNote = executionNote.trim().ifBlank { null },
                            tags = tags.split("،", ",").map { it.trim() }.filter { it.isNotEmpty() }.joinToString(","),
                            focus = initial?.focus ?: "",
                            createdBy = initial?.createdBy ?: "", createdAt = initial?.createdAt ?: now, updatedAt = now,
                            origin = initial?.origin ?: "own",
                            sourceOrigin = initial?.sourceOrigin ?: "",
                            sourceId = initial?.sourceId ?: "",
                            archived = initial?.archived ?: false
                        )
                    )
                }
            }) { Text("ذخیره") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}

/** پروتکل‌ساز — صفحهٔ تمام‌عرض داخل کتابخانه؛ گام‌ها ارجاع مرتب به کارت‌ها */
@Composable
fun ProtocolEditorScreen(
    container: AppContainer,
    protocolId: String?,
    onClose: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val cards by container.db.exerciseDao().observeAll().collectAsState(initial = emptyList())
    var title by remember { mutableStateOf("") }
    var goal by remember { mutableStateOf("") }
    var steps by remember { mutableStateOf<List<Protocol.StepRef>>(emptyList()) }
    var initialPublished by remember { mutableStateOf(false) }
    var initialVersion by remember { mutableStateOf(1) }
    var initialCreatedAt by remember { mutableStateOf("") }
    var loaded by remember { mutableStateOf(protocolId == null) }
    var addCardOpen by remember { mutableStateOf(false) }
    var editStep by remember { mutableStateOf<Protocol.StepRef?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(protocolId) {
        if (protocolId != null) {
            val p = container.db.protocolDao().getById(protocolId)
            if (p != null) {
                title = p.title; goal = p.goal ?: ""
                steps = container.db.protocolDao().getSteps(protocolId).map {
                    Protocol.StepRef(it.cardId, it.orderIndex, it.sessionNumber, it.dosage, it.note)
                }
                initialPublished = p.published
                initialVersion = p.version
                initialCreatedAt = p.createdAt
            }
        }
        loaded = true
    }

    val titleOf: (String) -> String = { cid -> cards.firstOrNull { it.id == cid }?.title ?: "؟" }
    val maxSession = (steps.mapNotNull { it.sessionNumber }.maxOrNull() ?: 1).coerceAtLeast(1)
    val plan = Protocol.sessionPlan(steps, maxSession, titleOf)

    if (!loaded) return

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            Text(if (protocolId == null) "پروتکل تازه" else "ویرایش پروتکل", style = MaterialTheme.typography.titleLarge)
            OutlinedButton(onClick = onClose) { Text("بازگشت") }
        }
        Spacer(Modifier.height(6.dp))
        OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("عنوان پروتکل") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = goal, onValueChange = { goal = it }, label = { Text("هدف درمانی") }, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth().padding(top = 6.dp)) {
            Text("گام‌ها (" + Jalali.faDigits(steps.size) + ")", style = MaterialTheme.typography.titleSmall)
            Button(onClick = { addCardOpen = true }) { Text("افزودن کارت") }
        }
        LazyColumn(Modifier.weight(1f, fill = false).padding(top = 4.dp)) {
            items(steps, key = { it.orderIndex }) { s ->
                Card(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.padding(8.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(Jalali.faDigits(s.orderIndex + 1) + ". " + titleOf(s.cardId), style = MaterialTheme.typography.bodyMedium)
                            val meta = listOfNotNull(
                                s.sessionNumber?.let { "جلسهٔ " + Jalali.faDigits(it) },
                                s.dosage
                            )
                            if (meta.isNotEmpty()) Text(meta.joinToString(" · "), style = MaterialTheme.typography.bodySmall)
                        }
                        Row {
                            TextButton(onClick = { steps = Protocol.reorder(steps, s.orderIndex, s.orderIndex - 1) }, enabled = s.orderIndex > 0) { Text("▲") }
                            TextButton(onClick = { steps = Protocol.reorder(steps, s.orderIndex, s.orderIndex + 1) }, enabled = s.orderIndex < steps.size - 1) { Text("▼") }
                            TextButton(onClick = { editStep = s }) { Text("تنظیم") }
                        }
                    }
                }
            }
        }
        if (plan.isNotEmpty()) {
            Text("برنامهٔ جلسه‌به‌جلسه:", style = MaterialTheme.typography.titleSmall)
            plan.forEach { (session, lines) ->
                Text(
                    "جلسهٔ " + Jalali.faDigits(session) + ": " + lines.joinToString(" + "),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
        Row(modifier = Modifier.fillMaxWidth()) {
            Button(
                onClick = {
                    val issues = (if (title.trim().length < 3) listOf("عنوان دست‌کم ۳ نویسه باشد.") else emptyList()) +
                        Protocol.validate(steps) { cid -> cards.any { it.id == cid } }
                    if (issues.isNotEmpty()) {
                        error = issues.first()
                    } else {
                        val now = nowIso()
                        val pid = protocolId ?: "p" + UUID.randomUUID().toString().take(8)
                        scope.launch {
                            container.db.protocolDao().upsert(
                                ProtocolEntity(
                                    id = pid, title = title.trim(), goal = goal.trim().ifBlank { null },
                                    published = initialPublished,
                                    origin = "own", sourceOrigin = "", sourceId = "", archived = false,
                                    version = if (initialPublished) initialVersion + 1 else initialVersion,
                                    publishedAt = null, tags = "", focus = "",
                                    createdBy = "", createdAt = initialCreatedAt.ifBlank { now }, updatedAt = now
                                )
                            )
                            container.db.protocolDao().deleteSteps(pid)
                            container.db.protocolDao().insertSteps(
                                steps.map {
                                    ProtocolStepEntity(
                                        id = pid + ":" + it.orderIndex, protocolId = pid, cardId = it.cardId,
                                        orderIndex = it.orderIndex, sessionNumber = it.sessionNumber,
                                        dosage = it.dosage, note = it.note
                                    )
                                }
                            )
                            onClose()
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) { Text("ذخیرهٔ پروتکل") }
        }
    }

    if (addCardOpen) {
        var q by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { addCardOpen = false },
            title = { Text("افزودن کارت از کتابخانه") },
            text = {
                Column {
                    OutlinedTextField(value = q, onValueChange = { q = it }, label = { Text("جست‌وجو") }, modifier = Modifier.fillMaxWidth())
                    LazyColumn(Modifier.height(280.dp)) {
                        val own = cards.filter { it.origin == "own" && !it.archived }
                            .filter { q.isBlank() || it.title.contains(q.trim()) }
                        items(own, key = { it.id }) { c ->
                            TextButton(onClick = {
                                steps = steps + Protocol.StepRef(c.id, steps.size, null, null, null)
                                addCardOpen = false
                            }) { Text(c.title) }
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { addCardOpen = false }) { Text("بستن") } }
        )
    }

    editStep?.let { s ->
        var session by remember(s) { mutableStateOf(s.sessionNumber?.toString() ?: "") }
        var dosage by remember(s) { mutableStateOf(s.dosage ?: "") }
        var note by remember(s) { mutableStateOf(s.note ?: "") }
        AlertDialog(
            onDismissRequest = { editStep = null },
            title = { Text("تنظیم گام: " + titleOf(s.cardId)) },
            text = {
                Column {
                    OutlinedTextField(
                        value = session, onValueChange = { session = Digits.digitsOnly(it).take(3) },
                        label = { Text("جلسهٔ مشخص (خالی = همهٔ جلسات)") }, modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(value = dosage, onValueChange = { dosage = it }, label = { Text("دُز (مثل ۲×۱۰ دقیقه)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("یادداشت") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(onClick = {
                    steps = steps.map {
                        if (it.orderIndex == s.orderIndex) it.copy(
                            sessionNumber = session.toIntOrNull(),
                            dosage = dosage.trim().ifBlank { null },
                            note = note.trim().ifBlank { null }
                        ) else it
                    }
                    editStep = null
                }) { Text("ثبت") }
            },
            dismissButton = {
                Row {
                    TextButton(onClick = {
                        steps = steps.filter { it.orderIndex != s.orderIndex }
                        editStep = null
                    }) { Text("حذف گام") }
                    TextButton(onClick = { editStep = null }) { Text("انصراف") }
                }
            }
        )
    }
}
