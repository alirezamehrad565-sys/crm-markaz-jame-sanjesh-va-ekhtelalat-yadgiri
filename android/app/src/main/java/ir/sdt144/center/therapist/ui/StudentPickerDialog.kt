package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.clickable
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.core.Dashboard
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.data.StudentEntity

/**
 * انتخابگر جست‌وجویی مراجع — رفع بگ take(4) یافتهٔ نقد موج ۵ (CalendarScreen.kt:194):
 * مراجع پنجم به بعد هرگز قابل انتخاب نبودند. یک منبع واحد برای تقویم و داشبورد.
 */
@Composable
fun StudentPickerDialog(
    students: List<StudentEntity>,
    selectedId: String,
    onSelect: (StudentEntity) -> Unit,
    onDismiss: () -> Unit
) {
    var q by remember { mutableStateOf("") }
    val shown = Dashboard.filterStudents(students.map { it.id to it.fullName }, q)
        .mapNotNull { (id, _) -> students.firstOrNull { it.id == id } }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("انتخاب مراجع") },
        text = {
            Column {
                if (students.isEmpty()) {
                    Text("هنوز مراجعی تعریف نشده — از تب «مراجعین» یا دکمهٔ «مراجع تازه» روی داشبورد اضافه کنید.")
                } else {
                    OutlinedTextField(value = q, onValueChange = { q = it }, label = { Text("جست‌وجوی نام…") }, modifier = Modifier.fillMaxWidth())
                    LazyColumn(Modifier.fillMaxWidth().height(280.dp).padding(top = 6.dp)) {
                        items(shown, key = { it.id }) { st ->
                            Text(
                                (if (st.id == selectedId) "● " else "") + Exercises.truncateLabel(st.fullName, 28),
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onSelect(st); onDismiss() }
                                    .padding(vertical = 10.dp)
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(onClick = onDismiss) { Text("بستن") } }
    )
}
