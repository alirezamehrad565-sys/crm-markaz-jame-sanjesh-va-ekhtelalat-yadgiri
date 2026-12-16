package ir.sdt144.center.therapist.ui

import android.content.Context
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.github.takahirom.roborazzi.captureRoboImage
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Schedule
import ir.sdt144.center.therapist.data.AppDatabase
import ir.sdt144.center.therapist.data.AppointmentEntity
import ir.sdt144.center.therapist.data.OwnerEntity
import ir.sdt144.center.therapist.data.Seed
import ir.sdt144.center.therapist.data.StudentEntity
import kotlinx.coroutines.runBlocking
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * تست اسکرین‌شات‌محور موج ۵ — رندر واقعی Compose روی JVM با Robolectric+Roborazzi.
 * فیکسچر دمو فقط همین‌جاست (حکم کارفرما: سیدِ اپ واقعی هرگز مراجع فیک نمی‌ریزد).
 * خروجی: app/build/roborazzi/w5-<صفحه>.png — ورودی نقد اسکرین‌شات‌محور.
 */
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34], qualifiers = "fa-rIR-w411dp-h850dp-xhdpi")
class ScreenshotWave5Test {

    @get:Rule
    val composeRule = createComposeRule()

    private lateinit var container: AppContainer

    private val outDir = File("/home/z/my-project/repo/android/app/build/roborazzi")

    private fun isoToday(hh: Int, mm: Int, durationMin: Int = 45): Triple<String, String, Int> {
        val ymd = Jalali.tehranTodayYmd()
        val (wStart, _) = Schedule.tehranMinuteWindow(ymd, hh * 60 + mm, hh * 60 + mm + Schedule.SLOT_MINUTES)
        val start = Schedule.snapToSlot(wStart)
        val end = Schedule.addMinutes(start, durationMin.toLong())
        return Triple(start, end, durationMin)
    }

    @Before
    fun setUp() {
        val app = ApplicationProvider.getApplicationContext<Context>()
        val db = androidx.room.Room.inMemoryDatabaseBuilder(app, AppDatabase::class.java)
            .allowMainThreadQueries()
            .build()
        container = AppContainer(app, db)
        outDir.mkdirs()
        runBlocking {
            Seed.seedIfEmpty(app, db)
            container.db.ownerDao().upsert(
                OwnerEntity("owner", "دکتر سمیه رستمی", "کاردرمانگر کودک", "09121234567", "مطب رستمی", 45, "", "", Jalali.tehranTodayYmd())
            )
            val students = listOf(
                StudentEntity("st1", "آرمان رضایی", 1396, 4, 12, "رضایی", "09131112233", "adhd", "attention", "intervention", "", "", "1405-09-20", "1405-09-20"),
                StudentEntity("st2", "نیلوفر احمدی", 1398, 2, 3, "احمدی", "09152223344", "autism", "social", "intervention", "", "", "1405-09-20", "1405-09-20"),
                StudentEntity("st3", "سامان کریمی", 1395, 7, 21, "کریمی", "09163334455", "learning", "reading", "followup", "", "p1", "1405-09-21", "1405-09-21"),
                StudentEntity("st4", "مهسا موسوی", 1397, 11, 8, "موسوی", "09174445566", "speech", "language", "screening", "", "", "1405-09-21", "1405-09-21")
            )
            students.forEach { container.db.studentDao().upsert(it) }
            val appts = listOf(
                ("st1" to 9) to "present",
                ("st2" to 10) to "late",
                ("st3" to 11) to "pending",
                ("st1" to 14) to "pending",
                ("st4" to 16) to "pending"
            ).mapIndexed { idx, (pair, attendance) ->
                val (start, end, dur) = isoToday(pair.second, if (idx % 2 == 0) 0 else 15)
                AppointmentEntity(
                    id = "ap$idx", studentId = pair.first, staffId = "therapist-local",
                    sessionType = if (idx % 2 == 0) "therapy" else "assessment",
                    startAt = start, endAt = end, durationMin = dur,
                    status = Schedule.STATUS_SCHEDULED, attendance = attendance,
                    note = if (idx == 2) "تمرین خانهٔ جلسهٔ قبل را بیاورد" else "",
                    createdAt = Jalali.tehranTodayYmd(), updatedAt = Jalali.tehranTodayYmd()
                )
            }
            appts.forEach { container.db.appointmentDao().upsert(it) }
        }
    }

    private fun capture(name: String, content: @androidx.compose.runtime.Composable () -> Unit) {
        composeRule.setContent { TherapistTheme { content() } }
        composeRule.waitForIdle()
        composeRule.onRoot().captureRoboImage(File(outDir, "w5-$name.png").absolutePath)
    }

    @Test
    fun dashboard_today() {
        capture("today") { TodayScreen(container) }
    }

    @Test
    fun students() {
        capture("students") { StudentsScreen(container) }
    }

    @Test
    fun calendar() {
        capture("calendar") { CalendarScreen(container) }
    }

    @Test
    fun library() {
        capture("library") { LibraryScreen(container) }
    }
}
