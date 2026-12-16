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
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.data.ExerciseEntity
import ir.sdt144.center.therapist.core.Jalali

/**
 * بانک تمرین — فیلتر چهارگانهٔ طرح ادغام‌شده (متن/فرمت/مخاطب/فوکوس) با شمارنده‌های حفر‌دار.
 */
@Composable
fun ExercisesScreen(container: AppContainer) {
    val all by container.db.exerciseDao().observeAll().collectAsState(initial = emptyList())
    var q by remember { mutableStateOf("") }
    var format by remember { mutableStateOf<Exercises.Format?>(null) }
    var audience by remember { mutableStateOf<String?>(null) }
    var focus by remember { mutableStateOf<String?>(null) }
    var selected by remember { mutableStateOf<Exercises.ExerciseRecord?>(null) }

    val domainRecords = all.map { it.toDomain() }
    val focusOptions = domainRecords.flatMap { it.focus }.distinct().sorted()
    val result = Exercises.applyFilters(
        domainRecords,
        Exercises.ListFilters(
            q = q,
            format = format,
            audience = listOfNotNull(audience),
            focus = listOfNotNull(focus),
            publishedOnly = false,
            sort = Exercises.Sort.NEWEST
        )
    )

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Text("بانک تمرین (${Jalali.faDigits(result.total)} فعالیت)", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(6.dp))
        OutlinedTextField(value = q, onValueChange = { q = it }, label = { Text("جستجو") }, modifier = Modifier.fillMaxWidth())

        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 6.dp)) {
            FilterChip(selected = format == null, onClick = { format = null }, label = { Text("همه") })
            Exercises.Format.entries.forEach { f ->
                FilterChip(selected = format == f, onClick = { format = if (format == f) null else f }, label = { Text(f.fa) })
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            FilterChip(selected = audience == null, onClick = { audience = null }, label = { Text("مخاطب") })
            Exercises.Audience.entries.forEach { a ->
                FilterChip(selected = audience == a.key, onClick = { audience = if (audience == a.key) null else a.key }, label = { Text(a.fa) })
            }
        }
        if (focusOptions.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(selected = focus == null, onClick = { focus = null }, label = { Text("فوکوس") })
                focusOptions.take(4).forEach { key ->
                    FilterChip(selected = focus == key, onClick = { focus = if (focus == key) null else key }, label = { Text(key) })
                }
            }
        }

        Spacer(Modifier.height(8.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(result.items, key = { it.id }) { ex ->
                Card(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                    Column(Modifier.padding(10.dp)) {
                        Text(Exercises.truncateLabel(ex.title, 40), style = MaterialTheme.typography.titleSmall)
                        Text(
                            "${ex.format.fa} · " + (ex.durationMinutes?.let { Jalali.faDigits(it) + " دقیقه" } ?: "بدون مدت") +
                                " · مخاطب: " + ex.audience.mapNotNull { Exercises.Audience.of(it)?.fa }.joinToString("، "),
                            style = MaterialTheme.typography.bodySmall
                        )
                        TextButton(onClick = { selected = ex }) { Text("جزئیات") }
                    }
                }
            }
        }
    }

    selected?.let { ex ->
        AlertDialog(
            onDismissRequest = { selected = null },
            title = { Text(ex.title) },
            text = {
                Column {
                    ex.description?.let { Text(it) }
                    ex.method?.let { Text("روش: $it") }
                    ex.materials?.let { Text("مصنوعات: $it") }
                    ex.easier?.let { Text("ساده‌تر: $it") }
                    ex.harder?.let { Text("دشوارتر: $it") }
                    ex.executionNote?.let { Text("نکتهٔ اجرا: $it") }
                    ex.externalUrl?.let { Text("پیوند: $it") }
                    if (ex.focus.isNotEmpty()) Text("فوکوس: ${ex.focus.joinToString("، ")}")
                }
            },
            confirmButton = { TextButton(onClick = { selected = null }) { Text("بستن") } }
        )
    }
}

/** نگاشت موجودیت Room به مدل دامنهٔ بانک تمرین (پورت مرکز) */
private fun ExerciseEntity.toDomain(): Exercises.ExerciseRecord = Exercises.ExerciseRecord(
    id = id,
    title = title,
    description = description,
    format = Exercises.Format.of(format) ?: Exercises.Format.WORKSHEET,
    published = published,
    externalUrl = externalUrl,
    audience = audienceList(),
    durationMinutes = durationMinutes,
    method = method,
    materials = materials,
    easier = easier,
    harder = harder,
    executionNote = executionNote,
    tags = tagList().map { Exercises.TagRef(it, it) },
    focus = focusList(),
    files = emptyList(),
    createdBy = createdBy,
    coCreatedBy = null,
    createdAt = createdAt,
    updatedAt = updatedAt
)
