package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** تست‌های هم‌ارزی پورت‌های هسته: تعارض نوبت، شبکهٔ اسلات، صفحه‌بندی و فیلتر بانک تمرین. */
class CorePortsTest {

    private fun appt(id: String, s: String, e: String, status: String = "scheduled", staff: String = "t1"): Schedule.ExistingAppointment =
        Schedule.ExistingAppointment(id, staff, s, e, status)

    @Test
    fun `overlap detection core cases`() {
        val existing = listOf(
            appt("a1", "2026-12-14T05:30:00Z", "2026-12-14T06:15:00Z")
        )
        // روی‌هم‌افتادگی کامل
        assertEquals(1, Schedule.findOverlaps(existing, Schedule.ProposedWindow("t1", "2026-12-14T06:00:00Z", "2026-12-14T06:45:00Z")).size)
        // لبه‌چسبیده (پایان دقیقاً شروع) → تعارض نیست
        assertTrue(Schedule.findOverlaps(existing, Schedule.ProposedWindow("t1", "2026-12-14T06:15:00Z", "2026-12-14T07:00:00Z")).isEmpty())
        // درمانگر دیگر → بی‌اهمیت
        assertTrue(Schedule.findOverlaps(existing, Schedule.ProposedWindow("t2", "2026-12-14T05:30:00Z", "2026-12-14T06:00:00Z")).isEmpty())
        // لغوشده → رد می‌شود
        val withCancelled = existing + appt("a2", "2026-12-14T09:00:00Z", "2026-12-14T09:45:00Z", status = "cancelled")
        assertTrue(Schedule.findOverlaps(withCancelled, Schedule.ProposedWindow("t1", "2026-12-14T09:00:00Z", "2026-12-14T09:45:00Z")).isEmpty())
        // excludeId برای ویرایش
        assertTrue(Schedule.findOverlaps(existing, Schedule.ProposedWindow("t1", "2026-12-14T05:30:00Z", "2026-12-14T06:00:00Z", excludeId = "a1")).isEmpty())
    }

    @Test
    fun `slot grid and snapping`() {
        assertTrue(Schedule.isOnGrid("2026-12-14T06:15:00Z"))
        assertFalse(Schedule.isOnGrid("2026-12-14T06:17:00Z"))
        assertEquals("2026-12-14T06:15:00Z", Schedule.snapToSlot("2026-12-14T06:17:00Z"))
        assertEquals(45, Schedule.clampDuration(45))
        assertEquals(15, Schedule.clampDuration(5))
        assertEquals(240, Schedule.clampDuration(300))
    }

    @Test
    fun `tehran minute window matches center port`() {
        val (s, e) = Schedule.tehranMinuteWindow("2026-12-15", 540, 585)
        // نیمه‌شب تهران = ۲۰:۳۰ UTC روز قبل؛ ۹:۰۰ تهران = ۰۵:۳۰ UTC
        assertEquals("2026-12-15T05:30:00Z", s)
        assertEquals("2026-12-15T06:15:00Z", e)
    }

    @Test
    fun `first free slots skip busy windows`() {
        val existing = listOf(
            appt("a1", "2026-12-14T05:30:00Z", "2026-12-14T06:15:00Z") // ۹:۰۰ تا ۹:۴۵ تهران
        )
        val slots = Schedule.firstFreeSlots(existing, "t1", "2026-12-14T05:30:00Z", 45, count = 1)
        assertEquals(1, slots.size)
        assertEquals("2026-12-14T06:15:00Z", slots[0]) // اولین جای خالی: ۹:۴۵ تهران
    }

    @Test
    fun `page window semantics`() {
        assertEquals(Triple(2, 10, true), Exercises.pageWindow(25, 2, 10))
        assertEquals(Triple(1, 0, false), Exercises.pageWindow(5, 2, 10)) // صفحهٔ خواسته‌شده بزرگ‌تر از کل → کلمپ ۱
        assertEquals(Triple(1, 0, false), Exercises.pageWindow(10, 1, 10))
    }

    @Test
    fun `exercise filters and sort`() {
        val rec = { id: String, title: String, fmt: Exercises.Format, aud: List<String>, focus: List<String>, updated: String ->
            Exercises.ExerciseRecord(
                id, title, null, fmt, true, null, aud, null, null, null, null, null, null,
                emptyList(), focus, emptyList(), "t1", null, "2026-01-01", updated
            )
        }
        val list = listOf(
            rec("e1", "کاربرگ خواندن واژه", Exercises.Format.WORKSHEET, listOf("child"), listOf("reading"), "2026-01-05"),
            rec("e2", "بازی توجه شنیداری", Exercises.Format.GAME, listOf("child", "therapist"), listOf("attention"), "2026-01-07"),
            rec("e3", "راهنمای خانواده برای اضطراب", Exercises.Format.INSTRUCTION, listOf("family"), listOf("anxiety"), "2026-01-06")
        )
        val byFormat = Exercises.applyFilters(list, Exercises.ListFilters(format = Exercises.Format.GAME))
        assertEquals(listOf("e2"), byFormat.items.map { it.id })

        val byAudience = Exercises.applyFilters(list, Exercises.ListFilters(audience = listOf("family")))
        assertEquals(listOf("e3"), byAudience.items.map { it.id })

        val byFocus = Exercises.applyFilters(list, Exercises.ListFilters(focus = listOf("attention")))
        assertEquals(listOf("e2"), byFocus.items.map { it.id })

        val byQuery = Exercises.applyFilters(list, Exercises.ListFilters(q = "خواندن"))
        assertEquals(listOf("e1"), byQuery.items.map { it.id })

        val newestFirst = Exercises.applyFilters(list, Exercises.ListFilters())
        assertEquals(listOf("e2", "e3", "e1"), newestFirst.items.map { it.id })
    }

    @Test
    fun `title normalize and label truncate`() {
        assertEquals("سلام دنیا", Exercises.normalizeExerciseTitle("  سلام   دنیا  "))
        assertEquals("۱۲۳۴۵…", Exercises.truncateLabel("۱۲۳۴۵۶۷۸۹", 6))
    }
}
