package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.ExamDetail
import com.blpsoftar.tarahsoal.data.ExamHeader
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.QuestionAnswer
import com.blpsoftar.tarahsoal.data.QuestionItem
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.UpdateExamBody
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExamEditorScreen(
    examId: String,
    session: SessionState,
    repository: TarrahRepository,
    onBack: () -> Unit
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var detail by remember { mutableStateOf<ExamDetail?>(null) }
    var loading by remember { mutableStateOf(true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var activeTab by remember { mutableIntStateOf(0) } // 0=Questions, 1=Settings, 2=Import JSON

    var editingQuestion by remember { mutableStateOf<QuestionItem?>(null) }
    var showQuestionDialog by remember { mutableStateOf(false) }

    // Editable header state
    var titleInput by remember { mutableStateOf("") }
    var courseInput by remember { mutableStateOf("") }
    var gradeInput by remember { mutableStateOf("") }
    var termInput by remember { mutableStateOf("") }
    var trackInput by remember { mutableStateOf("") }
    var durationInput by remember { mutableStateOf("90 دقیقه") }
    var templateInput by remember { mutableStateOf("classic") }
    var densityInput by remember { mutableStateOf("normal") }
    var digitModeInput by remember { mutableStateOf("auto") }
    var isPublicInput by remember { mutableStateOf(false) }
    var jsonInput by remember { mutableStateOf("") }

    fun syncHeader(d: ExamDetail) {
        titleInput = d.title
        courseInput = d.header.courseName
        gradeInput = d.header.examGrade.ifBlank { d.header.gradeLevel }
        termInput = d.header.examTerm
        trackInput = d.header.examTrack
        durationInput = d.header.duration
        templateInput = d.header.headerTemplate
        densityInput = d.header.examDensity
        digitModeInput = d.header.digitMode
        isPublicInput = d.isPublic
    }

    fun load() {
        loading = true
        errorMsg = null
        scope.launch {
            repository.getExam(examId).onSuccess { d ->
                detail = d
                syncHeader(d)
                loading = false
            }.onFailure { err ->
                errorMsg = err.message
                loading = false
            }
        }
    }

    LaunchedEffect(examId) { load() }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface
                ),
                title = {
                    Text(
                        text = detail?.title ?: s.loading,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.titleMedium
                    )
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = null)
                    }
                },
                actions = {
                    IconButton(
                        onClick = {
                            detail?.let { d ->
                                val json = repository.toJson(d)
                                val fileName = "exam_${d.id}_${System.currentTimeMillis() / 1000}.json"
                                scope.launch {
                                    FileStorageHelper.saveBytes(
                                        context = context,
                                        fileName = fileName,
                                        mimeType = "application/json",
                                        bytes = json.toByteArray(Charsets.UTF_8),
                                        target = session.storageTarget
                                    ).onSuccess { saved ->
                                        snackbar.showSnackbar("${s.savedToFolder} ${saved.displayPath}")
                                    }.onFailure { err ->
                                        snackbar.showSnackbar(err.message ?: "Error")
                                    }
                                }
                            }
                        }
                    ) {
                        Icon(Icons.Rounded.Download, contentDescription = s.exportJson)
                    }
                }
            )
        },
        floatingActionButton = {
            if (activeTab == 0 && detail != null) {
                FloatingActionButton(
                    onClick = {
                        editingQuestion = null
                        showQuestionDialog = true
                    },
                    containerColor = EduColors.PrimaryBlue,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                    shape = RoundedCornerShape(18.dp)
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = s.addQuestion)
                }
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf(
                    0 to "${s.questionsTab} (${detail?.questions?.size ?: 0})",
                    1 to s.examSettings,
                    2 to s.importJsonTab
                ).forEach { (idx, label) ->
                    FilterChip(
                        selected = activeTab == idx,
                        onClick = { activeTab = idx },
                        label = { Text(label, style = MaterialTheme.typography.labelMedium) }
                    )
                }
            }

            when {
                loading -> EduLoadingBox(s.loading)
                errorMsg != null -> EduEmptyState(
                    icon = Icons.Rounded.Quiz,
                    message = errorMsg!!,
                    actionLabel = s.retry,
                    onAction = { load() },
                    modifier = Modifier.padding(16.dp)
                )
                activeTab == 0 -> {
                    val questions = detail?.questions.orEmpty()
                    if (questions.isEmpty()) {
                        EduEmptyState(
                            icon = Icons.Rounded.Quiz,
                            message = s.empty,
                            actionLabel = s.addQuestion,
                            onAction = {
                                editingQuestion = null
                                showQuestionDialog = true
                            },
                            modifier = Modifier.padding(16.dp)
                        )
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            items(questions, key = { it.id }) { q ->
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(20.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                                ) {
                                    Column(modifier = Modifier.padding(14.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                EduTagBadge(
                                                    text = q.optionStyle.ifBlank { "none" },
                                                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                                                    contentColor = MaterialTheme.colorScheme.primary
                                                )
                                                EduTagBadge(
                                                    text = "${q.score} pts",
                                                    containerColor = EduColors.BrightMagenta.copy(alpha = 0.12f),
                                                    contentColor = EduColors.BrightMagenta
                                                )
                                            }
                                            Row {
                                                IconButton(
                                                    onClick = {
                                                        editingQuestion = q
                                                        showQuestionDialog = true
                                                    },
                                                    modifier = Modifier.size(34.dp)
                                                ) {
                                                    Icon(Icons.Rounded.Edit, null, tint = EduColors.PrimaryBlue)
                                                }
                                                IconButton(
                                                    onClick = {
                                                        scope.launch {
                                                            repository.deleteQuestion(examId, q.id).onSuccess {
                                                                load()
                                                            }.onFailure { err ->
                                                                snackbar.showSnackbar(err.message ?: "Error")
                                                            }
                                                        }
                                                    },
                                                    modifier = Modifier.size(34.dp)
                                                ) {
                                                    Icon(Icons.Rounded.Delete, null, tint = EduColors.Terracotta)
                                                }
                                            }
                                        }
                                        Spacer(Modifier.height(6.dp))
                                        Text(
                                            text = q.prompt.ifBlank { q.codeBlock },
                                            style = MaterialTheme.typography.bodyMedium,
                                            maxLines = 4,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        val nonBlankOpts = q.options.filter { it.isNotBlank() }
                                        if (nonBlankOpts.isNotEmpty() && q.optionStyle != "tf_fa" && q.optionStyle != "tf_en") {
                                            Spacer(Modifier.height(6.dp))
                                            nonBlankOpts.forEachIndexed { idx, opt ->
                                                Text(
                                                    text = "${idx + 1}) $opt",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                            item { Spacer(Modifier.height(72.dp)) }
                        }
                    }
                }
                activeTab == 1 -> {
                    val templates = listOf("classic", "official_blue", "modern_teal", "minimal", "academic")
                    val densities = listOf("compact", "normal", "spacious")
                    val digits = listOf("auto", "persian", "english")
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedTextField(titleInput, { titleInput = it }, label = { Text(s.examTitle) }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
                        OutlinedTextField(courseInput, { courseInput = it }, label = { Text(s.courseName) }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(gradeInput, { gradeInput = it }, label = { Text(s.gradeLevel) }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp))
                            OutlinedTextField(termInput, { termInput = it }, label = { Text(s.examTerm) }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp))
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(trackInput, { trackInput = it }, label = { Text(s.examTrack) }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp))
                            OutlinedTextField(durationInput, { durationInput = it }, label = { Text("Duration") }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp))
                        }

                        Text(s.headerTemplate, style = MaterialTheme.typography.labelLarge)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(templates) { tpl ->
                                FilterChip(
                                    selected = templateInput == tpl,
                                    onClick = { templateInput = tpl },
                                    label = { Text(tpl) }
                                )
                            }
                        }

                        Text(s.examDensity, style = MaterialTheme.typography.labelLarge)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            densities.forEach { d ->
                                FilterChip(
                                    selected = densityInput == d,
                                    onClick = { densityInput = d },
                                    label = { Text(d) }
                                )
                            }
                        }

                        Text(s.digitMode, style = MaterialTheme.typography.labelLarge)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            digits.forEach { d ->
                                FilterChip(
                                    selected = digitModeInput == d,
                                    onClick = { digitModeInput = d },
                                    label = { Text(d) }
                                )
                            }
                        }

                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(s.visibilityPublic, style = MaterialTheme.typography.bodyMedium)
                                Switch(
                                    checked = isPublicInput,
                                    onCheckedChange = { isPublicInput = it },
                                    colors = androidx.compose.material3.SwitchDefaults.colors(
                                        checkedThumbColor = androidx.compose.ui.graphics.Color.White,
                                        checkedTrackColor = EduColors.PrimaryBlue,
                                        uncheckedThumbColor = androidx.compose.ui.graphics.Color.White,
                                        uncheckedTrackColor = androidx.compose.ui.graphics.Color(0xFF94A3B8),
                                        uncheckedBorderColor = androidx.compose.ui.graphics.Color(0xFF64748B)
                                    )
                                )
                            }
                        }

                        Spacer(Modifier.height(6.dp))
                        Button(
                            onClick = {
                                scope.launch {
                                    repository.updateExam(
                                        examId,
                                        UpdateExamBody(
                                            title = titleInput.trim(),
                                            header = ExamHeader(
                                                courseName = courseInput.trim(),
                                                gradeLevel = gradeInput.trim(),
                                                examGrade = gradeInput.trim(),
                                                examTerm = termInput.trim(),
                                                examTrack = trackInput.trim(),
                                                duration = durationInput.trim(),
                                                headerTemplate = templateInput,
                                                examDensity = densityInput,
                                                digitMode = digitModeInput
                                            ),
                                            isPublic = isPublicInput
                                        )
                                    ).onSuccess {
                                        snackbar.showSnackbar(s.saveChanges)
                                        load()
                                    }.onFailure { err ->
                                        snackbar.showSnackbar(err.message ?: "Error")
                                    }
                                }
                            },
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                        ) {
                            Icon(Icons.Rounded.Save, null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(s.saveChanges)
                        }
                    }
                }
                activeTab == 2 -> {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        OutlinedTextField(
                            value = jsonInput,
                            onValueChange = { jsonInput = it },
                            placeholder = { Text(s.pasteJsonHint) },
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                        )
                        Button(
                            onClick = {
                                scope.launch {
                                    repository.importJson(examId, jsonInput).onSuccess { count ->
                                        jsonInput = ""
                                        snackbar.showSnackbar("+$count ${s.questionsUnit}")
                                        activeTab = 0
                                        load()
                                    }.onFailure { err ->
                                        snackbar.showSnackbar(err.message ?: "Invalid JSON")
                                    }
                                }
                            },
                            enabled = jsonInput.isNotBlank(),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                        ) {
                            Text(s.importJsonBtn)
                        }
                    }
                }
            }
        }
    }

    if (showQuestionDialog) {
        QuestionEditorDialog(
            initial = editingQuestion,
            onDismiss = { showQuestionDialog = false },
            onSave = { q ->
                scope.launch {
                    val result = if (editingQuestion == null) {
                        repository.addQuestion(examId, q).map { Unit }
                    } else {
                        repository.updateQuestion(examId, q)
                    }
                    result.onSuccess {
                        showQuestionDialog = false
                        load()
                    }.onFailure { err ->
                        snackbar.showSnackbar(err.message ?: "Error")
                    }
                }
            }
        )
    }
}

@Composable
private fun QuestionEditorDialog(
    initial: QuestionItem?,
    onDismiss: () -> Unit,
    onSave: (QuestionItem) -> Unit
) {
    val s = LocalAppStrings.current
    var prompt by remember { mutableStateOf(initial?.prompt.orEmpty()) }
    var codeBlock by remember { mutableStateOf(initial?.codeBlock.orEmpty()) }
    var score by remember { mutableStateOf(initial?.score ?: "1") }
    var optionStyle by remember { mutableStateOf(initial?.optionStyle ?: "none") }
    var blankLines by remember { mutableStateOf((initial?.blankLines ?: 2).toString()) }
    var opt1 by remember { mutableStateOf(initial?.options?.getOrNull(0).orEmpty()) }
    var opt2 by remember { mutableStateOf(initial?.options?.getOrNull(1).orEmpty()) }
    var opt3 by remember { mutableStateOf(initial?.options?.getOrNull(2).orEmpty()) }
    var opt4 by remember { mutableStateOf(initial?.options?.getOrNull(3).orEmpty()) }
    var answerText by remember { mutableStateOf(initial?.answer?.answerText.orEmpty()) }

    val types = listOf(
        "none" to s.typeDescriptive,
        "abcd_fa" to s.typeMcq,
        "tf_fa" to s.typeTrueFalse,
        "fill" to s.typeFillBlank,
        "match" to s.typeMatching
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initial == null) s.addQuestion else s.editQuestion) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(s.questionType, style = MaterialTheme.typography.labelMedium)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(types) { (id, label) ->
                        FilterChip(
                            selected = optionStyle == id,
                            onClick = { optionStyle = id },
                            label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }
                OutlinedTextField(prompt, { prompt = it }, label = { Text(s.questionPrompt) }, minLines = 2, maxLines = 5, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(codeBlock, { codeBlock = it }, label = { Text(s.codeBlockLabel) }, minLines = 2, maxLines = 4, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(score, { score = it }, label = { Text(s.questionScore) }, singleLine = true, modifier = Modifier.weight(1f))
                    OutlinedTextField(blankLines, { blankLines = it }, label = { Text(s.blankLinesLabel) }, singleLine = true, modifier = Modifier.weight(1f))
                }
                if (optionStyle == "abcd_fa") {
                    Text(s.optionsLabel, style = MaterialTheme.typography.labelMedium)
                    OutlinedTextField(opt1, { opt1 = it }, label = { Text("1") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(opt2, { opt2 = it }, label = { Text("2") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(opt3, { opt3 = it }, label = { Text("3") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(opt4, { opt4 = it }, label = { Text("4") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
                OutlinedTextField(answerText, { answerText = it }, label = { Text(s.answerLabel) }, minLines = 2, maxLines = 4, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(
                enabled = prompt.isNotBlank() || codeBlock.isNotBlank(),
                onClick = {
                    val opts = when (optionStyle) {
                        "tf_fa" -> listOf("صحیح", "غلط", "", "")
                        "abcd_fa" -> listOf(opt1, opt2, opt3, opt4)
                        else -> listOf("", "", "", "")
                    }
                    onSave(
                        QuestionItem(
                            id = initial?.id.orEmpty(),
                            prompt = prompt.trim(),
                            codeBlock = codeBlock.trim(),
                            optionStyle = if (optionStyle == "fill" || optionStyle == "match") "none" else optionStyle,
                            optionLayout = "auto",
                            options = opts,
                            score = score.trim().ifBlank { "1" },
                            blankLines = blankLines.toIntOrNull()?.coerceIn(0, 30) ?: 0,
                            answer = QuestionAnswer(
                                kind = if (optionStyle == "abcd_fa" || optionStyle == "tf_fa") "mcq" else "descriptive",
                                correctOption = initial?.answer?.correctOption,
                                answerText = answerText.trim()
                            )
                        )
                    )
                }
            ) { Text(s.save) }
        },
        dismissButton = {
            OutlinedButton(onClick = onDismiss) { Text(s.cancel) }
        }
    )
}
