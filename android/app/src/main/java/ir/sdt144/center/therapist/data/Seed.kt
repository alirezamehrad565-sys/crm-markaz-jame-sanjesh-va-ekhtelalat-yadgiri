package ir.sdt144.center.therapist.data

import android.content.Context
import ir.sdt144.center.therapist.core.Jalali
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * سید اولیه از assets — بانک تمرین نمونه و دو دانش‌آموز فیک (قانون: بدون دادهٔ واقعی).
 * در اولین اجرا اگر بانک خالی بود، از assets/seeds پر می‌شود.
 */
object Seed {

    @Serializable
    data class SeedExercise(
        val id: String,
        val title: String,
        val description: String? = null,
        val format: String = "worksheet",
        val published: Boolean = true,
        val externalUrl: String? = null,
        val audience: List<String> = listOf("child"),
        val durationMinutes: Int? = null,
        val method: String? = null,
        val materials: String? = null,
        val easier: String? = null,
        val harder: String? = null,
        val executionNote: String? = null,
        val tags: List<String> = emptyList(),
        val focus: List<String> = emptyList()
    )

    @Serializable
    data class SeedStudent(
        val id: String,
        val fullName: String,
        val birthJy: Int,
        val birthJm: Int,
        val birthJd: Int,
        val guardianName: String,
        val guardianPhone: String,
        val specialNeed: String,
        val notes: String = ""
    )

    private val json = Json { ignoreUnknownKeys = true }

    fun parseExercises(text: String): List<SeedExercise> = json.decodeFromString(kotlinx.serialization.serializer(), text)

    fun parseStudents(text: String): List<SeedStudent> = json.decodeFromString(kotlinx.serialization.serializer(), text)

    suspend fun seedIfEmpty(context: Context, db: AppDatabase) {
        if (db.exerciseDao().count() > 0) return
        val exercises = runCatching {
            parseExercises(context.assets.open("seeds/exercises.json").readBytes().decodeToString())
        }.getOrDefault(emptyList())
        if (exercises.isNotEmpty()) {
            val now = Jalali.tehranTodayYmd()
            db.exerciseDao().upsertAll(
                exercises.map { e ->
                    ExerciseEntity(
                        id = e.id, title = e.title, description = e.description,
                        format = e.format, published = e.published, externalUrl = e.externalUrl,
                        audience = e.audience.joinToString(","), durationMinutes = e.durationMinutes,
                        method = e.method, materials = e.materials, easier = e.easier,
                        harder = e.harder, executionNote = e.executionNote,
                        tags = e.tags.joinToString(","), focus = e.focus.joinToString(","),
                        createdBy = "seed", createdAt = now, updatedAt = now
                    )
                }
            )
        }
        if (db.studentDao().count() == 0) {
            val students = runCatching {
                parseStudents(context.assets.open("seeds/students.json").readBytes().decodeToString())
            }.getOrDefault(emptyList())
            val now = Jalali.tehranTodayYmd()
            students.forEach { s ->
                val suggestion = ir.sdt144.center.therapist.core.Schedule.NEED_PROTOCOL_SUGGESTIONS[s.specialNeed]
                db.studentDao().upsert(
                    StudentEntity(
                        id = s.id, fullName = s.fullName,
                        birthJy = s.birthJy, birthJm = s.birthJm, birthJd = s.birthJd,
                        guardianName = s.guardianName, guardianPhone = s.guardianPhone,
                        specialNeed = s.specialNeed,
                        protocol = suggestion?.protocol ?: "learning",
                        notes = s.notes, createdAt = now, updatedAt = now
                    )
                )
            }
        }
    }
}
