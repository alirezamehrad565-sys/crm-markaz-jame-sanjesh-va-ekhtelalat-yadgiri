package ir.sdt144.center.therapist.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

/**
 * دادهٔ محلی اپ مستقل شخصی — Room نسخهٔ ۴ (حکم کارفرما ۱۴۰۵/۹/۲۴، رودمپ از نگاه درمانگر):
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
    val createdAt: String,
    val updatedAt: String
)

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
    val updatedAt: String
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

    @Insert
    suspend fun insert(session: GameSessionEntity)
}

@Dao
interface ExerciseDao {
    @Query("SELECT * FROM exercises ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<ExerciseEntity>>

    @Query("SELECT * FROM exercises ORDER BY updatedAt DESC")
    suspend fun getAll(): List<ExerciseEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(exercises: List<ExerciseEntity>)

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

    @Insert
    suspend fun insertAll(checks: List<DailyCheckEntity>)
}

@Database(
    entities = [
        OwnerEntity::class, StudentEntity::class, CaseEventEntity::class,
        AppointmentEntity::class, GameSessionEntity::class, ExerciseEntity::class,
        DailyCheckEntity::class
    ],
    version = 5,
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

    companion object {
        fun build(context: Context): AppDatabase =
            Room.databaseBuilder(context, AppDatabase::class.java, "therapist-app.db")
                // نسخه‌های ۱→۲→۵ افزودنی‌اند؛ پیش از انتشار عمومی Migration واقعی جایگزین destructive می‌شود
                .fallbackToDestructiveMigration()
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
