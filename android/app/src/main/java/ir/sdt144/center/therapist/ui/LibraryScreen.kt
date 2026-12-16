package ir.sdt144.center.therapist.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.sdt144.center.therapist.AppContainer
import ir.sdt144.center.therapist.core.ContentExchange
import ir.sdt144.center.therapist.core.Exercises
import ir.sdt144.center.therapist.core.Jalali
import ir.sdt144.center.therapist.core.Library
import ir.sdt144.center.therapist.core.Protocol
import ir.sdt144.center.therapist.data.ExerciseEntity
import ir.sdt144.center.therapist.data.ImportBundleEntity
import ir.sdt144.center.therapist.data.ContentFeedbackEntity
import ir.sdt144.center.therapist.data.toCardDto
import ir.sdt144.center.therapist.data.toExerciseEntity
import ir.sdt144.center.therapist.data.toProtocolDto
import ir.sdt144.center.therapist.data.toProtocolEntity
import ir.sdt144.center.therapist.data.toStepEntities
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

/**
 * صفحهٔ «کتابخانه» — یک مرجع واحد برای کارت و پروتکل (برندهٔ مسابقهٔ طراحی موج کتابخانه).
 * کل چرخهٔ دیاگرام صاحب کار از همین صفحه: ساخت → ترکیب پروتکل → انتشار (شخصی/شبکه) →
 * دریافت بسته → متناسب‌سازی → استفاده → بازخورد به تولیدکننده.
 */

private sealed interface LibMode {
    data object List : LibMode
    data class ProtocolEditor(val protocolId: String?) : LibMode
}

private fun originOf(raw: String): Library.Origin =
    Library.Origin.entries.firstOrNull { it.name.lowercase() == raw } ?: Library.Origin.OWN

private fun nowIso(): String = Instant.now().toString()

@Composable
fun LibraryScreen(container: AppContainer) {
    val scope = rememberCoroutineScope()
    val cards by container.db.exerciseDao().observeAll().collectAsState(initial = emptyList())
    val protocols by container.db.protocolDao().observeAll().collectAsState(initial = emptyList())
    val allSteps by container.db.protocolDao().observeAllSteps().collectAsState(initial = emptyList())

    var q by remember { mutableStateOf("") }
    var originFilter by remember { mutableStateOf<Library.Origin?>(null) }
    var lifecycleFilter by remember { mutableStateOf<Library.Lifecycle?>(null) }
    var formatFilter by remember { mutableStateOf<Exercises.Format?>(null) }
    var fabMenu by remember { mutableStateOf(false) }
    var exchangeMenu by remember { mutableStateOf(false) }
    var mode by remember { mutableStateOf<LibMode>(LibMode.List) }
    var detailKey by remember { mutableStateOf<String?>(null) }          // "c:<id>" | "p:<id>"
    var cardEditorFor by remember { mutableStateOf<ExerciseEntity?>(null) } // null با openNew=true یعنی تازه
    var cardEditorNew by remember { mutableStateOf(false) }
    var shareJson by remember { mutableStateOf<String?>(null) }
    var shareSummary by remember { mutableStateOf("") }
    var sharePrivacy by remember { mutableStateOf<List<String>>(emptyList()) }
    var importOpen by remember { mutableStateOf(false) }
    var feedbackFor by remember { mutableStateOf<String?>(null) }
    var deleteAsk by remember { mutableStateOf<String?>(null) }
    var toast by remember { mutableStateOf<String?>(null) }

    val cardItems = cards.filter { !it.archived }.map { e ->
        Library.Item(
            key = "c:" + e.id, id = e.id, isProtocol = false, title = e.title,
            subtitleFa = Exercises.Format.of(e.format)?.fa ?: e.format,
            origin = originOf(e.origin), published = e.published, version = 1,
            sourceOrigin = e.sourceOrigin,
            format = Exercises.Format.of(e.format),
            searchText = e.title + " " + (e.description ?: "") + " " + e.tagList().joinToString(" "),
            updatedAt = e.updatedAt
        )
    }
    val protocolItems = protocols.filter { !it.archived }.map { p ->
        Library.Item(
            key = "p:" + p.id, id = p.id, isProtocol = true, title = p.title,
            subtitleFa = Jalali.faDigits(allSteps.count { it.protocolId == p.id }) + " گام",
            origin = originOf(p.origin), published = p.published, version = p.version,
            sourceOrigin = p.sourceOrigin, format = null,
            searchText = p.title + " " + (p.goal ?: "") + " " + p.tagList().joinToString(" "),
            updatedAt = p.updatedAt
        )
    }
    val counters = Library.counters(cardItems + protocolItems)
    val result = Library.mergeAndFilter(cardItems, protocolItems, Library.Filters(
        q = q, origin = originFilter, lifecycle = lifecycleFilter,
        protocolOnly = null, format = formatFilter,
        sort = Exercises.Sort.NEWEST
    ))

    when (val m = mode) {
        is LibMode.ProtocolEditor -> ProtocolEditorScreen(container, m.protocolId) { mode = LibMode.List }
        LibMode.List -> Column(Modifier.fillMaxSize().padding(12.dp)) {
            Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                Text("کتابخانه (" + Jalali.faDigits(counters.all) + " محتوا)", style = MaterialTheme.typography.titleLarge)
                Row {
                    OutlinedButton(onClick = { exchangeMenu = true }) { Text("تبادل") }
                    DropdownMenu(expanded = exchangeMenu, onDismissRequest = { exchangeMenu = false }) {
                        DropdownMenuItem(
                            text = { Text("بستهٔ اشتراک (خروجی)") },
                            onClick = {
                                exchangeMenu = false
                                scope.launch {
                                    val ownCards = cards.filter { it.origin == "own" && it.published && !it.archived }.map { it.toCardDto() }
                                    val ownProtocols = protocols.filter { it.origin == "own" && it.published }.map { p ->
                                        p.toProtocolDto(container.db.protocolDao().getSteps(p.id)) { cid ->
                                            cards.firstOrNull { it.id == cid }?.toCardDto()?.sourceId ?: cid
                                        }
                                    }
                                    val drafts = container.db.contentFeedbackDao().drafts()
                                    val owner = container.db.ownerDao().get()
                                    val bundle = ContentExchange.buildOutBundle(
                                        label = (owner?.clinicName ?: "") + " — " + (owner?.fullName ?: "درمانگر"),
                                        cards = ownCards, protocols = ownProtocols,
                                        feedbacks = drafts.map {
                                            ContentExchange.FeedbackMsg(it.targetSourceId, it.targetKind, it.rating, it.experience, it.suggestion)
                                        },
                                        exportedAt = nowIso()
                                    )
                                    val json = ContentExchange.serialize(bundle)
                                    shareSummary = Jalali.faDigits(ownCards.size) + " کارت · " + Jalali.faDigits(ownProtocols.size) + " پروتکل" +
                                        (if (drafts.isNotEmpty()) " · " + Jalali.faDigits(drafts.size) + " بازخورد پیوست" else "")
                                    sharePrivacy = ContentExchange.privacyScan(json)
                                    shareJson = json
                                }
                            }
                        )
                        DropdownMenuItem(text = { Text("دریافت بسته") }, onClick = { exchangeMenu = false; importOpen = true })
                    }
                }
            }
            Spacer(Modifier.height(6.dp))
            OutlinedTextField(value = q, onValueChange = { q = it }, label = { Text("جست‌وجو در همهٔ محتوا") }, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(selected = originFilter == null, onClick = { originFilter = null; lifecycleFilter = null }, label = { Text("همه " + counters.all) })
                FilterChip(selected = originFilter == Library.Origin.OWN, onClick = { originFilter = Library.Origin.OWN; lifecycleFilter = null }, label = { Text("خودم " + counters.own) })
                FilterChip(selected = originFilter == Library.Origin.RECEIVED, onClick = { originFilter = Library.Origin.RECEIVED; lifecycleFilter = null }, label = { Text("دریافتی " + counters.received) })
                FilterChip(selected = originFilter == Library.Origin.NETWORK_PICK, onClick = { originFilter = Library.Origin.NETWORK_PICK; lifecycleFilter = null }, label = { Text("منتخب " + counters.networkPick) })
            }
            if (originFilter == Library.Origin.OWN) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(selected = lifecycleFilter == null, onClick = { lifecycleFilter = null }, label = { Text("همه") })
                    FilterChip(selected = lifecycleFilter == Library.Lifecycle.DRAFT, onClick = { lifecycleFilter = Library.Lifecycle.DRAFT }, label = { Text("پیش‌نویس " + counters.drafts) })
                    FilterChip(selected = lifecycleFilter == Library.Lifecycle.PUBLISHED, onClick = { lifecycleFilter = Library.Lifecycle.PUBLISHED }, label = { Text("منتشرشده " + counters.published) })
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 4.dp)) {
                FilterChip(selected = formatFilter == null, onClick = { formatFilter = null }, label = { Text("همه") })
                Exercises.Format.entries.forEach { f ->
                    FilterChip(selected = formatFilter == f, onClick = { formatFilter = if (formatFilter == f) null else f }, label = { Text(f.fa) })
                }
            }
            Spacer(Modifier.height(6.dp))
            LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(result.items, key = { it.key }) { it ->
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(10.dp)) {
                            Text(
                                (if (it.isProtocol) "پروتکل «" + it.title + "»" else it.title) +
                                    " · " + Library.lifecycleOf(it.origin, it.published).fa +
                                    (if (it.origin != Library.Origin.OWN && it.sourceOrigin.isNotBlank()) " · از " + it.sourceOrigin else ""),
                                style = MaterialTheme.typography.titleSmall
                            )
                            Text(
                                it.subtitleFa + (if (!it.isProtocol && it.origin != Library.Origin.OWN) " · نسخهٔ دریافتی" else "") +
                                    (if (it.isProtocol && it.version > 1) " · نسخهٔ " + Jalali.faDigits(it.version) else ""),
                                style = MaterialTheme.typography.bodySmall
                            )
                            TextButton(onClick = { detailKey = it.key }) { Text("جزئیات") }
                        }
                    }
                }
            }
            Row(modifier = Modifier.fillMaxWidth()) {
                Button(onClick = { fabMenu = true }, modifier = Modifier.fillMaxWidth()) { Text("＋ محتوای تازه") }
                DropdownMenu(expanded = fabMenu, onDismissRequest = { fabMenu = false }) {
                    DropdownMenuItem(text = { Text("کارت تازه") }, onClick = { fabMenu = false; cardEditorNew = true; cardEditorFor = null })
                    DropdownMenuItem(text = { Text("پروتکل تازه") }, onClick = { fabMenu = false; mode = LibMode.ProtocolEditor(null) })
                }
            }
            toast?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 4.dp))
            }
        }
    }

    // ── جزئیات ──
    detailKey?.let { key ->
        val card = if (key.startsWith("c:")) cards.firstOrNull { it.id == key.removePrefix("c:") } else null
        val protocol = if (key.startsWith("p:")) protocols.firstOrNull { it.id == key.removePrefix("p:") } else null
        val originRaw = card?.origin ?: protocol?.origin ?: "own"
        val titleRaw = card?.title ?: protocol?.title ?: ""
        val sourceRaw = card?.sourceOrigin ?: protocol?.sourceOrigin ?: ""
        val selfId = card?.id ?: protocol?.id ?: ""
        val publishedRaw = card?.published ?: protocol?.published ?: false
        var usages by remember(key) { mutableStateOf(0) }
        var steps by remember(key) { mutableStateOf<List<Protocol.StepRef>>(emptyList()) }
        LaunchedEffect(key) {
            if (card != null) usages = container.db.protocolDao().countCardUsages(card.id)
            if (protocol != null) {
                steps = container.db.protocolDao().getSteps(protocol.id)
                    .map { Protocol.StepRef(it.cardId, it.orderIndex, it.sessionNumber, it.dosage, it.note) }
            }
        }
        val entity = card ?: protocol
        if (entity != null) {
            AlertDialog(
                onDismissRequest = { detailKey = null },
                title = { Text(if (card != null) card.title else protocol!!.title) },
                text = {
                    Column(Modifier.verticalScroll(rememberScrollState())) {
                        if (card != null) {
                            card.description?.let { Text(it) }
                            card.method?.let { Text("روش: $it") }
                            card.executionNote?.let { Text("نکتهٔ اجرا: $it") }
                            Text(
                                "مخاطب: " + card.audienceList().mapNotNull { Exercises.Audience.of(it)?.fa }.joinToString("، ") +
                                    (card.durationMinutes?.let { " · مدت: " + Jalali.faDigits(it) + " دقیقه" } ?: "")
                            )
                            Text("در " + Jalali.faDigits(usages) + " پروتکل استفاده شده است.")
                        } else {
                            protocol?.goal?.let { Text("هدف: $it") }
                            protocol?.let { p ->
                                val titleOf: (String) -> String = { cid -> cards.firstOrNull { it.id == cid }?.title ?: "؟" }
                                Protocol.sessionPlan(steps, (steps.mapNotNull { it.sessionNumber }.maxOrNull() ?: 1).coerceAtLeast(1), titleOf)
                                    .forEach { (session, lines) ->
                                        Text("جلسهٔ " + Jalali.faDigits(session) + ": " + lines.joinToString(" + "), style = MaterialTheme.typography.bodySmall)
                                    }
                                Text("نسخهٔ " + Jalali.faDigits(p.version))
                            }
                        }
                        if (originOf(originRaw) != Library.Origin.OWN) {
                            Text("مبدأ: " + sourceRaw.ifBlank { "نامشخص" }, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                },
                confirmButton = {
                    Column {
                        Row {
                            if (card != null) TextButton(onClick = { cardEditorNew = false; cardEditorFor = card }) { Text("ویرایش") }
                            if (protocol != null) TextButton(onClick = { detailKey = null; mode = LibMode.ProtocolEditor(protocol.id) }) { Text("ویرایش") }
                            val life = Library.lifecycleOf(originOf(originRaw), publishedRaw)
                            if (life == Library.Lifecycle.DRAFT && originOf(originRaw) == Library.Origin.OWN) {
                                TextButton(onClick = {
                                    val now = nowIso()
                                    scope.launch {
                                        if (card != null) container.db.exerciseDao().upsert(card.copy(published = true, updatedAt = now))
                                        else container.db.protocolDao().upsert(protocol!!.copy(published = true, publishedAt = now, updatedAt = now))
                                        detailKey = null
                                    }
                                }) { Text("انتشار") }
                            }
                            if (life == Library.Lifecycle.PUBLISHED) {
                                TextButton(onClick = {
                                    val now = nowIso()
                                    scope.launch {
                                        if (card != null) container.db.exerciseDao().upsert(card.copy(published = false, updatedAt = now))
                                        else container.db.protocolDao().upsert(protocol!!.copy(published = false, updatedAt = now))
                                        detailKey = null
                                    }
                                }) { Text("لغو انتشار") }
                            }
                        }
                        if (originOf(originRaw) != Library.Origin.OWN) {
                            TextButton(onClick = {
                                // «افزودن به فضای کاری من» — fork با حفظ sourceId برای حلقهٔ بازخورد
                                val now = nowIso()
                                val newId = "own" + UUID.randomUUID().toString().take(8)
                                scope.launch {
                                    if (card != null) {
                                        container.db.exerciseDao().upsert(
                                            card.copy(id = newId, published = false, origin = "own", archived = false, updatedAt = now, createdAt = now)
                                        )
                                    } else {
                                        val src = protocol!!
                                        container.db.protocolDao().upsert(
                                            src.copy(id = newId, published = false, origin = "own", archived = false, updatedAt = now, createdAt = now)
                                        )
                                        container.db.protocolDao().insertSteps(
                                            container.db.protocolDao().getSteps(src.id).map {
                                                it.copy(id = newId + ":" + it.orderIndex, protocolId = newId)
                                            }
                                        )
                                    }
                                    detailKey = null
                                    toast = "به فضای کاری شما اضافه شد — حالا ویرایش و متناسب‌سازی کنید."
                                }
                            }) { Text("افزودن به فضای کاری من") }
                            TextButton(onClick = {
                                scope.launch {
                                    val now = nowIso()
                                    if (card != null) container.db.exerciseDao().upsert(
                                        card.copy(origin = if (card.origin == "network_pick") "received" else "network_pick", updatedAt = now)
                                    ) else container.db.protocolDao().upsert(
                                        protocol!!.copy(origin = if (protocol.origin == "network_pick") "received" else "network_pick", updatedAt = now)
                                    )
                                    detailKey = null
                                }
                            }) { Text(if (originOf(originRaw) == Library.Origin.NETWORK_PICK) "برداشتن ستاره" else "ستارهٔ منتخب شبکه") }
                            TextButton(onClick = { feedbackFor = selfId; detailKey = null }) { Text("ثبت تجربه") }
                            if (card != null) {
                                TextButton(onClick = {
                                    scope.launch {
                                        container.db.exerciseDao().setArchived(card.id, true, nowIso())
                                        detailKey = null
                                    }
                                }) { Text("مخفی") }
                            }
                        }
                        TextButton(onClick = { deleteAsk = selfId; detailKey = null }) { Text("حذف") }
                        TextButton(onClick = { detailKey = null }) { Text("بستن") }
                    }
                }
            )
        }
    }

    // ── ویرایشگر کارت ──
    if (cardEditorNew || cardEditorFor != null) {
        CardEditorDialog(
            initial = cardEditorFor,
            onDismiss = { cardEditorNew = false; cardEditorFor = null },
            onSave = { e ->
                cardEditorNew = false; cardEditorFor = null
                scope.launch {
                    container.db.exerciseDao().upsert(e)
                    toast = "کارت ذخیره شد."
                }
            }
        )
    }

    // ── بستهٔ اشتراک ──
    shareJson?.let { json ->
        ShareBundleDialog(
            json = json, summaryFa = shareSummary, privacyIssues = sharePrivacy,
            onSent = {
                scope.launch {
                    val now = nowIso()
                    container.db.contentFeedbackDao().drafts().forEach { container.db.contentFeedbackDao().setSent(it.id, now) }
                    shareJson = null
                    toast = "بستهٔ اشتراک فرستاده شد؛ بازخوردها وضعیت sent گرفتند."
                }
            },
            onDismiss = { shareJson = null }
        )
    }
    if (importOpen) {
        ImportBundleDialog(
            onDismiss = { importOpen = false },
            onApply = { parsed ->
                importOpen = false
                scope.launch {
                    val label = parsed.originLabel
                    val ownIds = cards.filter { it.origin == "own" }.map { it.sourceId.ifBlank { it.id } }.toSet() +
                        protocols.filter { it.origin == "own" }.map { it.sourceId.ifBlank { it.id } }.toSet()
                    val receivedCards = cards.filter { it.origin != "own" }.associate { it.sourceId.ifBlank { it.id } to it.updatedAt }
                    val receivedProtocols = protocols.filter { it.origin != "own" }.associate { it.sourceId.ifBlank { it.id } to it.updatedAt }
                    val plan = ContentExchange.applyIncoming(parsed, ownIds, receivedCards, receivedProtocols)
                    val now = nowIso()
                    val cardIdBySource = mutableMapOf<String, String>()
                    plan.updatedCards.forEach { dto ->
                        val local = cards.firstOrNull { it.origin != "own" && it.sourceId.ifBlank { it.id } == dto.sourceId }
                        if (local != null) {
                            container.db.exerciseDao().upsert(
                                local.copy(title = dto.title, description = dto.description, format = dto.format,
                                    audience = dto.audience.joinToString(","), durationMinutes = dto.durationMinutes,
                                    method = dto.method, materials = dto.materials, easier = dto.easier, harder = dto.harder,
                                    executionNote = dto.executionNote, tags = dto.tags.joinToString(","),
                                    focus = dto.focus.joinToString(","), updatedAt = dto.updatedAt)
                            )
                            cardIdBySource[dto.sourceId] = local.id
                        }
                    }
                    plan.newCards.forEach { dto ->
                        val id = ContentExchange.RCPT_PREFIX + UUID.randomUUID().toString().take(8)
                        container.db.exerciseDao().upsert(dto.toExerciseEntity(id, "received", label))
                        cardIdBySource[dto.sourceId] = id
                    }
                    plan.updatedProtocols.forEach { dto ->
                        val local = protocols.firstOrNull { it.origin != "own" && it.sourceId.ifBlank { it.id } == dto.sourceId }
                        if (local != null) {
                            container.db.protocolDao().upsert(
                                local.copy(title = dto.title, goal = dto.goal, version = dto.version, updatedAt = dto.updatedAt)
                            )
                            container.db.protocolDao().deleteSteps(local.id)
                            container.db.protocolDao().insertSteps(dto.toStepEntities(local.id, cardIdBySource))
                        }
                    }
                    plan.newProtocols.forEach { dto ->
                        val id = ContentExchange.RCPT_PREFIX + UUID.randomUUID().toString().take(8)
                        container.db.protocolDao().upsert(dto.toProtocolEntity(id, "received", label))
                        container.db.protocolDao().insertSteps(dto.toStepEntities(id, cardIdBySource))
                    }
                    container.db.importBundleDao().insert(
                        ImportBundleEntity(
                            id = UUID.randomUUID().toString().take(12), title = "بستهٔ دریافتی", originLabel = label,
                            kind = "peer", receivedAt = now,
                            itemCount = plan.newCards.size + plan.updatedCards.size + plan.newProtocols.size + plan.updatedProtocols.size,
                            note = null
                        )
                    )
                    ((plan.updatedCards.map { it.sourceId }) + (plan.updatedProtocols.map { it.sourceId })).forEach { srcId ->
                        container.db.contentFeedbackDao().resolveBySource(srcId, now)
                    }
                    toast = "دریافت کامل: " + Jalali.faDigits(plan.newCards.size + plan.newProtocols.size) + " تازه، " +
                        Jalali.faDigits(plan.updatedCards.size + plan.updatedProtocols.size) + " به‌روزرسانی، " +
                        Jalali.faDigits(plan.skippedOwn) + " خودی دست‌نخورده."
                }
            }
        )
    }

    // ── بازخورد ──
    feedbackFor?.let { fid ->
        val card = cards.firstOrNull { it.id == fid }
        val protocol = protocols.firstOrNull { it.id == fid }
        if (card != null || protocol != null) {
            val targetTitle = card?.title ?: protocol?.title ?: ""
            val targetSourceId = (card?.sourceId ?: protocol?.sourceId).orEmpty().ifBlank { fid }
            var rating by remember { mutableStateOf("") }
            var experience by remember { mutableStateOf("") }
            var suggestion by remember { mutableStateOf("") }
            var error by remember { mutableStateOf<String?>(null) }
            AlertDialog(
                onDismissRequest = { feedbackFor = null },
                title = { Text("ثبت تجربه — " + targetTitle) },
                text = {
                    Column {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            FilterChip(selected = rating == "useful", onClick = { rating = "useful" }, label = { Text("مفید") })
                            FilterChip(selected = rating == "needs_edit", onClick = { rating = "needs_edit" }, label = { Text("نیازمند اصلاح") })
                        }
                        OutlinedTextField(value = experience, onValueChange = { experience = it }, label = { Text("تجربهٔ اجرا (۲۰ نویسه) — بدون نام مراجع") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = suggestion, onValueChange = { suggestion = it }, label = { Text("پیشنهاد اصلاح") }, modifier = Modifier.fillMaxWidth())
                        error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                    }
                },
                confirmButton = {
                    Button(onClick = {
                        val issues = ContentExchange.validateFeedback(experience, rating)
                        if (issues.isNotEmpty()) error = issues.first()
                        else {
                            val now = nowIso()
                            scope.launch {
                                container.db.contentFeedbackDao().upsert(
                                    ContentFeedbackEntity(
                                        id = UUID.randomUUID().toString().take(12),
                                        targetKind = if (card != null) "card" else "protocol",
                                        targetId = fid,
                                        targetSourceId = targetSourceId,
                                        targetTitle = targetTitle,
                                        rating = rating, experience = experience.trim(),
                                        suggestion = suggestion.trim().ifBlank { null },
                                        status = "draft", sentAt = null, createdAt = now, updatedAt = now
                                    )
                                )
                                feedbackFor = null
                                toast = "تجربه ثبت شد — هنگام «بستهٔ اشتراک» به تولیدکننده می‌رسد."
                            }
                        }
                    }) { Text("ذخیره") }
                },
                dismissButton = { TextButton(onClick = { feedbackFor = null }) { Text("انصراف") } }
            )
        }
    }

    // ── حذف با هشدار وابستگی ──
    deleteAsk?.let { did ->
        val card = cards.firstOrNull { it.id == did }
        val protocol = protocols.firstOrNull { it.id == did }
        val deleteTitle = card?.title ?: protocol?.title ?: return@let
        AlertDialog(
            onDismissRequest = { deleteAsk = null },
            title = { Text("حذف «" + deleteTitle + "»؟") },
            text = {
                Column {
                    if (card != null) Text("این کارت در پروتکل‌های دیگر ممکن است استفاده شده باشد؛ گام‌های وابسته بی‌کارت می‌شوند.")
                    if (protocol != null) Text("گام‌های پروتکل هم حذف می‌شوند.")
                }
            },
            confirmButton = {
                Button(onClick = {
                    scope.launch {
                        if (card != null) container.db.exerciseDao().delete(card.id)
                        else container.db.protocolDao().let { it.deleteSteps(protocol!!.id); it.delete(protocol.id) }
                        deleteAsk = null
                    }
                }) { Text("حذف") }
            },
            dismissButton = { TextButton(onClick = { deleteAsk = null }) { Text("انصراف") } }
        )
    }
}
