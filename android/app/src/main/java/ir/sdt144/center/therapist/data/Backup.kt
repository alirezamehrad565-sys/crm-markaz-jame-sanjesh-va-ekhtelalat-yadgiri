package ir.sdt144.center.therapist.data

import ir.sdt144.center.therapist.core.Jalali
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * پشتیبان‌گیری کامل محلی — نسخهٔ ۱ (بستن ریسک دادهٔ باقی‌مانده رودمپ).
 * همهٔ جداول → یک فایل/متن JSON؛ بازگردانی = upsert همه (REPLACE بر id).
 * فایل پشتیبان دادهٔ کودک/بالینی دارد و هرگز از دستگاه خارج نمی‌شود — فقط برای خودِ درمانگر.
 */
object Backup {

    const val FORMAT_VERSION = 1

    @Serializable
    data class OwnerDto(
        val id: String, val fullName: String, val specialty: String, val phone: String,
        val clinicName: String, val defaultSessionMin: Int, val pinHash: String, val pinSalt: String,
        val createdAt: String
    )

    @Serializable
    data class StudentDto(
        val id: String, val fullName: String, val birthJy: Int, val birthJm: Int, val birthJd: Int,
        val guardianName: String, val guardianPhone: String, val specialNeed: String, val protocol: String,
        val caseStage: String, val notes: String, val protocolIds: String, val createdAt: String, val updatedAt: String
    )

    @Serializable
    data class AppointmentDto(
        val id: String, val studentId: String, val staffId: String, val sessionType: String,
        val startAt: String, val endAt: String, val durationMin: Int, val status: String,
        val attendance: String, val note: String, val createdAt: String, val updatedAt: String
    )

    @Serializable
    data class ExerciseDto(
        val id: String, val title: String, val description: String?, val format: String,
        val published: Boolean, val externalUrl: String?, val audience: String, val durationMinutes: Int?,
        val method: String?, val materials: String?, val easier: String?, val harder: String?,
        val executionNote: String?, val tags: String, val focus: String, val createdBy: String,
        val origin: String, val sourceOrigin: String, val sourceId: String, val archived: Boolean,
        val createdAt: String, val updatedAt: String
    )

    @Serializable
    data class ProtocolDto(
        val id: String, val title: String, val goal: String?, val published: Boolean,
        val origin: String, val sourceOrigin: String, val sourceId: String, val archived: Boolean,
        val version: Int, val publishedAt: String?, val tags: String, val focus: String,
        val createdBy: String, val createdAt: String, val updatedAt: String
    )

    @Serializable
    data class ProtocolStepDto(
        val id: String, val protocolId: String, val cardId: String, val orderIndex: Int,
        val sessionNumber: Int?, val dosage: String?, val note: String?
    )

    @Serializable
    data class CaseEventDto(
        val id: String, val studentId: String, val fromStage: String, val toStage: String,
        val note: String, val createdAt: String
    )

    @Serializable
    data class GameSessionDto(
        val id: String, val studentId: String, val gameKey: String, val durationMs: Long,
        val errorCount: Int, val score: Int, val statusKind: String, val headlineFa: String,
        val startedAt: String, val endedAt: String
    )

    @Serializable
    data class DailyCheckDto(
        val id: String, val studentId: String, val dayYmd: String, val domain: String,
        val score: Int, val statusKind: String, val epochMs: Long, val createdAt: String
    )

    @Serializable
    data class BackupBundle(
        val formatVersion: Int = FORMAT_VERSION,
        val exportedAt: String,
        val owner: OwnerDto? = null,
        val students: List<StudentDto> = emptyList(),
        val appointments: List<AppointmentDto> = emptyList(),
        val exercises: List<ExerciseDto> = emptyList(),
        val protocols: List<ProtocolDto> = emptyList(),
        val protocolSteps: List<ProtocolStepDto> = emptyList(),
        val caseEvents: List<CaseEventDto> = emptyList(),
        val gameSessions: List<GameSessionDto> = emptyList(),
        val dailyChecks: List<DailyCheckDto> = emptyList()
    )

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun build(
        owner: OwnerEntity?,
        students: List<StudentEntity>,
        appointments: List<AppointmentEntity>,
        exercises: List<ExerciseEntity>,
        protocols: List<ProtocolEntity>,
        steps: List<ProtocolStepEntity>,
        caseEvents: List<CaseEventEntity>,
        gameSessions: List<GameSessionEntity>,
        dailyChecks: List<DailyCheckEntity>,
        exportedAt: String
    ): BackupBundle = BackupBundle(
        exportedAt = exportedAt,
        owner = owner?.let {
            OwnerDto(it.id, it.fullName, it.specialty, it.phone, it.clinicName, it.defaultSessionMin, it.pinHash, it.pinSalt, it.createdAt)
        },
        students = students.map {
            StudentDto(it.id, it.fullName, it.birthJy, it.birthJm, it.birthJd, it.guardianName, it.guardianPhone,
                it.specialNeed, it.protocol, it.caseStage, it.notes, it.protocolIds, it.createdAt, it.updatedAt)
        },
        appointments = appointments.map {
            AppointmentDto(it.id, it.studentId, it.staffId, it.sessionType, it.startAt, it.endAt, it.durationMin,
                it.status, it.attendance, it.note, it.createdAt, it.updatedAt)
        },
        exercises = exercises.map {
            ExerciseDto(it.id, it.title, it.description, it.format, it.published, it.externalUrl, it.audience,
                it.durationMinutes, it.method, it.materials, it.easier, it.harder, it.executionNote, it.tags,
                it.focus, it.createdBy, it.origin, it.sourceOrigin, it.sourceId, it.archived, it.createdAt, it.updatedAt)
        },
        protocols = protocols.map {
            ProtocolDto(it.id, it.title, it.goal, it.published, it.origin, it.sourceOrigin, it.sourceId,
                it.archived, it.version, it.publishedAt, it.tags, it.focus, it.createdBy, it.createdAt, it.updatedAt)
        },
        protocolSteps = steps.map {
            ProtocolStepDto(it.id, it.protocolId, it.cardId, it.orderIndex, it.sessionNumber, it.dosage, it.note)
        },
        caseEvents = caseEvents.map {
            CaseEventDto(it.id, it.studentId, it.fromStage, it.toStage, it.note, it.createdAt)
        },
        gameSessions = gameSessions.map {
            GameSessionDto(it.id, it.studentId, it.gameKey, it.durationMs, it.errorCount, it.score, it.statusKind, it.headlineFa, it.startedAt, it.endedAt)
        },
        dailyChecks = dailyChecks.map {
            DailyCheckDto(it.id, it.studentId, it.dayYmd, it.domain, it.score, it.statusKind, it.epochMs, it.createdAt)
        }
    )

    data class ParseResult(val bundle: BackupBundle?, val warnings: List<String>)

    /** JSON خراب یا نسخهٔ ناسازگار = warning، نه کرش */
    fun parse(raw: String): ParseResult {
        val bundle = try {
            json.decodeFromString(BackupBundle.serializer(), raw)
        } catch (e: Exception) {
            return ParseResult(null, listOf("پشتیبان نامعتبر: " + (e.message ?: "خطای خواندن JSON")))
        }
        val warnings = mutableListOf<String>()
        if (bundle.formatVersion > FORMAT_VERSION) {
            warnings += "نسخهٔ پشتیبان تازه‌تر از اپ است (${bundle.formatVersion}) — ممکن است کامل خوانده نشود."
        }
        if (bundle.owner == null && bundle.students.isEmpty() && bundle.exercises.isEmpty()) {
            warnings += "پشتیبان هیچ محتوایی ندارد."
        }
        return ParseResult(bundle, warnings)
    }

    fun serialize(b: BackupBundle): String = json.encodeToString(BackupBundle.serializer(), b)

    /** اندازهٔ پشتیبان به تعداد رکورد — برای پیش‌نمایش پیش از بازگردانی */
    fun describe(b: BackupBundle): String {
        val parts = mutableListOf<String>()
        b.owner?.let { parts += "پروفایل" }
        if (b.students.isNotEmpty()) parts += Jalali.faDigits(b.students.size) + " مراجع"
        if (b.appointments.isNotEmpty()) parts += Jalali.faDigits(b.appointments.size) + " نوبت"
        if (b.exercises.isNotEmpty()) parts += Jalali.faDigits(b.exercises.size) + " کارت"
        if (b.protocols.isNotEmpty()) parts += Jalali.faDigits(b.protocols.size) + " پروتکل"
        if (b.dailyChecks.isNotEmpty()) parts += Jalali.faDigits(b.dailyChecks.size) + " سنجش روزانه"
        if (b.gameSessions.isNotEmpty()) parts += Jalali.faDigits(b.gameSessions.size) + " جلسهٔ بازی"
        if (b.caseEvents.isNotEmpty()) parts += Jalali.faDigits(b.caseEvents.size) + " رویداد پرونده"
        return parts.joinToString(" · ")
    }
}
