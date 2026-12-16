package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Schulte
import ir.sdt144.center.therapist.data.GameSessionEntity
import ir.sdt144.center.therapist.data.StudentEntity
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

/**
 * ماژول بازی آفلاین (رودمپ از نگاه درمانگر — ۱۴۰۵/۹/۲۴): شولته ۵×۵ با منطق core/Schulte.kt.
 * ۱۰۰٪ روی دستگاه — بدون شبکه؛ نتیجه در game_sessions ذخیره می‌شود و تحلیل لایهٔ ساده
 * (status_kind + headline_fa) با قرارداد موتور تحلیل بازی مرکز هم‌قرانداد است.
 */
@Composable
fun GamesScreen(container: AppContainer) {
    val students by container.db.studentDao().observeAll().collectAsState(initial = emptyList())
    val sessions by container.db.gameSessionDao().observeRecent().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()

    var playing by remember { mutableStateOf(false) }
    var done by remember { mutableStateOf<Schulte.Headline?>(null) }
    var grid by remember { mutableStateOf(Schulte.newGrid()) }
    var nextExpected by remember { mutableStateOf(1) }
    var errorCount by remember { mutableStateOf(0) }
    var startedMs by remember { mutableStateOf(0L) }
    var pickedStudent by remember { mutableStateOf<StudentEntity?>(null) }
    var mySessions by remember(pickedStudent?.id) { mutableStateOf<List<GameSessionEntity>>(emptyList()) }
    LaunchedEffect(pickedStudent?.id) {
        val sid = pickedStudent?.id
        if (sid != null) {
            container.db.gameSessionDao().byStudent(sid).collect { mySessions = it }
        }
    }
    var lastScore by remember { mutableStateOf(0) }

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Text("ماژول بازی — شولته ۵×۵", style = MaterialTheme.typography.titleLarge)
        Text(
            "عددها را به ترتیب ۱ تا ${Jalali.faDigits(Schulte.GRID_N)} لم کنید؛ همه‌چیز آفلاین روی دستگاه ذخیره می‌شود.",
            style = MaterialTheme.typography.bodySmall
        )
        Spacer(Modifier.height(8.dp))

        if (!playing && done == null) {
            Text("پروندهٔ مراجع (اختیاری):", style = MaterialTheme.typography.labelMedium)
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                OutlinedButton(onClick = { pickedStudent = null }) {
                    Text(if (pickedStudent == null) "✓ بدون پرونده" else "بدون پرونده")
                }
                students.forEach { st ->
                    OutlinedButton(onClick = { pickedStudent = st }) {
                        Text((if (pickedStudent?.id == st.id) "✓ " else "") + Exercises.truncateLabel(st.fullName, 10))
                    }
                }
            }
            pickedStudent?.let { st ->
                val scores = mySessions.map { it.score }
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(10.dp)) {
                        Text("رکورد «" + st.fullName + "»", style = MaterialTheme.typography.labelMedium)
                        Text(
                            "بهترین امتیاز: " + (Schulte.bestOf(scores)?.let { Jalali.faDigits(it) } ?: "—") +
                                " · جلسات: " + Jalali.faDigits(scores.size) +
                                " · روند: " + Schulte.trendLabel(scores),
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
            }
            Spacer(Modifier.height(8.dp))
            Button(
                onClick = {
                    grid = Schulte.newGrid()
                    nextExpected = 1
                    errorCount = 0
                    startedMs = System.currentTimeMillis()
                    done = null
                    playing = true
                },
                modifier = Modifier.fillMaxWidth()
            ) { Text("شروع بازی") }
        }

        if (playing) {
            val ticker by produceState(0L) {
                while (true) {
                    delay(500)
                    value = System.currentTimeMillis() - startedMs
                }
            }
            Text(
                "هدف: ${Jalali.faDigits(nextExpected)} · خطا: ${Jalali.faDigits(errorCount)} · زمان: ${Jalali.faDigits(ticker / 1000)} ثانیه",
                style = MaterialTheme.typography.titleMedium
            )
            Spacer(Modifier.height(4.dp))
            OutlinedButton(onClick = { playing = false; done = null }, modifier = Modifier.fillMaxWidth()) { Text("لغو بازی") }
            Spacer(Modifier.height(8.dp))
            LazyVerticalGrid(
                columns = GridCells.Fixed(5),
                verticalArrangement = Arrangement.spacedBy(6.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(grid, key = { it }) { n ->
                    OutlinedButton(
                        onClick = {
                            if (n == nextExpected) {
                                if (n == Schulte.GRID_N) {
                                    val total = System.currentTimeMillis() - startedMs
                                    val headline = Schulte.headline(total, errorCount)
                                    val score = Schulte.score(total, errorCount)
                                    lastScore = score
                                    playing = false
                                    done = headline
                                    scope.launch {
                                        container.db.gameSessionDao().insert(
                                            GameSessionEntity(
                                                id = UUID.randomUUID().toString().take(12),
                                                studentId = pickedStudent?.id ?: "",
                                                gameKey = Schulte.GAME_KEY,
                                                durationMs = total,
                                                errorCount = errorCount,
                                                score = score,
                                                statusKind = headline.statusKind,
                                                headlineFa = headline.headlineFa,
                                                startedAt = Instant.ofEpochMilli(startedMs).toString(),
                                                endedAt = Instant.now().toString()
                                            )
                                        )
                                    }
                                } else {
                                    nextExpected = n + 1
                                }
                            } else {
                                errorCount++
                            }
                        },
                        modifier = Modifier.aspectRatio(1f).border(
                            BorderStroke(1.dp, if (n == nextExpected) MaterialTheme.colorScheme.primary else Color.Transparent)
                        )
                    ) { Text(Jalali.faDigits(n), style = MaterialTheme.typography.titleMedium) }
                }
            }
        }

        done?.let { h ->
            Spacer(Modifier.height(8.dp))
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp)) {
                    Text("پایان بازی", style = MaterialTheme.typography.labelMedium)
                    Text(h.headlineFa, style = MaterialTheme.typography.titleMedium)
                    Text(
                        "امتیاز: ${Jalali.faDigits(lastScore)} · خطا: ${Jalali.faDigits(errorCount)}",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Text("حالت تحلیل: " + h.statusKind, style = MaterialTheme.typography.labelSmall)
                }
            }
            Spacer(Modifier.height(8.dp))
            Button(onClick = { done = null }, modifier = Modifier.fillMaxWidth()) { Text("بازی تازه") }
        }

        Spacer(Modifier.height(12.dp))
        Text("آخرین جلسات (${Jalali.faDigits(sessions.size)})", style = MaterialTheme.typography.titleMedium)
        if (sessions.isEmpty()) {
            Text("هنوز جلسه‌ای ثبت نشده — اولین بازی را شروع کنید.", style = MaterialTheme.typography.bodySmall)
        }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(sessions, key = { it.id }) { s ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(10.dp)) {
                        val studentLabel = students.firstOrNull { it.id == s.studentId }?.fullName ?: "بدون پرونده"
                        Text(studentLabel + " · امتیاز " + Jalali.faDigits(s.score), style = MaterialTheme.typography.bodyMedium)
                        Text(s.headlineFa, style = MaterialTheme.typography.labelSmall)
                        val g = runCatching {
                            val d = Instant.parse(s.endedAt).plusMillis(Jalali.TEHRAN_OFFSET_MS).atOffset(java.time.ZoneOffset.UTC)
                            Jalali.jalaliFullLabel(d.year, d.monthValue, d.dayOfMonth)
                        }.getOrDefault("")
                        Text(
                            g + " · " + Jalali.faDigits(s.durationMs / 1000) + " ثانیه · خطا " + Jalali.faDigits(s.errorCount),
                            style = MaterialTheme.typography.labelSmall
                        )
                    }
                }
            }
        }
    }
}
