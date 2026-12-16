package ir.sdt144.center.therapist.data

import android.content.Context
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

/**
 * دادهٔ محلی اپ مستقل شخصی — Room نسخهٔ ۶ (موج کتابخانه؛ طرح برندهٔ مسابقهٔ طراحی):
 * - اجرا ۱۰۰٪ آفلاین: همهٔ موتورها روی دستگاه؛ هیچ tabی به شبکه گره نخورده (قانون هواپیما-مود).
 * - ثبت‌نام یک‌بارهٔ صاحب اپ (owner_profile)؛ بعد از آن تقویم، روز کاری، گردش پرونده، بازی و تمرین محلی‌اند.
 * - گردش پرونده: مرحلهٔ پرونده روی مراجع + case_events (تاریخچهٔ محلی).
 * - ماژول بازی: جلسات شولته در game_sessions (منطق در core/Schulte.kt).
 * - قفل اپ: pinHash/pinSalt روی owner_profile (منطق در core/PinLock.kt — مرحلهٔ ۳ رودمپ).
 * - سنجش روزانه: daily_checks — هر حوزه یک ردیف (منطق در core/DailyCheck.kt — تب ارزیابی).
 * - دادهٔ کودک/بالینی هرگز از دستگاه خارج نمی‌شود؛ صفحهٔ انتشار (نسخه/دانلود/کمپین/لینک ارجاع) فاز جداگانه است.
 */

/** ثبت‌نام یک‌بارهٔ صاحب اپ — رکورد تک‌تکراری با id ثابت «owner» */
@Entity(tableName = "owner_profile")
data class OwnerEntity(
    @PrimaryKey val id: String,          // ثابت «owner»
    val fullName: String,
    val specialty: String,
    val phone: String,                   // نرمال‌شدهٔ 09xxxxxxxxx یا خالی
    val clinicName: String,
    val defaultSessionMin: Int,          // از OwnerForm.SESSION_MIN_OPTIONS
    val pinHash: String,                 // خالی = قفل غیرفعال — منطق core/PinLock.kt
    val pinSalt: String,
    val createdAt: String
)

@Entity(tableName = "students")
data class StudentEntity(
    @PrimaryKey val id: String,
    val fullName: String,
    val birthJy: Int,
    val birthJm: Int,
    val birthJd: Int,
    val guardianName: String,
    val guardianPhone: String,
    val specialNeed: String,      // کلید NEED_PROTOCOL_SUGGESTIONS
    val protocol: String,         // کلید STUDENT_PROTOCOLS
    val caseStage: String,        // گردش پرونده — کلید CaseFlow.STAGES (intake | screening | ... )
    val notes: String,
    @ColumnInfo(defaultValue = "") val protocolIds: String = "",   // پروتکل‌های کتابخانه — id محلی با ,
    val createdAt: String,
    val updatedAt: String
) {
    fun protocolIdList(): List<String> = protocolIds.split(",").map { it.trim() }.filter { it.isNotEmpty() }
}

@Entity(tableName = "appointments")
data class AppointmentEntity(
    @PrimaryKey val id: String,
    val studentId: String,
    val staffId: String,          // در اپ انفرادی: درمانگرِ دستگاه
    val sessionType: String,      // کلید SESSION_TYPES
    val startAt: String,          // ISO UTC — شبکهٔ اسلات ۱۵ دقیقه‌ای
    val endAt: String,
    val durationMin: Int,
    val status: String,           // scheduled | cancelled
    val attendance: String,       // pending | present | absent | late | cancelled
    val note: String,
    val createdAt: String,
    val updatedAt: String
)

@Entity(tableName = "exercises")
data class ExerciseEntity(
    @PrimaryKey val id: String,
    val title: String,
    val description: String?,
    val format: String,           // worksheet | homework | game | instruction | family
    val published: Boolean,
    val externalUrl: String?,
    val audience: String,         // جداشده با ,
    val durationMinutes: Int?,
    val method: String?,
    val materials: String?,
    val easier: String?,
    val harder: String?,
    val executionNote: String?,
    val tags: String,             // برچسب‌ها با ,
    val focus: String,            // کلیدهای فوکوس با ,
    val createdBy: String,
    val createdAt: String,
    val updatedAt: String,
    // موج کتابخانه — چرخهٔ انتشار و دریافت (خودی/دریافتی/منتخب شبکه)
    @ColumnInfo(defaultValue = "own") val origin: String = "own",       // own | received | network_pick
    @ColumnInfo(defaultValue = "") val sourceOrigin: String = "",       // برچسب مبدأ برای دریافتی
    @ColumnInfo(defaultValue = "") val sourceId: String = "",           // id بستهٔ مبدأ — کلید dedup
    @ColumnInfo(defaultValue = "0") val archived: Boolean = false       // مخفی‌سازی دریافتی بدون حذف
) {
    fun audienceList(): List<String> = audience.split(",").map { it.trim() }.filter { it.isNotEmpty() }
    fun focusList(): List<String> = focus.split(",").map { it.trim() }.filter { it.isNotEmpty() }
    fun tagList(): List<String> = tags.split(",").map { it.trim() }.filter { it.isNotEmpty() }
}

/** رویداد گردش پرونده — تاریخچهٔ محلیِ تغییر مرحله */
@Entity(tableName = "case_events")
data class CaseEventEntity(
    @PrimaryKey val id: String,
    val studentId: String,
    val fromStage: String,        // خالی برای مرحلهٔ اول (پذیرش)
    val toStage: String,
    val note: String,
    val createdAt: String         // ISO UTC — نمایش با تبدیل تهران
)

/** جلسهٔ بازی آفلاین — فعلاً شولته؛ کلید بازی‌های بعدی همان قرارداد GAME_KEY */
@Entity(tableName = "game_sessions")
data class GameSessionEntity(
    @PrimaryKey val id: String,
    val studentId: String,        // خالی = تمرین آزاد بدون پرونده
    val gameKey: String,          // schulte_5x5
    val durationMs: Long,
    val errorCount: Int,
    val score: Int,
    val statusKind: String,       // good | normal | watch — هم‌قرانداد موتور تحلیل مرکز
    val headlineFa: String,
    val startedAt: String,
    val endedAt: String
)

@Dao
interface OwnerDao {
    @Query("SELECT * FROM owner_profile LIMIT 1")
    fun observe(): Flow<OwnerEntity?>

    @Query("SELECT * FROM owner_profile LIMIT 1")
    suspend fun get(): OwnerEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(owner: OwnerEntity)
}

@Dao
interface StudentDao {
    @Query("SELECT * FROM students ORDER BY fullName")
    fun observeAll(): Flow<List<StudentEntity>>

    @Query("SELECT * FROM students WHERE id = :id")
    suspend fun getById(id: String): StudentEntity?

    @Query("SELECT * FROM students ORDER BY fullName")
    suspend fun getAll(): List<StudentEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(student: StudentEntity)

    @Query("DELETE FROM students WHERE id = :id")
    suspend fun delete(id: String)

    @Query("SELECT COUNT(*) FROM students")
    suspend fun count(): Int
}

@Dao
interface CaseEventDao {
    @Query("SELECT * FROM case_events ORDER BY createdAt DESC")
    fun observeAll(): Flow<List<CaseEventEntity>>

    @Query("SELECT * FROM case_events WHERE studentId = :studentId ORDER BY createdAt DESC")
    suspend fun byStudent(studentId: String): List<CaseEventEntity>

    @Query("SELECT * FROM case_events ORDER BY createdAt DESC")
    suspend fun getAll(): List<CaseEventEntity>

    @Insert
    suspend fun insert(event: CaseEventEntity)

    @Query("DELETE FROM case_events WHERE studentId = :studentId")
    suspend fun deleteByStudent(studentId: String)
}

@Dao
interface AppointmentDao {
    @Query("SELECT * FROM appointments ORDER BY startAt")
    fun observeAll(): Flow<List<AppointmentEntity>>

    @Query("SELECT * FROM appointments ORDER BY startAt")
    suspend fun getAll(): List<AppointmentEntity>

    @Query("SELECT * FROM appointments WHERE id = :id")
    suspend fun getById(id: String): AppointmentEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(appointment: AppointmentEntity)

    @Query("DELETE FROM appointments WHERE id = :id")
    suspend fun delete(id: String)
}

@Dao
interface GameSessionDao {
    @Query("SELECT * FROM game_sessions ORDER BY endedAt DESC LIMIT 20")
    fun observeRecent(): Flow<List<GameSessionEntity>>

    @Query("SELECT * FROM game_sessions WHERE studentId = :studentId ORDER BY endedAt DESC LIMIT 20")
    fun byStudent(studentId: String): Flow<List<GameSessionEntity>>

    @Query("SELECT * FROM game_sessions ORDER BY endedAt DESC")
    suspend fun getAll(): List<GameSessionEntity>

    @Insert
    suspend fun insert(session: GameSessionEntity)
}

@Dao
interface ExerciseDao {
    @Query("SELECT * FROM exercises ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<ExerciseEntity>>

    @Query("SELECT * FROM exercises ORDER BY updatedAt DESC")
    suspend fun getAll(): List<ExerciseEntity>

    @Query("SELECT * FROM exercises WHERE id = :id")
    suspend fun getById(id: String): ExerciseEntity?

    @Query("SELECT * FROM exercises WHERE sourceId IN (:sourceIds)")
    suspend fun bySourceIds(sourceIds: List<String>): List<ExerciseEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(exercises: List<ExerciseEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(exercise: ExerciseEntity)

    @Query("DELETE FROM exercises WHERE id = :id")
    suspend fun delete(id: String)

    @Query("UPDATE exercises SET archived = :archived, updatedAt = :now WHERE id = :id")
    suspend fun setArchived(id: String, archived: Boolean, now: String)

    @Query("SELECT COUNT(*) FROM exercises")
    suspend fun count(): Int
}

/** ثبت سنجش روزانه (درخواست ۱۴۰۵/۹/۲۴) — هر حوزه یک ردیف؛ تحلیل کل ثبت همان روز روی همهٔ ردیف‌ها */
@Entity(tableName = "daily_checks")
data class DailyCheckEntity(
    @PrimaryKey val id: String,
    val studentId: String,
    val dayYmd: String,           // تاریخ جلالی تهران yyyy-mm-dd
    val domain: String,           // کلید حوزهٔ core/DailyCheck
    val score: Int,               // ۰ تا ۴ — برچسب‌ها در DailyCheck.SCALE_LABELS
    val statusKind: String,       // good | normal | watch — هم‌قرانداد موتور تحلیل مرکز
    val epochMs: Long,            // زمان ثبت — پنجرهٔ ۷روزهٔ آمار
    val createdAt: String         // ISO UTC
)

@Dao
interface DailyCheckDao {
    @Query("SELECT * FROM daily_checks ORDER BY epochMs DESC LIMIT 60")
    fun observeRecent(): Flow<List<DailyCheckEntity>>

    @Query("SELECT * FROM daily_checks WHERE studentId = :studentId ORDER BY epochMs DESC LIMIT 60")
    fun byStudent(studentId: String): Flow<List<DailyCheckEntity>>

    @Query("SELECT * FROM daily_checks ORDER BY epochMs DESC")
    suspend fun getAll(): List<DailyCheckEntity>

    @Insert
    suspend fun insertAll(checks: List<DailyCheckEntity>)
}

// ── موج کتابخانه: پروتکل، گام‌ها، بستهٔ دریافتی، بازخورد (طرح برندهٔ مسابقهٔ طراحی) ──

/** پروتکل درمانی — ترکیب مرتب کارت‌ها؛ رکورد هم‌سایرِ کارت در همان کتابخانه */
@Entity(tableName = "protocols")
data class ProtocolEntity(
    @PrimaryKey val id: String,
    val title: String,
    val goal: String?,                // هدف درمانی
    val published: Boolean,
    val origin: String,               // own | received | network_pick — هم‌قرانداد exercises
    val sourceOrigin: String,
    val sourceId: String,             // خالی برای خودیِ بی‌مبدأ
    val archived: Boolean,
    val version: Int,                 // با هر ویرایشِ منتشرشده +۱
    val publishedAt: String?,         // خالی = هرگز منتشر نشده
    val tags: String,                 // با ,
    val focus: String,                // با ,
    val createdBy: String,
    val createdAt: String,
    val updatedAt: String
) {
    fun tagList(): List<String> = tags.split(",").map { it.trim() }.filter { it.isNotEmpty() }
    fun focusList(): List<String> = focus.split(",").map { it.trim() }.filter { it.isNotEmpty() }
}

/** گام پروتکل — ارجاع مرتب به کارت کتابخانه؛ «کجا استفاده شده؟» با یک Query */
@Entity(tableName = "protocol_steps")
data class ProtocolStepEntity(
    @PrimaryKey val id: String,
    val protocolId: String,
    val cardId: String,               // FK منطقی به exercises.id
    val orderIndex: Int,              // 0..n-1 پیوسته — قرارداد Protocol.reorder
    val sessionNumber: Int?,          // null = همهٔ جلسات؛ else جلسهٔ n
    val dosage: String?,              // «۲×۱۰ دقیقه»
    val note: String?
)

/** بستهٔ دریافتی — اثبات مبدأ و حذف گروهی */
@Entity(tableName = "import_bundles")
data class ImportBundleEntity(
    @PrimaryKey val id: String,
    val title: String,                // نام فایل بسته
    val originLabel: String,          // «مرکز — درمانگر»
    val kind: String,                 // peer | network_pick
    val receivedAt: String,
    val itemCount: Int,
    val note: String?
)

/** تجربه و بازخورد درمانگر روی محتوا — حلقهٔ بند ۸ دیاگرام */
@Entity(tableName = "content_feedback")
data class ContentFeedbackEntity(
    @PrimaryKey val id: String,
    val targetKind: String,           // card | protocol
    val targetId: String,             // id محلی
    val targetSourceId: String,       // مبدأ — برای پیوست در بستهٔ خروجی
    val targetTitle: String,          // عنوان لحظه‌ای — در برابر ویرایش کارت مقاوم
    val rating: String,               // useful | needs_edit
    val experience: String,
    val suggestion: String?,
    val status: String,               // draft | sent | resolved
    val sentAt: String?,
    val createdAt: String,
    val updatedAt: String
)

@Dao
interface ProtocolDao {
    @Query("SELECT * FROM protocols ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<ProtocolEntity>>

    @Query("SELECT * FROM protocols ORDER BY updatedAt DESC")
    suspend fun getAll(): List<ProtocolEntity>

    @Query("SELECT * FROM protocols WHERE id = :id")
    suspend fun getById(id: String): ProtocolEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(protocol: ProtocolEntity)

    @Query("DELETE FROM protocols WHERE id = :id")
    suspend fun delete(id: String)

    @Query("SELECT * FROM protocol_steps WHERE protocolId = :pid ORDER BY orderIndex")
    fun observeSteps(pid: String): Flow<List<ProtocolStepEntity>>

    @Query("SELECT * FROM protocol_steps WHERE protocolId = :pid ORDER BY orderIndex")
    suspend fun getSteps(pid: String): List<ProtocolStepEntity>

    @Query("SELECT * FROM protocol_steps")
    fun observeAllSteps(): Flow<List<ProtocolStepEntity>>

    @Query("SELECT * FROM protocol_steps")
    suspend fun getAllSteps(): List<ProtocolStepEntity>

    @Query("DELETE FROM protocol_steps WHERE protocolId = :pid")
    suspend fun deleteSteps(pid: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSteps(steps: List<ProtocolStepEntity>)

    @Query("SELECT COUNT(*) FROM protocol_steps WHERE cardId = :cardId")
    suspend fun countCardUsages(cardId: String): Int

    @Query("SELECT COUNT(*) FROM protocol_steps WHERE protocolId = :pid")
    suspend fun countSteps(pid: String): Int
}

@Dao
interface ImportBundleDao {
    @Query("SELECT * FROM import_bundles ORDER BY receivedAt DESC")
    fun observeAll(): Flow<List<ImportBundleEntity>>

    @Insert
    suspend fun insert(bundle: ImportBundleEntity)

    @Query("DELETE FROM import_bundles WHERE id = :id")
    suspend fun delete(id: String)

    @Query("SELECT COUNT(*) FROM import_bundles")
    suspend fun count(): Int
}

@Dao
interface ContentFeedbackDao {
    @Query("SELECT * FROM content_feedback ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<ContentFeedbackEntity>>

    @Query("SELECT * FROM content_feedback WHERE status = 'draft'")
    suspend fun drafts(): List<ContentFeedbackEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(feedback: ContentFeedbackEntity)

    @Query("UPDATE content_feedback SET status = 'sent', sentAt = :sentAt, updatedAt = :sentAt WHERE id = :id")
    suspend fun setSent(id: String, sentAt: String)

    @Query("UPDATE content_feedback SET status = 'resolved', updatedAt = :now WHERE targetSourceId = :sourceId AND status = 'sent'")
    suspend fun resolveBySource(sourceId: String, now: String)

    @Query("SELECT COUNT(*) FROM content_feedback")
    suspend fun count(): Int
}

@Database(
    entities = [
        OwnerEntity::class, StudentEntity::class, CaseEventEntity::class,
        AppointmentEntity::class, GameSessionEntity::class, ExerciseEntity::class,
        DailyCheckEntity::class,
        ProtocolEntity::class, ProtocolStepEntity::class,
        ImportBundleEntity::class, ContentFeedbackEntity::class
    ],
    version = 6,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun ownerDao(): OwnerDao
    abstract fun studentDao(): StudentDao
    abstract fun caseEventDao(): CaseEventDao
    abstract fun appointmentDao(): AppointmentDao
    abstract fun gameSessionDao(): GameSessionDao
    abstract fun exerciseDao(): ExerciseDao
    abstract fun dailyCheckDao(): DailyCheckDao
    abstract fun protocolDao(): ProtocolDao
    abstract fun importBundleDao(): ImportBundleDao
    abstract fun contentFeedbackDao(): ContentFeedbackDao

    companion object {
        /**
         * نخستین مهاجرت واقعی — کتابخانهٔ درمانگر دارایی است و هرگز تخریب نمی‌شود.
         * فقط ADD/CREATE (بی‌خطر روی دادهٔ واقعی)؛ ستون‌های تازه با پیش‌فرض هم‌قرانداد Kotlin.
         */
        private val MIGRATION_5_6 = object : Migration(5, 6) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE exercises ADD COLUMN origin TEXT NOT NULL DEFAULT 'own'")
                db.execSQL("ALTER TABLE exercises ADD COLUMN sourceOrigin TEXT NOT NULL DEFAULT ''")
                db.execSQL("ALTER TABLE exercises ADD COLUMN sourceId TEXT NOT NULL DEFAULT ''")
                db.execSQL("ALTER TABLE exercises ADD COLUMN archived INTEGER NOT NULL DEFAULT 0")
                db.execSQL("ALTER TABLE students ADD COLUMN protocolIds TEXT NOT NULL DEFAULT ''")
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `protocols` (`id` TEXT NOT NULL, `title` TEXT NOT NULL, `goal` TEXT, " +
                        "`published` INTEGER NOT NULL, `origin` TEXT NOT NULL, `sourceOrigin` TEXT NOT NULL, " +
                        "`sourceId` TEXT NOT NULL, `archived` INTEGER NOT NULL, `version` INTEGER NOT NULL, " +
                        "`publishedAt` TEXT, `tags` TEXT NOT NULL, `focus` TEXT NOT NULL, `createdBy` TEXT NOT NULL, " +
                        "`createdAt` TEXT NOT NULL, `updatedAt` TEXT NOT NULL, PRIMARY KEY(`id`))"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `protocol_steps` (`id` TEXT NOT NULL, `protocolId` TEXT NOT NULL, " +
                        "`cardId` TEXT NOT NULL, `orderIndex` INTEGER NOT NULL, `sessionNumber` INTEGER, " +
                        "`dosage` TEXT, `note` TEXT, PRIMARY KEY(`id`))"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `import_bundles` (`id` TEXT NOT NULL, `title` TEXT NOT NULL, " +
                        "`originLabel` TEXT NOT NULL, `kind` TEXT NOT NULL, `receivedAt` TEXT NOT NULL, " +
                        "`itemCount` INTEGER NOT NULL, `note` TEXT, PRIMARY KEY(`id`))"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `content_feedback` (`id` TEXT NOT NULL, `targetKind` TEXT NOT NULL, " +
                        "`targetId` TEXT NOT NULL, `targetSourceId` TEXT NOT NULL, `targetTitle` TEXT NOT NULL, " +
                        "`rating` TEXT NOT NULL, `experience` TEXT NOT NULL, `suggestion` TEXT, `status` TEXT NOT NULL, " +
                        "`sentAt` TEXT, `createdAt` TEXT NOT NULL, `updatedAt` TEXT NOT NULL, PRIMARY KEY(`id`))"
                )
            }
        }

        fun build(context: Context): AppDatabase =
            Room.databaseBuilder(context, AppDatabase::class.java, "therapist-app.db")
                .addMigrations(MIGRATION_5_6)
                .build()
    }
}

/** تبدیل رکورد Room به مدل خالص دامنه */
fun ExerciseEntity.toDomain(): ir.sdt144.center.therapist.core.Exercises.ExerciseRecord =
    ir.sdt144.center.therapist.core.Exercises.ExerciseRecord(
        id = id, title = title, description = description,
        format = ir.sdt144.center.therapist.core.Exercises.Format.of(format)
            ?: ir.sdt144.center.therapist.core.Exercises.Format.WORKSHEET,
        published = published, externalUrl = externalUrl,
        audience = audienceList(), durationMinutes = durationMinutes,
        method = method, materials = materials, easier = easier, harder = harder,
        executionNote = executionNote,
        tags = tagList().map { ir.sdt144.center.therapist.core.Exercises.TagRef(it, it) },
        focus = focusList(), files = emptyList(),
        createdBy = createdBy, coCreatedBy = null, createdAt = createdAt, updatedAt = updatedAt
    )

fun ir.sdt144.center.therapist.core.Exercises.ExerciseRecord.toEntity(): ExerciseEntity =
    ExerciseEntity(
        id = id, title = title, description = description, format = format.name.lowercase(),
        published = published, externalUrl = externalUrl,
        audience = audience.joinToString(","), durationMinutes = durationMinutes,
        method = method, materials = materials, easier = easier, harder = harder,
        executionNote = executionNote, tags = tags.joinToString(",") { it.id },
        focus = focus.joinToString(","), createdBy = createdBy, createdAt = createdAt, updatedAt = updatedAt
    )

// ── موج کتابخانه: نگاشت بستهٔ اشتراک (DTO خالص) به موجودیت‌ها و برعکس ──

/** کارت خودی → DTO بستهٔ خروجی؛ sourceId اگر نبود همان id محلی */
fun ExerciseEntity.toCardDto(): ir.sdt144.center.therapist.core.ContentExchange.CardDto =
    ir.sdt144.center.therapist.core.ContentExchange.CardDto(
        sourceId = if (sourceId.isBlank()) id else sourceId,
        title = title, description = description, format = format, externalUrl = externalUrl,
        audience = audienceList(), durationMinutes = durationMinutes, method = method,
        materials = materials, easier = easier, harder = harder, executionNote = executionNote,
        tags = tagList(), focus = focusList(), version = 1, updatedAt = updatedAt
    )

/** DTO دریافتی → کارت محلی با id rcpt_*؛ همیشه پیش‌نویسِ دریافتی */
fun ir.sdt144.center.therapist.core.ContentExchange.CardDto.toExerciseEntity(
    localId: String, origin: String, sourceOrigin: String
): ExerciseEntity = ExerciseEntity(
    id = localId, title = title, description = description, format = format, published = false,
    externalUrl = externalUrl, audience = audience.joinToString(","), durationMinutes = durationMinutes,
    method = method, materials = materials, easier = easier, harder = harder,
    executionNote = executionNote, tags = tags.joinToString(","), focus = focus.joinToString(","),
    createdBy = "", createdAt = updatedAt, updatedAt = updatedAt,
    origin = origin, sourceOrigin = sourceOrigin, sourceId = sourceId, archived = false
)

/** پروتکل خودی → DTO بستهٔ خروجی؛ cardSourceIdOf مبدأ هر کارت را می‌گیرد */
fun ProtocolEntity.toProtocolDto(
    steps: List<ProtocolStepEntity>,
    cardSourceIdOf: (String) -> String
): ir.sdt144.center.therapist.core.ContentExchange.ProtocolDto =
    ir.sdt144.center.therapist.core.ContentExchange.ProtocolDto(
        sourceId = if (sourceId.isBlank()) id else sourceId,
        title = title, goal = goal, version = version,
        tags = tagList(), focus = focusList(), updatedAt = updatedAt,
        steps = steps.map {
            ir.sdt144.center.therapist.core.ContentExchange.StepDto(
                cardSourceId = cardSourceIdOf(it.cardId), orderIndex = it.orderIndex,
                sessionNumber = it.sessionNumber, dosage = it.dosage, note = it.note
            )
        }
    )

/** DTO دریافتی → پروتکل محلی rcpt_* */
fun ir.sdt144.center.therapist.core.ContentExchange.ProtocolDto.toProtocolEntity(
    localId: String, origin: String, sourceOrigin: String
): ProtocolEntity = ProtocolEntity(
    id = localId, title = title, goal = goal, published = false, origin = origin,
    sourceOrigin = sourceOrigin, sourceId = sourceId, archived = false, version = version,
    publishedAt = null, tags = tags.joinToString(","), focus = focus.joinToString(","),
    createdBy = "", createdAt = updatedAt, updatedAt = updatedAt
)

/** گام‌های پروتکل دریافتی — مبدأ کارت به id محلیِ تازه‌وارد مپ می‌شود؛ کارتِ غایب = خالی و با validate گزارش می‌شود */
fun ir.sdt144.center.therapist.core.ContentExchange.ProtocolDto.toStepEntities(
    localProtocolId: String,
    cardIdBySource: Map<String, String>
): List<ProtocolStepEntity> = steps.map { s ->
    ProtocolStepEntity(
        id = localProtocolId + ":" + s.orderIndex, protocolId = localProtocolId,
        cardId = cardIdBySource[s.cardSourceId] ?: "", orderIndex = s.orderIndex,
        sessionNumber = s.sessionNumber, dosage = s.dosage, note = s.note
    )
}
