package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Test

/** منطق مسابقهٔ شخصی شولته — رکورد و روند (بازطراحی مرحلهٔ ۳) */
class SchulteCompetitionTest {

    @Test
    fun `bestOf picks max or null`() {
        assertEquals(null, Schulte.bestOf(emptyList()))
        assertEquals(90, Schulte.bestOf(listOf(50, 90, 70)))
    }

    @Test
    fun `trend under-sampled below four sessions`() {
        assertEquals("کم‌نمونه", Schulte.trendLabel(emptyList()))
        assertEquals("کم‌نمونه", Schulte.trendLabel(listOf(1, 2, 3)))
    }

    @Test
    fun `trend improving when recent clearly higher`() {
        // اخیر (90+85+88)/3=87.7 در برابر (50+52)/2=51
        assertEquals("رو به بهبود", Schulte.trendLabel(listOf(90, 85, 88, 50, 52)))
    }

    @Test
    fun `trend declining when recent clearly lower`() {
        // اخیر (40+45+42)/3=42.3 در برابر (90+92)/2=91
        assertEquals("رو به افت", Schulte.trendLabel(listOf(40, 45, 42, 90, 92)))
    }

    @Test
    fun `trend stable inside band`() {
        assertEquals("ثابت", Schulte.trendLabel(listOf(60, 61, 59, 60, 61, 59)))
    }
}
