package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Digits
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.data.AppointmentEntity
import ir.sdt144.center.therapist.data.Backup
import ir.sdt144.center.therapist.data.CaseEventEntity
import ir.sdt144.center.therapist.data.DailyCheckEntity
import ir.sdt144.center.therapist.data.ExerciseEntity
import ir.sdt144.center.therapist.data.GameSessionEntity
import ir.sdt144.center.therapist.data.OwnerEntity
import ir.sdt144.center.therapist.data.ProtocolEntity
import ir.sdt144.center.therapist.data.ProtocolStepEntity
import ir.sdt144.center.therapist.data.StudentEntity
import ir.sdt144.center.therapist.core.PinLock
import ir.sdt144.center.therapist.core.OwnerForm
import kotlinx.coroutines.launch

/**
 * حکم کارفرما ۱۴۰۵/۹/۲۴ — اپ مستقل شخصی: گیت اول اجرا.
 * تا وقتی فرم ثبت‌نام تکمیل نشده، هیچ صفحهٔ دیگری باز نمی‌شود؛
 * بعد از ثبت‌نام، تقویم و مدیریت مراجع به‌صورت کامل محلی در دسترس است.
 */
sealed interface OwnerGate {
    data object Loading : OwnerGate
    data object NeedRegister : OwnerGate
    data class Ready(val owner: OwnerEntity) : OwnerGate
}

@Composable
fun OwnerGateRoot(container: AppContainer, content: @Composable () -> Unit) {
    var gate by remember { mutableStateOf<OwnerGate>(OwnerGate.Loading) }
    LaunchedEffect(Unit) {
        container.db.ownerDao().observe().collect { owner ->
            gate = if (owner == null) OwnerGate.NeedRegister else OwnerGate.Ready(owner)
        }
    }
    var unlocked by remember { mutableStateOf(false) }
    when (val g = gate) {
        OwnerGate.Loading -> Column(
            Modifier.fillMaxSize().padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) { Text("در حال بارگذاری…", style = MaterialTheme.typography.bodyMedium) }

        OwnerGate.NeedRegister -> RegistrationScreen(container)
        is OwnerGate.Ready ->
            if (g.owner.pinHash.isNotBlank() && !unlocked) {
                LockScreen(owner = g.owner, onUnlocked = { unlocked = true })
            } else {
                content()
            }
    }
}

/** صفحهٔ قفل اپ — وقتی صاحب اپ رمز گذاشته است (مرحلهٔ ۳ رودمپ) */
@Composable
fun LockScreen(owner: ir.sdt144.center.therapist.data.OwnerEntity, onUnlocked: () -> Unit) {
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf(false) }
    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("قفل اپ", style = MaterialTheme.typography.headlineSmall)
        Text("سلام " + owner.fullName + " — رمز ورود را وارد کنید.", style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = pin,
            onValueChange = {
                pin = Digits.digitsOnly(it).take(PinLock.MAX_LEN)
                error = false
            },
            label = { Text("رمز ورود ۴–۶ رقمی") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            isError = error,
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        if (error) {
            Text("رمز اشتباه است — دوباره بکوشید.", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }
        Spacer(Modifier.height(8.dp))
        Button(
            onClick = { if (PinLock.verify(pin, owner.pinSalt, owner.pinHash)) onUnlocked() else error = true },
            enabled = pin.length >= PinLock.MIN_LEN,
            modifier = Modifier.fillMaxWidth()
        ) { Text("ورود") }
        Text(
            "رمز روی همین دستگاه با salt ذخیره می‌شود؛ بازیابی ندارد — حذف دادهٔ اپ در تنظیمات اندروید قفل را برمی‌دارد (و همهٔ داده‌ها را پاک می‌کند).",
            style = MaterialTheme.typography.labelSmall
        )
    }
}

/** فرم ثبت‌نام یک‌بارهٔ صاحب اپ — تنها ورودیِ دیتابیس شخصی */
@Composable
fun RegistrationScreen(container: AppContainer) {
    val scope = rememberCoroutineScope()
    var fullName by remember { mutableStateOf("") }
    var specialty by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var clinicName by remember { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var sessionMin by remember { mutableStateOf(OwnerForm.DEFAULT_SESSION_MIN) }
    var error by remember { mutableStateOf<String?>(null) }
    var backupJson by remember { mutableStateOf<String?>(null) }
    var backupSummary by remember { mutableStateOf("") }
    var restoreOpen by remember { mutableStateOf(false) }

    Column(
        Modifier.fillMaxSize().padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Spacer(Modifier.height(12.dp))
        Text("ثبت‌نام صاحب اپ", style = MaterialTheme.typography.headlineSmall)
        Text(
            "دفتر درمانگر یک اپ مستقل شخصی است؛ با یک فرم ثبت‌نام، تقویم و مدیریت مراجعِ خودتان فعال می‌شود. داده‌ها فقط روی همین دستگاه می‌مانند.",
            style = MaterialTheme.typography.bodySmall
        )
        OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("نام و نام خانوادگی *") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = specialty, onValueChange = { specialty = it }, label = { Text("تخصص / عنوان درمانی") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(
            value = phone,
            onValueChange = { phone = Digits.faToEn(it).filter { c -> c.isDigit() || c == '+' }.take(13) },
            label = { Text("تلفن همراه") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = pin,
            onValueChange = { pin = Digits.digitsOnly(it).take(PinLock.MAX_LEN) },
            label = { Text("رمز ورود ۴–۶ رقمی (اختیاری — قفل اپ)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(value = clinicName, onValueChange = { clinicName = it }, label = { Text("نام مطب / مرکز") }, modifier = Modifier.fillMaxWidth())
        Text("مدت جلسهٔ پیش‌فرض:", style = MaterialTheme.typography.labelMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OwnerForm.SESSION_MIN_OPTIONS.forEach { opt ->
                OutlinedButton(onClick = { sessionMin = opt }) {
                    Text(if (opt == sessionMin) "✓ " + Jalali.faDigits(opt) else Jalali.faDigits(opt))
                }
            }
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
        Spacer(Modifier.height(4.dp))
        Button(
            onClick = {
                val r = OwnerForm.validate(fullName, phone, sessionMin)
                val pinNorm = PinLock.normalize(pin)
                if (!r.ok) {
                    error = r.error
                } else if (pin.isNotBlank() && !PinLock.isValid(pinNorm)) {
                    error = "رمز ورود باید ۴ تا ۶ رقم باشد"
                } else {
                    error = null
                    val pinSalt = if (pinNorm.isBlank()) "" else PinLock.newSalt()
                    scope.launch {
                        container.db.ownerDao().upsert(
                            OwnerEntity(
                                id = "owner",
                                fullName = r.fullName,
                                specialty = specialty.trim(),
                                phone = r.phone,
                                clinicName = clinicName.trim(),
                                defaultSessionMin = r.sessionMin,
                                pinHash = if (pinNorm.isBlank()) "" else PinLock.hash(pinNorm, pinSalt),
                                pinSalt = pinSalt,
                                createdAt = Jalali.tehranTodayYmd()
                            )
                        )
                    }
                }
            },
            modifier = Modifier.fillMaxWidth()
        ) { Text("ثبت‌نام و ورود") }

        // ── پشتیبان‌گیری محلی — همهٔ داده‌ها در یک فایل JSON (بستن ریسک دادهٔ رودمپ) ──
        Text("پشتیبان‌گیری", style = MaterialTheme.typography.titleMedium)
        Text(
            "همهٔ داده‌ها در یک فایل JSON. فایل دادهٔ مراجع دارد؛ فقط خودتان نگه دارید.",
            style = MaterialTheme.typography.bodySmall
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = {
                scope.launch {
                    val bundle = Backup.build(
                        owner = container.db.ownerDao().get(),
                        students = container.db.studentDao().getAll(),
                        appointments = container.db.appointmentDao().getAll(),
                        exercises = container.db.exerciseDao().getAll(),
                        protocols = container.db.protocolDao().getAll(),
                        steps = container.db.protocolDao().getAllSteps(),
                        caseEvents = container.db.caseEventDao().getAll(),
                        gameSessions = container.db.gameSessionDao().getAll(),
                        dailyChecks = container.db.dailyCheckDao().getAll(),
                        exportedAt = Jalali.tehranTodayYmd()
                    )
                    backupSummary = Backup.describe(bundle)
                    backupJson = Backup.serialize(bundle)
                }
            }) { Text("خروجی پشتیبان") }
            OutlinedButton(onClick = { restoreOpen = true }) { Text("بازگردانی") }
        }
    }

    backupJson?.let { json ->
        BackupExportDialog(json = json, summaryFa = backupSummary, onDismiss = { backupJson = null })
    }
    if (restoreOpen) {
        BackupImportDialog(
            onDismiss = { restoreOpen = false },
            onRestore = { b ->
                restoreOpen = false
                scope.launch {
                    b.owner?.let { o ->
                        container.db.ownerDao().upsert(
                            OwnerEntity(o.id, o.fullName, o.specialty, o.phone, o.clinicName, o.defaultSessionMin, o.pinHash, o.pinSalt, o.createdAt)
                        )
                    }
                    b.students.forEach { s ->
                        container.db.studentDao().upsert(
                            StudentEntity(s.id, s.fullName, s.birthJy, s.birthJm, s.birthJd, s.guardianName, s.guardianPhone,
                                s.specialNeed, s.protocol, s.caseStage, s.notes, s.protocolIds, s.createdAt, s.updatedAt)
                        )
                    }
                    b.appointments.forEach { a ->
                        container.db.appointmentDao().upsert(
                            AppointmentEntity(a.id, a.studentId, a.staffId, a.sessionType, a.startAt, a.endAt,
                                a.durationMin, a.status, a.attendance, a.note, a.createdAt, a.updatedAt)
                        )
                    }
                    b.exercises.forEach { e ->
                        container.db.exerciseDao().upsert(
                            ExerciseEntity(e.id, e.title, e.description, e.format, e.published, e.externalUrl,
                                e.audience, e.durationMinutes, e.method, e.materials, e.easier, e.harder,
                                e.executionNote, e.tags, e.focus, e.createdBy, e.createdAt, e.updatedAt,
                                e.origin, e.sourceOrigin, e.sourceId, e.archived)
                        )
                    }
                    b.protocols.forEach { p ->
                        container.db.protocolDao().upsert(
                            ProtocolEntity(p.id, p.title, p.goal, p.published, p.origin, p.sourceOrigin, p.sourceId,
                                p.archived, p.version, p.publishedAt, p.tags, p.focus, p.createdBy, p.createdAt, p.updatedAt)
                        )
                    }
                    container.db.protocolDao().insertSteps(
                        b.protocolSteps.map { st -> ProtocolStepEntity(st.id, st.protocolId, st.cardId, st.orderIndex, st.sessionNumber, st.dosage, st.note) }
                    )
                    b.caseEvents.forEach { c ->
                        container.db.caseEventDao().insert(CaseEventEntity(c.id, c.studentId, c.fromStage, c.toStage, c.note, c.createdAt))
                    }
                    b.gameSessions.forEach { g ->
                        container.db.gameSessionDao().insert(
                            GameSessionEntity(g.id, g.studentId, g.gameKey, g.durationMs, g.errorCount, g.score, g.statusKind, g.headlineFa, g.startedAt, g.endedAt)
                        )
                    }
                    container.db.dailyCheckDao().insertAll(
                        b.dailyChecks.map { d -> DailyCheckEntity(d.id, d.studentId, d.dayYmd, d.domain, d.score, d.statusKind, d.epochMs, d.createdAt) }
                    )
                }
            }
        )
    }
}
