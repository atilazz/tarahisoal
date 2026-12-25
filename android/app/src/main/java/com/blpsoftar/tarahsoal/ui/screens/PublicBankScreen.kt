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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddTask
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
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
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.components.LtrCodeBlockView
import com.blpsoftar.tarahsoal.ui.components.NativeInlineTableView
import com.blpsoftar.tarahsoal.ui.components.NetworkImageBox
import com.blpsoftar.tarahsoal.ui.components.ParsedInlineTable
import com.blpsoftar.tarahsoal.ui.components.RichFormattedText
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun PublicBankScreen(
    repository: TarrahRepository,
    baseUrl: String = ApiConfig.DEFAULT_BASE_URL,
    onClonedExam: (String) -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var items by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var search by remember { mutableStateOf("") }
    var selectedGrade by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var fromCache by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var previewExamSummary by remember { mutableStateOf<ExamSummary?>(null) }

    val grades = listOf("", "دهم", "یازدهم", "دوازدهم", "نهم", "هشتم", "هفتم")

    fun load() {
        loading = true
        errorMsg = null
        scope.launch {
            val res = repository.publicBankCached(query = search, grade = selectedGrade)
            loading = false
            items = res.data
            fromCache = res.fromCache
            if (res.data.isEmpty() && res.error != null) {
                errorMsg = res.error
            }
        }
    }

    LaunchedEffect(selectedGrade) { load() }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                AnimatedEntrance {
                    EduHeroBanner(
                        title = s.bankTitle,
                        subtitle = "برای مشاهده و انتخاب تکی سوالات، روی هر آزمون ضربه بزنید",
                        badgeText = toPersianDigits("${items.size}")
                    )
                }
            }
            if (fromCache) {
                item {
                    Surface(shape = RoundedCornerShape(14.dp), color = EduColors.Terracotta.copy(alpha = 0.12f)) {
                        Row(modifier = Modifier.fillMaxWidth().padding(10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                            Text("حالت آفلاین: نمایش آخرین لیست ذخیره‌شده بانک سوال", style = MaterialTheme.typography.labelSmall, color = EduColors.Terracotta)
                        }
                    }
                }
            }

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

            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(grades) { g ->
                        FilterChip(
                            selected = selectedGrade == g,
                            onClick = { selectedGrade = g },
                            label = { Text(g.ifBlank { s.allGrades }) }
                        )
                    }
                }
            }

            when {
                loading -> item { EduLoadingBox(s.loading) }
                errorMsg != null -> item {
                    EduEmptyState(
                        icon = Icons.Rounded.LibraryBooks,
                        message = errorMsg!!,
                        actionLabel = s.retry,
                        onAction = { load() }
                    )
                }
                items.isEmpty() -> item {
                    EduEmptyState(
                        icon = Icons.Rounded.LibraryBooks,
                        message = s.empty
                    )
                }
                else -> items(items, key = { it.id }) { exam ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { previewExamSummary = exam },
                        shape = RoundedCornerShape(22.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text(
                                text = exam.title,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                if (exam.examGrade.isNotBlank()) {
                                    EduTagBadge(
                                        exam.examGrade,
                                        MaterialTheme.colorScheme.primaryContainer,
                                        MaterialTheme.colorScheme.primary
                                    )
                                }
                                if (exam.examTerm.isNotBlank()) {
                                    EduTagBadge(
                                        exam.examTerm,
                                        EduColors.BrightMagenta.copy(alpha = 0.12f),
                                        EduColors.BrightMagenta
                                    )
                                }
                                EduTagBadge(
                                    "${toPersianDigits(exam.questionCount.toString())} ${s.questionsUnit}",
                                    EduColors.MintAccent.copy(alpha = 0.12f),
                                    EduColors.MintAccent
                                )
                            }
                            if (!exam.publisherName.isNullOrBlank()) {
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = "طراح: ${exam.publisherName}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(
                                    onClick = { previewExamSummary = exam },
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.Visibility, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("مشاهده و انتخاب", maxLines = 1, fontSize = 12.sp)
                                }
                                Button(
                                    onClick = {
                                        scope.launch {
                                            repository.clonePublicExam(exam.id).onSuccess { newId ->
                                                snackbar.showSnackbar(s.clonedSuccess)
                                                onClonedExam(newId)
                                            }.onFailure { err ->
                                                snackbar.showSnackbar(err.message ?: "خطا در کپی آزمون")
                                            }
                                        }
                                    },
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("کپی کل آزمون", maxLines = 1, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    previewExamSummary?.let { summary ->
        PublicExamQuestionsPickerDialog(
            examSummary = summary,
            repository = repository,
            baseUrl = baseUrl,
            onDismiss = { previewExamSummary = null },
            onImported = { count, targetExamId ->
                previewExamSummary = null
                scope.launch {
                    snackbar.showSnackbar("${toPersianDigits(count.toString())} سوال با موفقیت به آزمون شما افزوده شد")
                }
                if (targetExamId != null) {
                    onClonedExam(targetExamId)
                }
            }
        )
    }
}

@Composable
private fun PublicExamQuestionsPickerDialog(
    examSummary: ExamSummary,
    repository: TarrahRepository,
    baseUrl: String,
    onDismiss: () -> Unit,
    onImported: (count: Int, openExamId: String?) -> Unit
) {
    val scope = rememberCoroutineScope()
    var detail by remember { mutableStateOf<ExamDetail?>(null) }
    var myExams by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var targetExamId by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    var importing by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val selected = remember { mutableStateMapOf<String, Boolean>() }

    LaunchedEffect(examSummary.id) {
        loading = true
        errorMsg = null
        val dRes = repository.getExamCached(examSummary.id)
        val mRes = repository.listExamsCached()
        loading = false
        detail = dRes.data
        myExams = mRes.data
        targetExamId = mRes.data.firstOrNull()?.id
        if (dRes.data == null) errorMsg = dRes.error ?: "دریافت سوالات این آزمون ناموفق بود"
    }

    val questions = detail?.questions.orEmpty()
    val selectedList = questions.filter { selected[it.id] == true }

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
                Surface(color = EduColors.DeepIndigo, modifier = Modifier.fillMaxWidth()) {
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
                                "${toPersianDigits(questions.size.toString())} سوال • تیک بزنید و به آزمون خود اضافه کنید",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.Rounded.Close, null, tint = Color.White)
                        }
                    }
                }

                // Target exam picker & Select all bar
                if (!loading && questions.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.surface)
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "انتخاب‌شده: ${toPersianDigits(selectedList.size.toString())} از ${toPersianDigits(questions.size.toString())}",
                                style = MaterialTheme.typography.labelLarge,
                                color = EduColors.PrimaryBlue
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

                        if (myExams.isNotEmpty()) {
                            Text("افزودن به کدام آزمون شما؟", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items(myExams, key = { it.id }) { ex ->
                                    FilterChip(
                                        selected = targetExamId == ex.id,
                                        onClick = { targetExamId = ex.id },
                                        label = { Text(ex.title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelSmall) }
                                    )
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
                                    color = if (isChecked) EduColors.PrimaryBlue.copy(alpha = 0.08f) else MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(
                                        if (isChecked) 1.5.dp else 1.dp,
                                        if (isChecked) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outlineVariant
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
                                                    color = EduColors.DeepIndigo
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
                                        selectedList.forEach { q ->
                                            val cleanQ = q.copy(id = "q_${System.currentTimeMillis()}_${added}")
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
                                    CircularProgressIndicator(modifier = Modifier.size(16.dp), color = Color.White, strokeWidth = 2.dp)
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
}
