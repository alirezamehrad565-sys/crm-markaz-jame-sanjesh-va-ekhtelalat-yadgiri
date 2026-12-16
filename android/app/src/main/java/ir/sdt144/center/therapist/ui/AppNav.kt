package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import ir.sdt144.center.therapist.AppContainer

/**
 * ناوبری هفت‌تبی (تقویم‌محور): امروز / تقویم / مراجع / بازی / تمرین / ارزیابی / آمار.
 */
data class Tab(val route: String, val label: String)

val TABS = listOf(
    Tab("today", "امروز"),
    Tab("calendar", "تقویم"),
    Tab("students", "مراجع"),
    Tab("games", "بازی"),
    Tab("exercises", "کتابخانه"),
    Tab("assessment", "ارزیابی"),
    Tab("stats", "آمار")
)

@Composable
fun AppNav(container: AppContainer) {
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route ?: "today"

    Scaffold(
        bottomBar = {
            NavigationBar {
                TABS.forEach { tab ->
                    NavigationBarItem(
                        selected = currentRoute == tab.route,
                        onClick = {
                            navController.navigate(tab.route) {
                                popUpTo("today") { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        label = { Text(tab.label) },
                        icon = {}
                    )
                }
            }
        }
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = "today",
            modifier = Modifier.padding(padding)
        ) {
            composable("today") { TodayScreen(container) }
            composable("calendar") { CalendarScreen(container) }
            composable("students") { StudentsScreen(container) }
            composable("games") { GamesScreen(container) }
            composable("exercises") { LibraryScreen(container) }
            composable("assessment") { AssessmentScreen(container) }
            composable("stats") { StatsScreen(container) }
        }
    }
}
