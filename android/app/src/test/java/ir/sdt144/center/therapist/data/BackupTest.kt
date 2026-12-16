package ir.sdt144.center.therapist.data

import org.junit.Assert.assertEquals
import ir.sdt144.center.therapist.core.Jalali
import org.junit.Assert.assertTrue
import org.junit.Test

/** پشتیبان‌گیری کامل — گردش build→serialize→parse و بازگشت هشدار به‌جای کرش */
class BackupTest {

    private fun bundle(): Backup.BackupBundle = Backup.build(
        owner = OwnerEntity("owner", "درمانگر نمونه", "کاردرمانی", "09120000000", "مطب نمونه", 45, "", "", "1405-01-01"),
        students = listOf(
            StudentEntity("st1", "مراجع نمونه", 1398, 3, 10, "سرپرست", "09120000001", "autism", "learning",
                "intake", "", "p1,p2", "1405-01-01", "1405-01-02")
        ),
        appointments = listOf(
            AppointmentEntity("ap1", "st1", "owner", "therapy", "2026-12-16T09:00:00Z", "2026-12-16T09:45:00Z",
                45, "scheduled", "present", "", "1405-01-01", "1405-01-01")
        ),
        exercises = listOf(
            ExerciseEntity("c1", "مثلث حروف", null, "homework", true, null, "child,teacher",
                15, null, null, null, null, null, "حروف", "توجه", "", "1405-01-01", "1405-01-01")
        ),
        protocols = listOf(
            ProtocolEntity("p1", "پروتکل توجه", "ارتقای توجه", false, "own", "", "", false, 1, null, "", "", "", "1405-01-01", "1405-01-01")
        ),
        steps = listOf(ProtocolStepEntity("p1:0", "p1", "c1", 0, null, "۲×۱۰ دقیقه", null)),
        caseEvents = listOf(CaseEventEntity("ev1", "st1", "", "intake", "پذیرش", "1405-01-01")),
        gameSessions = listOf(
            GameSessionEntity("g1", "st1", "schulte_5x5", 120000L, 2, 88, "good", "عملکرد خوب", "1405-01-01", "1405-01-01")
        ),
        dailyChecks = listOf(DailyCheckEntity("d1", "st1", "1405-09-24", "sleep", 2, "normal", 1765850000000L, "1405-01-01")),
        exportedAt = "1405-09-24"
    )

    @Test
    fun `backup roundtrip preserves every table`() {
        val json = Backup.serialize(bundle())
        val parsed = Backup.parse(json)
        val b = parsed.bundle
        assertTrue(parsed.warnings.isEmpty())
        assertEquals(1, b!!.students.size)
        assertEquals("p1,p2", b.students[0].protocolIds)
        assertEquals(1, b.appointments.size)
        assertEquals(1, b.exercises.size)
        assertEquals("own", b.exercises[0].origin) // ستون تازهٔ کتابخانه هم پشتیبان می‌شود
        assertEquals(1, b.protocols.size)
        assertEquals("۲×۱۰ دقیقه", b.protocolSteps[0].dosage)
        assertEquals(1, b.caseEvents.size)
        assertEquals(88, b.gameSessions[0].score)
        assertEquals(1, b.dailyChecks.size)
        assertEquals("درمانگر نمونه", b.owner!!.fullName)
    }

    @Test
    fun `describe shows record counts in persian digits`() {
        val text = Backup.describe(bundle())
        assertTrue(text.contains(Jalali.faDigits(1) + " مراجع"))
        assertTrue(text.contains("پروتکل"))
    }

    @Test
    fun `parse returns warning on broken backup`() {
        val r = Backup.parse("بازهم JSON نیست")
        assertEquals(null, r.bundle)
        assertTrue(r.warnings.first().contains("پشتیبان نامعتبر"))
    }

    @Test
    fun `empty backup warns instead of restoring nothing silently`() {
        val empty = Backup.BackupBundle(exportedAt = "1405-09-24")
        val r = Backup.parse(Backup.serialize(empty))
        assertTrue(r.warnings.any { it.contains("هیچ محتوایی") })
    }
}
