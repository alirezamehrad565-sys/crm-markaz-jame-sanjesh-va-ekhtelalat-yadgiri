package ir.sdt144.center.therapist.ui

import android.content.Intent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.core.ContentExchange
import ir.sdt144.center.therapist.data.Backup

/**
 * دیالوگ‌های تبادل آفلاین — بستهٔ اشتراک محتوا و پشتیبان‌گیری (موج کتابخانه).
 * کانال = متن JSON با کپی/اشتراک‌گذاری؛ کاملاً بدون سرور، هم‌قرانداد طرح کتابخانه‌محور.
 */

/** خروجی بستهٔ اشتراک — پیش‌نمایش + کپی + فرستادن با هر اپ اندرویدی */
@Composable
fun ShareBundleDialog(
    json: String,
    summaryFa: String,
    privacyIssues: List<String>,
    onSent: () -> Unit,
    onDismiss: () -> Unit
) {
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("بستهٔ اشتراک") },
        text = {
            Column {
                Text(summaryFa, style = MaterialTheme.typography.bodySmall)
                Spacer(Modifier.height(6.dp))
                if (privacyIssues.isNotEmpty()) {
                    Text("حریم داده — ارسال متوقف شد:", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                    privacyIssues.forEach { Text("• $it", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                } else {
                    OutlinedTextField(
                        value = json, onValueChange = {}, readOnly = true, label = { Text("متن بسته (JSON)") },
                        modifier = Modifier.fillMaxWidth().height(180.dp)
                    )
                }
            }
        },
        confirmButton = {
            Row {
                if (privacyIssues.isEmpty()) {
                    TextButton(onClick = {
                        clipboard.setText(AnnotatedString(json))
                    }) { Text("کپی") }
                    TextButton(onClick = {
                        val send = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, json)
                        }
                        context.startActivity(Intent.createChooser(send, "بستهٔ اشتراک"))
                    }) { Text("فرستادن") }
                    TextButton(onClick = onSent) { Text("فرستادم — بازخوردها ثبت شد") }
                }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("بستن") } }
    )
}

/** دریافت بستهٔ اشتراک — چسباندن متن JSON، پیش‌نمایش، افزودن به کتابخانه */
@Composable
fun ImportBundleDialog(
    onApply: (ContentExchange.ParseResult) -> Unit,
    onDismiss: () -> Unit
) {
    var raw by remember { mutableStateOf("") }
    val parsed = remember(raw) {
        if (raw.isBlank()) null else ContentExchange.parse(raw)
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("دریافت بستهٔ اشتراک") },
        text = {
            Column {
                OutlinedTextField(
                    value = raw, onValueChange = { raw = it },
                    label = { Text("متن بسته را همین‌جا بچسبانید") },
                    modifier = Modifier.fillMaxWidth().height(160.dp)
                )
                Spacer(Modifier.height(6.dp))
                parsed?.let { p ->
                    if (p.warnings.isEmpty() && (p.cards.isNotEmpty() || p.protocols.isNotEmpty())) {
                        Text(
                            "محتوا: " + p.cards.size.toString() + " کارت · " + p.protocols.size.toString() + " پروتکل" +
                                (if (p.feedbackCount > 0) " · " + p.feedbackCount + " بازخورد" else ""),
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                    p.warnings.forEach {
                        Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { parsed?.let(onApply) },
                enabled = parsed != null && parsed.warnings.isEmpty() &&
                    (parsed.cards.isNotEmpty() || parsed.protocols.isNotEmpty())
            ) { Text("افزودن به کتابخانه") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}

/** خروجی پشتیبان کامل — دادهٔ خود درمانگر؛ فایل محلی می‌ماند */
@Composable
fun BackupExportDialog(json: String, summaryFa: String, onDismiss: () -> Unit) {
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("پشتیبان‌گیری") },
        text = {
            Column {
                Text(summaryFa, style = MaterialTheme.typography.bodySmall)
                Text("پشتیبان دادهٔ مراجع دارد — فقط خودتان نگه دارید.", style = MaterialTheme.typography.bodySmall)
                Spacer(Modifier.height(6.dp))
                OutlinedTextField(
                    value = json, onValueChange = {}, readOnly = true, label = { Text("متن پشتیبان (JSON)") },
                    modifier = Modifier.fillMaxWidth().height(180.dp)
                )
            }
        },
        confirmButton = {
            Row {
                TextButton(onClick = { clipboard.setText(AnnotatedString(json)) }) { Text("کپی") }
                TextButton(onClick = {
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, json)
                    }
                    context.startActivity(Intent.createChooser(send, "پشتیبان"))
                }) { Text("ذخیره در جای دیگر") }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("بستن") } }
    )
}

/** بازگردانی پشتیبان — پیش‌نمایش محتوا، سپس upsert همه (REPLACE بر id) */
@Composable
fun BackupImportDialog(
    onRestore: (Backup.BackupBundle) -> Unit,
    onDismiss: () -> Unit
) {
    var raw by remember { mutableStateOf("") }
    val parsed = remember(raw) { if (raw.isBlank()) null else Backup.parse(raw) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("بازگردانی پشتیبان") },
        text = {
            Column {
                OutlinedTextField(
                    value = raw, onValueChange = { raw = it },
                    label = { Text("متن پشتیبان را بچسبانید") },
                    modifier = Modifier.fillMaxWidth().height(160.dp)
                )
                Spacer(Modifier.height(6.dp))
                parsed?.let { p ->
                    p.bundle?.let { Text(Backup.describe(it), style = MaterialTheme.typography.bodySmall) }
                    p.warnings.forEach {
                        Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                    }
                    if (p.bundle != null) {
                        Text("رکوردهای هم‌id جایگزین می‌شوند.", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { parsed?.bundle?.let(onRestore) },
                enabled = parsed?.bundle != null
            ) { Text("بازگردانی") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}
