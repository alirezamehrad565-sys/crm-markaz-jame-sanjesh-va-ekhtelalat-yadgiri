package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/**
 * پالت MC-1 مرکز (Medical Blue) — هم‌قرارداد با سندهای طراحی و وب مرکز.
 * فونت: پس از افزودن TTF وزیرمتن به res/font، Type آن را اینجا معرفی کنید (README بخش فونت).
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

@Composable
fun TherapistTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (isSystemInDarkTheme()) DarkColors else LightColors,
        content = content
    )
}
