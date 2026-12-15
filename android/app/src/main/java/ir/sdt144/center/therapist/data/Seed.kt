package ir.sdt144.center.therapist.data

import android.content.Context
import ir.sdt144.center.therapist.core.Jalali
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * سید اولیه از assets — فقط بانک تمرین نمونه (حکم کارفرما ۱۴۰۵/۹/۲۴: اپ مستقل شخصی؛
 * هیچ دادهٔ فیک مراجع سید نمی‌شود — مراجع را خودِ درمانگر بعد از ثبت‌نام تعریف می‌کند).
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

    private val json = Json { ignoreUnknownKeys = true }

    fun parseExercises(text: String): List<SeedExercise> = json.decodeFromString(kotlinx.serialization.serializer(), text)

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
    }
}
