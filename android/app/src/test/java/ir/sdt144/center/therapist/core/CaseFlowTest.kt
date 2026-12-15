package ir.sdt144.center.therapist.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** گردش پروندهٔ مراجع — حکم کارفرما ۱۴۰۵/۹/۲۴ (رودمپ نگاه درمانگر) */
class CaseFlowTest {

    @Test
    fun `forward jumps allowed from intake`() {
        assertEquals(
            listOf("screening", "assessment", "protocol", "followup", "closed"),
            CaseFlow.allowedTargets("intake")
        )
    }

    @Test
    fun `back only one step from protocol`() {
        val targets = CaseFlow.allowedTargets("protocol")
        assertTrue(targets.contains("assessment"))
        assertFalse(targets.contains("screening"))
        assertFalse(targets.contains("intake"))
        assertTrue(targets.contains("followup") && targets.contains("closed"))
    }

    @Test
    fun `closed only reopens to followup`() {
        assertEquals(listOf("followup"), CaseFlow.allowedTargets("closed"))
        assertFalse(CaseFlow.isAllowed("closed", "protocol"))
        assertTrue(CaseFlow.isAllowed("closed", "followup"))
    }

    @Test
    fun `isAllowed rules`() {
        assertTrue(CaseFlow.isAllowed("intake", "assessment"))
        assertFalse(CaseFlow.isAllowed("intake", "intake"))
        assertTrue(CaseFlow.isAllowed("followup", "protocol")) // یک مرحله عقب
        assertFalse(CaseFlow.isAllowed("followup", "screening")) // دو مرحله عقب ممنوع
    }

    @Test
    fun `all stages labeled and ordered`() {
        assertEquals(listOf("intake", "screening", "assessment", "protocol", "followup", "closed"), CaseFlow.ORDER)
        CaseFlow.STAGES.forEach { assertTrue(it.labelFa.isNotBlank() && it.hintFa.isNotBlank()) }
        assertEquals("پذیرش", CaseFlow.labelOf("intake"))
        assertEquals("پذیرش", CaseFlow.labelOf("unknown-key")) // fallback امن
    }
}
