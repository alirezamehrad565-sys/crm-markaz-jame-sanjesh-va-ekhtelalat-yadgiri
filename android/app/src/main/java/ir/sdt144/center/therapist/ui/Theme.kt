package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.material3.Typography
import ir.sdt144.center.therapist.R

/**
 * پالت MC-1 مرکز (Medical Blue) — هم‌قرارداد با سندهای طراحی و وب مرکز.
 * فونت وزیرمتن (OFL، rastikerdar/vazirmatn) در res/font — مرحلهٔ ۳ رودمپ (دوام UI).
 */
object Palette {
    val Primary = Color(0xFF1A5276)
    val Accent = Color(0xFF2E86C1)
    val SurfaceTint = Color(0xFFF5F8FC)
}

private val LightColors = lightColorScheme(
    primary = Palette.Primary,
    secondary = Palette.Accent,
    surfaceVariant = Palette.SurfaceTint
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF7FB3D5),
    secondary = Palette.Accent
)

/** خانوادهٔ وزیرمتن — وزن‌های میانی روی نسخهٔ Regular می‌نشینند */
val Vazirmatn = FontFamily(
    Font(R.font.vazirmatn_regular, FontWeight.Normal),
    Font(R.font.vazirmatn_regular, FontWeight.Medium),
    Font(R.font.vazirmatn_regular, FontWeight.SemiBold),
    Font(R.font.vazirmatn_bold, FontWeight.Bold)
)

/** Typography پیش‌فرض M3 با فونت وزیرمتن روی همهٔ ۱۵ سبک */
private fun faTypography(): Typography = Typography().let { t ->
    Typography(
        displayLarge = t.displayLarge.copy(fontFamily = Vazirmatn),
        displayMedium = t.displayMedium.copy(fontFamily = Vazirmatn),
        displaySmall = t.displaySmall.copy(fontFamily = Vazirmatn),
        headlineLarge = t.headlineLarge.copy(fontFamily = Vazirmatn),
        headlineMedium = t.headlineMedium.copy(fontFamily = Vazirmatn),
        headlineSmall = t.headlineSmall.copy(fontFamily = Vazirmatn),
        titleLarge = t.titleLarge.copy(fontFamily = Vazirmatn),
        titleMedium = t.titleMedium.copy(fontFamily = Vazirmatn),
        titleSmall = t.titleSmall.copy(fontFamily = Vazirmatn),
        bodyLarge = t.bodyLarge.copy(fontFamily = Vazirmatn),
        bodyMedium = t.bodyMedium.copy(fontFamily = Vazirmatn),
        bodySmall = t.bodySmall.copy(fontFamily = Vazirmatn),
        labelLarge = t.labelLarge.copy(fontFamily = Vazirmatn),
        labelMedium = t.labelMedium.copy(fontFamily = Vazirmatn),
        labelSmall = t.labelSmall.copy(fontFamily = Vazirmatn)
    )
}

private val AppTypography = faTypography()

@Composable
fun TherapistTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (isSystemInDarkTheme()) DarkColors else LightColors,
        typography = AppTypography,
        content = content
    )
}
