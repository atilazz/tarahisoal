package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddTask
import androidx.compose.material.icons.rounded.ArrowDropDown
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.ExamDetail
import com.blpsoftar.tarahsoal.data.ExamSummary
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_GRADES
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.formatJalaliDateTime
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.BuildingCubeLoader
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.components.LazyLoadCubeFooter
import com.blpsoftar.tarahsoal.ui.components.LtrCodeBlockView
import com.blpsoftar.tarahsoal.ui.components.NativeInlineTableView
import com.blpsoftar.tarahsoal.ui.components.NetworkImageBox
import com.blpsoftar.tarahsoal.ui.components.ParsedInlineTable
import com.blpsoftar.tarahsoal.ui.components.RichFormattedText
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.LocalAppPalette
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch

private data class BankEntry(
    val exam: ExamSummary,
    val isPersonal: Boolean
)

private fun sortExamsNewestFirst(list: List<ExamSummary>): List<ExamSummary> =
    list.sortedByDescending { it.updatedAt.orEmpty().ifBlank { it.examDate.ifBlank { it.id } } }

@Composable
fun PublicBankScreen(
    repository: TarrahRepository,
    baseUrl: String = ApiConfig.DEFAULT_BASE_URL,
    onClonedExam: (String) -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val palette = LocalAppPalette.current
    val listState = rememberLazyListState()

    var siteExams by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var myExams by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var search by remember { mutableStateOf("") }
    var selectedGrade by remember { mutableStateOf("") } // "" = all grades
    var sourceFilter by remember { mutableIntStateOf(0) } // 0=all, 1=site, 2=personal
    var loading by remember { mutableStateOf(true) }
    var fromCache by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    var visibleCount by remember { mutableIntStateOf(12) }
    var loadingMore by remember { mutableStateOf(false) }

    var previewExamEntry by remember { mutableStateOf<BankEntry?>(null) }
    var addWholeSourceEntry by remember { mutableStateOf<BankEntry?>(null) }
    var busyWholeAdd by remember { mutableStateOf(false) }

    val allGradeLabel = s.allGrades
    val gradeOptions = remember(allGradeLabel) {
        val unique = (listOf("دهم", "یازدهم", "دوازدهم", "نهم", "هشتم", "هفتم") + OFFICIAL_EXAM_GRADES).distinct()
        listOf(allGradeLabel) + unique
    }

    fun load() {
        loading = true
        errorMsg = null
        scope.launch {
            val bankRes = repository.publicBankCached(query = search, grade = selectedGrade)
            val mineRes = repository.listExamsCached()
            loading = false
            siteExams = bankRes.data
            myExams = sortExamsNewestFirst(mineRes.data)
            fromCache = bankRes.fromCache && mineRes.fromCache
            if (bankRes.data.isEmpty() && mineRes.data.isEmpty() && bankRes.error != null) {
                errorMsg = bankRes.error
            }
        }
    }

    LaunchedEffect(selectedGrade) { load() }

    // Merge Site public bank + User's personal exams with clean single source label
    val mergedEntries = remember(siteExams, myExams, search, selectedGrade, sourceFilter) {
        val q = search.trim().lowercase()
        val g = selectedGrade.trim()
        val myIds = myExams.map { it.id }.toSet()

        val personalList = myExams.map { BankEntry(it, isPersonal = true) }
        val publicList = siteExams
            .filterNot { it.id in myIds }
            .map { BankEntry(it, isPersonal = false) }

        val combined = when (sourceFilter) {
            1 -> publicList
            2 -> personalList
            else -> personalList + publicList
        }

        combined.filter { entry ->
            val ex = entry.exam
            val gradeOk = g.isEmpty() || ex.examGrade == g || ex.gradeLevel == g
            val searchOk = q.isEmpty() || "${ex.title} ${ex.courseName} ${ex.gradeLevel} ${ex.examGrade} ${ex.examTerm} ${ex.publisherName.orEmpty()}".lowercase().contains(q)
            gradeOk && searchOk
        }.sortedWith(
            compareByDescending<BankEntry> { it.exam.updatedAt.orEmpty().ifBlank { it.exam.examDate.ifBlank { it.exam.id } } }
        )
    }

    LaunchedEffect(search, selectedGrade, sourceFilter, mergedEntries.size) {
        visibleCount = 12
    }

    val visibleEntries = remember(mergedEntries, visibleCount) {
        mergedEntries.take(visibleCount.coerceAtMost(mergedEntries.size))
    }
    val hasMore = visibleEntries.size < mergedEntries.size

    LaunchedEffect(listState, hasMore, mergedEntries.size) {
        snapshotFlow {
            val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            val total = listState.layoutInfo.totalItemsCount
            last >= (total - 3).coerceAtLeast(0) && total > 0
        }.distinctUntilChanged().collect { nearEnd ->
            if (nearEnd && hasMore && !loadingMore && !loading) {
                loadingMore = true
                delay(180L)
                visibleCount = (visibleCount + 12).coerceAtMost(mergedEntries.size)
                loadingMore = false
            }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item {
                    AnimatedEntrance {
                        EduHeroBanner(
                            title = s.bankTitle,
                            subtitle = "مرور آزمون‌های سایت و شخصی • انتخاب تکی یا افزودن یکجای کل آزمون",
                            badgeText = "${toPersianDigits("${mergedEntries.size}")} آزمون"
                        )
                    }
                }
                if (fromCache) {
                    item {
                        Surface(shape = RoundedCornerShape(14.dp), color = EduColors.Terracotta.copy(alpha = 0.12f)) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(10.dp),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                                Text("حالت آفلاین: نمایش آخرین لیست ذخیره‌شده بانک سوال", style = MaterialTheme.typography.labelSmall, color = EduColors.Terracotta)
                            }
                        }
                    }
                }

                // Search bar
                item {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = search,
                            onValueChange = { search = it },
                            placeholder = { Text(s.search) },
                            leadingIcon = { Icon(Icons.Rounded.Search, null) },
                            singleLine = true,
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.weight(1f)
                        )
                        Button(
                            onClick = { load() },
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.height(54.dp)
                        ) {
                            Text(s.search)
                        }
                    }
                }

                // Full-width Grade Dropdown (ALL grades visible clearly without horizontal clipping)
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        TarahDropdownField(
                            label = "انتخاب پایه تحصیلی",
                            value = selectedGrade.ifBlank { allGradeLabel },
                            options = gradeOptions,
                            onSelect = { chosen ->
                                selectedGrade = if (chosen == allGradeLabel) "" else chosen
                            }
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf(
                                0 to "همه (${toPersianDigits("${myExams.size + siteExams.count { it.id !in myExams.map { m -> m.id }.toSet() }}")})",
                                1 to "بانک سایت",
                                2 to "بانک شخصی (${toPersianDigits("${myExams.size}")})"
                            ).forEach { (idx, label) ->
                                FilterChip(
                                    selected = sourceFilter == idx,
                                    onClick = { sourceFilter = idx },
                                    label = { Text(label, style = MaterialTheme.typography.labelSmall, maxLines = 1) },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }

                when {
                    loading -> item { EduLoadingBox("در حال بارگذاری بانک سوالات...") }
                    errorMsg != null -> item {
                        EduEmptyState(
                            icon = Icons.Rounded.LibraryBooks,
                            message = errorMsg!!,
                            actionLabel = s.retry,
                            onAction = { load() }
                        )
                    }
                    mergedEntries.isEmpty() -> item {
                        EduEmptyState(
                            icon = Icons.Rounded.LibraryBooks,
                            message = s.empty
                        )
                    }
                    else -> {
                        items(visibleEntries, key = { "${if (it.isPersonal) "p" else "s"}_${it.exam.id}" }) { entry ->
                            val exam = entry.exam
                            val sourceBadgeText = if (entry.isPersonal) "بانک سوالات شخصی" else "بانک سوالات سایت"
                            val sourceBadgeColor = if (entry.isPersonal) palette.secondary else palette.primary
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { previewExamEntry = entry },
                                shape = RoundedCornerShape(20.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                            ) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    // Clean single source badge row
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        EduTagBadge(
                                            text = sourceBadgeText,
                                            containerColor = sourceBadgeColor.copy(alpha = 0.13f),
                                            contentColor = sourceBadgeColor
                                        )
                                        Text(
                                            text = "${toPersianDigits(exam.questionCount.toString())} ${s.questionsUnit}",
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = EduColors.MintAccent
                                        )
                                    }

                                    Text(
                                        text = exam.title,
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )

                                    val meta = listOf(
                                        exam.courseName,
                                        exam.examGrade.ifBlank { exam.gradeLevel },
                                        exam.examTerm,
                                        exam.examDate
                                    ).filter { it.isNotBlank() }.joinToString(" • ")
                                    if (meta.isNotBlank()) {
                                        Text(
                                            text = toPersianDigits(meta),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        OutlinedButton(
                                            onClick = { previewExamEntry = entry },
                                            shape = RoundedCornerShape(13.dp),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Icon(Icons.Rounded.Visibility, null, modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(5.dp))
                                            Text("انتخاب تکی", maxLines = 1, fontSize = 12.sp)
                                        }
                                        Button(
                                            onClick = { addWholeSourceEntry = entry },
                                            shape = RoundedCornerShape(13.dp),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(5.dp))
                                            Text("افزودن کل آزمون", maxLines = 1, fontSize = 12.sp)
                                        }
                                    }
                                }
                            }
                        }

                        if (hasMore) {
                            item(key = "bank_lazy_footer") {
                                LazyLoadCubeFooter(
                                    label = "در حال بارگذاری آزمون‌های بیشتر (${toPersianDigits("${visibleEntries.size}")} از ${toPersianDigits("${mergedEntries.size}")})..."
                                )
                            }
                        }
                    }
                }
            }

            if (busyWholeAdd) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(MaterialTheme.colorScheme.background.copy(alpha = 0.88f)),
                    contentAlignment = Alignment.Center
                ) {
                    BuildingCubeLoader(
                        label = "در حال افزودن کل سوالات آزمون...",
                        cubeSize = 84.dp,
                        textColor = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
        }
    }

    // Individual question picker dialog
    previewExamEntry?.let { entry ->
        PublicExamQuestionsPickerDialog(
            examSummary = entry.exam,
            isPersonalSource = entry.isPersonal,
            myExams = myExams,
            repository = repository,
            baseUrl = baseUrl,
            onDismiss = { previewExamEntry = null },
            onImported = { count, targetExamId ->
                previewExamEntry = null
                scope.launch {
                    snackbar.showSnackbar("${toPersianDigits(count.toString())} سوال با موفقیت به آزمون شما افزوده شد")
                }
                if (targetExamId != null) onClonedExam(targetExamId)
            }
        )
    }

    // One-tap "افزودن کل آزمون" target exam picker (searchable, newest-first, supports cloning as new exam too!)
    addWholeSourceEntry?.let { sourceEntry ->
        TargetExamPickerDialog(
            title = "افزودن کل «${sourceEntry.exam.title}» به...",
            exams = myExams,
            selectedId = null,
            allowCloneAsNew = !sourceEntry.isPersonal,
            onDismiss = { addWholeSourceEntry = null },
            onCloneAsNew = {
                addWholeSourceEntry = null
                busyWholeAdd = true
                scope.launch {
                    repository.clonePublicExam(sourceEntry.exam.id).onSuccess { newId ->
                        busyWholeAdd = false
                        snackbar.showSnackbar(s.clonedSuccess)
                        onClonedExam(newId)
                    }.onFailure { err ->
                        busyWholeAdd = false
                        snackbar.showSnackbar(err.message ?: "خطا در کپی آزمون")
                    }
                }
            },
            onSelect = { destExam ->
                addWholeSourceEntry = null
                busyWholeAdd = true
                scope.launch {
                    val detailRes = repository.getExamCached(sourceEntry.exam.id)
                    val questions = detailRes.data?.questions.orEmpty()
                    if (questions.isEmpty()) {
                        busyWholeAdd = false
                        snackbar.showSnackbar(detailRes.error ?: "این آزمون سوالی برای افزودن ندارد.")
                        return@launch
                    }
                    var added = 0
                    questions.forEachIndexed { idx, q ->
                        val cleanQ = q.copy(id = "q_${System.currentTimeMillis()}_${idx}")
                        if (repository.addQuestion(destExam.id, cleanQ).isSuccess) added++
                    }
                    busyWholeAdd = false
                    snackbar.showSnackbar("${toPersianDigits("$added")} سوال به «${destExam.title}» افزوده شد")
                    onClonedExam(destExam.id)
                }
            }
        )
    }
}

@Composable
private fun TargetExamPickerDialog(
    title: String,
    exams: List<ExamSummary>,
    selectedId: String?,
    allowCloneAsNew: Boolean = false,
    onDismiss: () -> Unit,
    onCloneAsNew: (() -> Unit)? = null,
    onSelect: (ExamSummary) -> Unit
) {
    var query by remember { mutableStateOf("") }
    var visibleCount by remember { mutableIntStateOf(20) }
    var loadingMore by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()

    val sortedFiltered = remember(exams, query) {
        val q = query.trim().lowercase()
        sortExamsNewestFirst(exams).filter { ex ->
            q.isEmpty() || "${ex.title} ${ex.courseName} ${ex.gradeLevel} ${ex.examGrade} ${ex.examDate}".lowercase().contains(q)
        }
    }
    LaunchedEffect(query, exams.size) { visibleCount = 20 }

    val visibleItems = remember(sortedFiltered, visibleCount) {
        sortedFiltered.take(visibleCount.coerceAtMost(sortedFiltered.size))
    }
    val hasMore = visibleItems.size < sortedFiltered.size

    LaunchedEffect(listState, hasMore, sortedFiltered.size) {
        snapshotFlow {
            val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            val total = listState.layoutInfo.totalItemsCount
            last >= (total - 4).coerceAtLeast(0) && total > 0
        }.distinctUntilChanged().collect { nearEnd ->
            if (nearEnd && hasMore && !loadingMore) {
                loadingMore = true
                delay(140L)
                visibleCount = (visibleCount + 20).coerceAtMost(sortedFiltered.size)
                loadingMore = false
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.84f)
                .padding(horizontal = 12.dp),
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.background,
            shadowElevation = 12.dp
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                Surface(color = MaterialTheme.colorScheme.primary, modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "مرتب‌شده از جدیدترین به قدیمی‌ترین • ${toPersianDigits("${sortedFiltered.size}")} آزمون",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.Rounded.Close, null, tint = Color.White)
                        }
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.surface)
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        placeholder = { Text("جستجو در نام آزمون، درس یا پایه...") },
                        leadingIcon = { Icon(Icons.Rounded.Search, null, modifier = Modifier.size(18.dp)) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (allowCloneAsNew && onCloneAsNew != null) {
                        OutlinedButton(
                            onClick = onCloneAsNew,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("ساخت یک آزمون جدید از روی این آزمون")
                        }
                    }
                }
                HorizontalDivider()

                LazyColumn(
                    state = listState,
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    contentPadding = PaddingValues(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (sortedFiltered.isEmpty()) {
                        item {
                            EduEmptyState(
                                icon = Icons.Rounded.LibraryBooks,
                                message = "آزمونی با این عبارت پیدا نشد."
                            )
                        }
                    } else {
                        items(visibleItems, key = { it.id }) { ex ->
                            val isSelected = ex.id == selectedId
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = if (isSelected) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
                                else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(
                                    width = if (isSelected) 1.5.dp else 1.dp,
                                    color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
                                ),
                                modifier = Modifier.fillMaxWidth().clickable { onSelect(ex) }
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(
                                            text = ex.title,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        val meta = listOf(
                                            ex.courseName,
                                            ex.examGrade.ifBlank { ex.gradeLevel },
                                            ex.examDate.ifBlank { formatJalaliDateTime(ex.updatedAt.orEmpty(), includeTime = false) },
                                            "${toPersianDigits("${ex.questionCount}")} سوال"
                                        ).filter { it.isNotBlank() }.joinToString(" • ")
                                        Text(
                                            text = meta,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    if (isSelected) {
                                        Icon(
                                            Icons.Rounded.CheckCircle,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                }
                            }
                        }
                        if (hasMore) {
                            item(key = "picker_lazy_footer") {
                                LazyLoadCubeFooter("در حال بارگذاری آزمون‌های بیشتر...")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PublicExamQuestionsPickerDialog(
    examSummary: ExamSummary,
    isPersonalSource: Boolean,
    myExams: List<ExamSummary>,
    repository: TarrahRepository,
    baseUrl: String,
    onDismiss: () -> Unit,
    onImported: (count: Int, openExamId: String?) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalAppPalette.current
    var detail by remember { mutableStateOf<ExamDetail?>(null) }
    var availableTargets by remember(myExams) { mutableStateOf(sortExamsNewestFirst(myExams)) }
    var targetExamId by remember { mutableStateOf(availableTargets.firstOrNull()?.id) }
    var showTargetPicker by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var importing by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val selected = remember { mutableStateMapOf<String, Boolean>() }

    LaunchedEffect(examSummary.id) {
        loading = true
        errorMsg = null
        val dRes = repository.getExamCached(examSummary.id)
        if (availableTargets.isEmpty()) {
            val mRes = repository.listExamsCached()
            availableTargets = sortExamsNewestFirst(mRes.data)
            targetExamId = availableTargets.firstOrNull()?.id
        }
        loading = false
        detail = dRes.data
        if (dRes.data == null) errorMsg = dRes.error ?: "دریافت سوالات این آزمون ناموفق بود"
    }

    val questions = detail?.questions.orEmpty()
    val selectedList = questions.filter { selected[it.id] == true }
    val selectedTargetExam = availableTargets.firstOrNull { it.id == targetExamId }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .padding(horizontal = 10.dp),
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.background,
            shadowElevation = 10.dp
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                // Header
                Surface(color = palette.primaryDark, modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                examSummary.title,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                "${if (isPersonalSource) "بانک سوالات شخصی" else "بانک سوالات سایت"} • ${toPersianDigits(questions.size.toString())} سوال",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.Rounded.Close, null, tint = Color.White)
                        }
                    }
                }

                // Target exam picker (searchable newest-first button for 100+ exams) & Select all bar
                if (!loading && questions.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.surface)
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "انتخاب‌شده: ${toPersianDigits(selectedList.size.toString())} از ${toPersianDigits(questions.size.toString())}",
                                style = MaterialTheme.typography.labelLarge,
                                color = palette.primary
                            )
                            TextButton(
                                onClick = {
                                    val allSelected = selectedList.size == questions.size
                                    questions.forEach { selected[it.id] = !allSelected }
                                }
                            ) {
                                Text(if (selectedList.size == questions.size) "لغو همه" else "انتخاب همه")
                            }
                        }

                        if (availableTargets.isNotEmpty()) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.background,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { showTargetPicker = true }
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "افزودن به کدام آزمون شما؟",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        Text(
                                            text = selectedTargetExam?.title ?: "انتخاب آزمون مقصد...",
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Icon(Icons.Rounded.ArrowDropDown, null)
                                }
                            }
                        }
                    }
                    HorizontalDivider()
                }

                // Questions list
                Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                    when {
                        loading -> EduLoadingBox("در حال دریافت سوالات آزمون...")
                        errorMsg != null -> EduEmptyState(
                            icon = Icons.Rounded.LibraryBooks,
                            message = errorMsg!!,
                            modifier = Modifier.padding(16.dp)
                        )
                        questions.isEmpty() -> EduEmptyState(
                            icon = Icons.Rounded.LibraryBooks,
                            message = "این آزمون هنوز سوالی ندارد.",
                            modifier = Modifier.padding(16.dp)
                        )
                        else -> LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            itemsIndexed(questions, key = { _, q -> q.id }) { idx, q ->
                                val isChecked = selected[q.id] == true
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = if (isChecked) palette.primary.copy(alpha = 0.08f) else MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(
                                        if (isChecked) 1.5.dp else 1.dp,
                                        if (isChecked) palette.primary else MaterialTheme.colorScheme.outlineVariant
                                    ),
                                    modifier = Modifier.fillMaxWidth().clickable { selected[q.id] = !isChecked }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(12.dp),
                                        verticalAlignment = Alignment.Top,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Checkbox(
                                            checked = isChecked,
                                            onCheckedChange = { selected[q.id] = it }
                                        )
                                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text(
                                                    "سؤال ${toPersianDigits("${idx + 1}")}",
                                                    style = MaterialTheme.typography.labelLarge,
                                                    fontWeight = FontWeight.Bold,
                                                    color = palette.primaryDark
                                                )
                                                EduTagBadge(
                                                    "${toPersianDigits(q.score.ifBlank { "1" })} نمره",
                                                    EduColors.MintAccent.copy(alpha = 0.14f),
                                                    EduColors.MintAccent
                                                )
                                            }
                                            RichFormattedText(
                                                text = q.prompt,
                                                fontSize = 13.sp,
                                                digitMode = "persian",
                                                baseUrl = baseUrl
                                            )
                                            if (q.codeBlock.isNotBlank()) {
                                                LtrCodeBlockView(q.codeBlock, compact = true, baseUrl = baseUrl)
                                            }
                                            q.tables.forEach { tbl ->
                                                val mat = tbl.matrix()
                                                if (mat.isNotEmpty()) {
                                                    NativeInlineTableView(
                                                        table = ParsedInlineTable(tbl.widthPercent, tbl.align, tbl.headerRow, tbl.direction == "ltr", tbl.outerBorder, tbl.innerBorder, mat),
                                                        baseUrl = baseUrl,
                                                        fontSize = 10.sp
                                                    )
                                                }
                                            }
                                            if (q.images.isNotEmpty()) {
                                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                    q.images.take(3).forEach { img ->
                                                        NetworkImageBox(
                                                            src = ApiConfig.resolveMediaUrl(baseUrl, img.effectiveSrc),
                                                            contentScale = ContentScale.Fit,
                                                            modifier = Modifier.size(64.dp)
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Bottom action footer
                Surface(color = MaterialTheme.colorScheme.surface, tonalElevation = 2.dp) {
                    Column {
                        HorizontalDivider()
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(12.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedButton(onClick = onDismiss, shape = RoundedCornerShape(14.dp)) {
                                Text("بستن")
                            }
                            Button(
                                enabled = selectedList.isNotEmpty() && targetExamId != null && !importing,
                                onClick = {
                                    val dstId = targetExamId ?: return@Button
                                    importing = true
                                    scope.launch {
                                        var added = 0
                                        selectedList.forEachIndexed { idx, q ->
                                            val cleanQ = q.copy(id = "q_${System.currentTimeMillis()}_${idx}")
                                            if (repository.addQuestion(dstId, cleanQ).isSuccess) added++
                                        }
                                        importing = false
                                        onImported(added, dstId)
                                    }
                                },
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                if (importing) {
                                    BuildingCubeLoader(cubeSize = 22.dp, onDarkBackdrop = true)
                                } else {
                                    Icon(Icons.Rounded.AddTask, null, modifier = Modifier.size(18.dp))
                                }
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    if (selectedList.isEmpty()) "سوالات را انتخاب کنید"
                                    else "افزودن ${toPersianDigits(selectedList.size.toString())} سوال",
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showTargetPicker) {
        TargetExamPickerDialog(
            title = "انتخاب آزمون مقصد",
            exams = availableTargets,
            selectedId = targetExamId,
            onDismiss = { showTargetPicker = false },
            onSelect = { chosen ->
                targetExamId = chosen.id
                showTargetPicker = false
            }
        )
    }
}
