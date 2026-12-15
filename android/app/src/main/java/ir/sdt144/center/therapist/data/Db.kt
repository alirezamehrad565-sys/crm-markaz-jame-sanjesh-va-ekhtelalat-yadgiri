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
 * دادهٔ محلی اپ انفرادی — Room نسخهٔ ۱ (فاز ۱ برنامهٔ PLAN.fa.md)
 * هر درمانگر دادهٔ خودش روی دستگاه؛ همگام‌سازی مرکز فقط در فاز ۵ به‌عنوان پل اختیاری.
 */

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

@Database(
    entities = [StudentEntity::class, AppointmentEntity::class, ExerciseEntity::class],
    version = 1,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun studentDao(): StudentDao
    abstract fun appointmentDao(): AppointmentDao
    abstract fun exerciseDao(): ExerciseDao

    companion object {
        fun build(context: Context): AppDatabase =
            Room.databaseBuilder(context, AppDatabase::class.java, "therapist-app.db")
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
