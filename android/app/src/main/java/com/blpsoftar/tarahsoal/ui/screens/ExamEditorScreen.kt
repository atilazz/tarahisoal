package com.blpsoftar.tarahsoal.ui.screens

import android.content.Context
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.CompareArrows
import androidx.compose.material.icons.rounded.Crop
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.DragIndicator
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material.icons.rounded.TableView
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PlainTooltip
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TooltipBox
import androidx.compose.material3.TooltipDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberTooltipState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.ExamDetail
import com.blpsoftar.tarahsoal.data.ExamHeader
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.MatchingBlockData
import com.blpsoftar.tarahsoal.data.MatchingPair
import com.blpsoftar.tarahsoal.data.OFFICIAL_ENGLISH_FONTS
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_GRADES
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_TERMS
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_TRACKS
import com.blpsoftar.tarahsoal.data.OFFICIAL_HEADER_TEMPLATES
import com.blpsoftar.tarahsoal.data.OFFICIAL_PERSIAN_FONTS
import com.blpsoftar.tarahsoal.data.QuestionAnswer
import com.blpsoftar.tarahsoal.data.QuestionImage
import com.blpsoftar.tarahsoal.data.QuestionItem
import com.blpsoftar.tarahsoal.data.QuestionTable
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.UpdateExamBody
import com.blpsoftar.tarahsoal.data.toPersianDigits
import androidx.compose.material.icons.rounded.Draw
import androidx.compose.material.icons.rounded.Functions
import androidx.compose.material.icons.rounded.ShowChart
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import com.blpsoftar.tarahsoal.ui.components.A4PaperPreview
import com.blpsoftar.tarahsoal.ui.components.BuildingCubeLoader
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.components.ImageCropperDialog
import com.blpsoftar.tarahsoal.ui.components.InlineTableMatch
import com.blpsoftar.tarahsoal.ui.components.LiveQuestionA4Preview
import com.blpsoftar.tarahsoal.ui.components.LtrCodeBlockView
import com.blpsoftar.tarahsoal.ui.components.MathFormulaEditorDialog
import com.blpsoftar.tarahsoal.ui.components.MediaArchivePickerDialog
import com.blpsoftar.tarahsoal.ui.components.NativeInlineTableView
import com.blpsoftar.tarahsoal.ui.components.NetworkImageBox
import com.blpsoftar.tarahsoal.ui.components.ParsedInlineTable
import com.blpsoftar.tarahsoal.ui.components.RichFormattedText
import com.blpsoftar.tarahsoal.ui.components.RichTextEditor
import com.blpsoftar.tarahsoal.ui.components.EditorBlockKind
import com.blpsoftar.tarahsoal.ui.components.ShapeAndGraphStudioDialog
import com.blpsoftar.tarahsoal.ui.components.VisualBlockRichEditor
import com.blpsoftar.tarahsoal.ui.components.VisualTableEditorDialog
import com.blpsoftar.tarahsoal.ui.components.rememberVisualBlockEditorController
import com.blpsoftar.tarahsoal.ui.components.findInlineTableTokens
import com.blpsoftar.tarahsoal.ui.components.parseMatchingData
import com.blpsoftar.tarahsoal.ui.components.serializeInlineTableToken
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.google.gson.Gson
import kotlinx.coroutines.launch

@Composable
private fun highContrastSwitchColors() = SwitchDefaults.colors(
    checkedThumbColor = Color.White,
    checkedTrackColor = EduColors.PrimaryBlue,
    checkedBorderColor = EduColors.DeepIndigo,
    uncheckedThumbColor = Color.White,
    uncheckedTrackColor = Color(0xFF94A3B8),
    uncheckedBorderColor = Color(0xFF64748B)
)

private fun cleanQuestionSnippet(raw: String): String {
    return raw
        .replace(Regex("\\[\\[TABLE[\\s\\S]*?\\]\\]"), " [جدول] ")
        .replace(Regex("\\{\\{IMG:[^}]+\\}\\}"), " [تصویر] ")
        .replace("**", "")
        .replace("__", "")
        .replace("\n", " ")
        .replace(Regex("\\s+"), " ")
        .trim()
        .ifBlank { "بدون متن" }
}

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

    var tab by remember { mutableIntStateOf(1) } // 0=header, 1=questions, 2=A4 preview, 3=exports
    var exam by remember { mutableStateOf<ExamDetail?>(null) }
    var fromCache by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var savingHeader by remember { mutableStateOf(false) }
    var hasUnsavedHeader by remember { mutableStateOf(false) }
    var previewRevision by remember { mutableIntStateOf(0) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    var editingQuestion by remember { mutableStateOf<QuestionItem?>(null) }
    var isNewQuestion by remember { mutableStateOf(false) }
    var showImportDialog by remember { mutableStateOf(false) }
    var pendingCropUri by remember { mutableStateOf<Uri?>(null) }
    var cropForLogo by remember { mutableStateOf(false) }
    var pendingImageTarget by remember { mutableStateOf<((String) -> Unit)?>(null) }
    var showArchivePicker by remember { mutableStateOf(false) }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) pendingCropUri = uri
    }

    fun load(showRefreshToast: Boolean = false) {
        loading = true
        errorMsg = null
        scope.launch {
            val res = repository.getExamCached(examId)
            loading = false
            fromCache = res.fromCache
            if (res.data != null) {
                exam = res.data
                hasUnsavedHeader = false
                previewRevision++
                if (showRefreshToast) {
                    snackbar.showSnackbar(
                        if (res.fromCache) "ارتباط با سرور برقرار نشد؛ نسخه کش نمایش داده شد"
                        else "سوالات و سربرگ از سرور تازه‌سازی شدند"
                    )
                }
            } else {
                errorMsg = res.error ?: "آزمون یافت نشد"
            }
        }
    }

    LaunchedEffect(examId) { load() }

    fun saveExamMeta(next: ExamDetail, silentOk: Boolean = false) {
        exam = next
        repository.cacheExamLocally(next)
        savingHeader = true
        // Normalize digitMode strictly to PHP allowed enum values
        val normalizedDigitMode = when (next.header.digitMode.lowercase()) {
            "fa", "persian" -> "persian"
            "en", "english", "latin" -> "english"
            else -> "auto"
        }
        val normalizedTpl = next.header.headerTemplate.ifBlank { "classic" }
        val fixedHeader = next.header.copy(
            digitMode = normalizedDigitMode,
            headerTemplate = normalizedTpl,
            showHeader = if (normalizedTpl == "none") false else next.header.showHeader
        )
        scope.launch {
            val res = repository.updateExam(
                next.id,
                UpdateExamBody(title = next.title, header = fixedHeader, isPublic = next.isPublic)
            )
            savingHeader = false
            res.onSuccess { serverHeader ->
                hasUnsavedHeader = false
                val finalHeader = serverHeader ?: fixedHeader
                val synced = next.copy(header = finalHeader)
                exam = synced
                repository.cacheExamLocally(synced)
                previewRevision++
                if (!silentOk) snackbar.showSnackbar("تغییرات سربرگ با موفقیت در سرور ذخیره شد")
            }.onFailure { err ->
                hasUnsavedHeader = true
                snackbar.showSnackbar("خطا در ذخیره سربرگ: ${err.message ?: "نامشخص"}")
            }
        }
    }

    var savingOrder by remember { mutableStateOf(false) }

    fun saveQuestionOrder(ordered: List<QuestionItem>) {
        val current = exam ?: return
        val updated = current.copy(questions = ordered)
        exam = updated
        repository.cacheExamLocally(updated)
        if (ordered.size < 2) return
        scope.launch {
            savingOrder = true
            val res = repository.reorderQuestions(current.id, ordered.map { it.id })
            savingOrder = false
            res.onSuccess {
                snackbar.showSnackbar("ترتیب سوالات در سرور ذخیره شد")
            }.onFailure { err ->
                snackbar.showSnackbar(err.message ?: "خطا در ذخیره ترتیب سوالات در سرور")
            }
        }
    }

    fun reorderQuestion(index: Int, delta: Int) {
        val current = exam ?: return
        val target = index + delta
        if (target !in current.questions.indices) return
        val mutable = current.questions.toMutableList()
        val item = mutable.removeAt(index)
        mutable.add(target, item)
        saveQuestionOrder(mutable)
    }

    // FULL-SCREEN QUESTION EDITOR (replaces popup dialog completely!)
    val activeQ = editingQuestion
    if (activeQ != null && exam != null) {
        val activeIdx = exam!!.questions.indexOfFirst { it.id == activeQ.id }
        val activeQNum = if (activeIdx >= 0) activeIdx + 1 else (exam!!.questions.size + 1)
        QuestionEditorFullScreen(
            initial = activeQ,
            isNew = isNewQuestion,
            questionNumber = activeQNum,
            persianFont = exam!!.header.persianFont.ifBlank { "B Mitra" },
            englishFont = exam!!.header.englishFont.ifBlank { "Courier New" },
            digitMode = exam!!.header.digitMode,
            baseUrl = session.baseUrl,
            onRequestImageCrop = { onUrlReady ->
                cropForLogo = false
                pendingImageTarget = onUrlReady
                showArchivePicker = true
            },
            onBack = { editingQuestion = null },
            onSave = { updatedQ ->
                scope.launch {
                    val result = if (isNewQuestion) repository.addQuestion(exam!!.id, updatedQ)
                    else repository.updateQuestion(exam!!.id, updatedQ).map { updatedQ.id }
                    result.onSuccess {
                        editingQuestion = null
                        load()
                    }.onFailure { err ->
                        snackbar.showSnackbar(err.message ?: "خطا در ذخیره سوال")
                    }
                }
            }
        )
        if (showArchivePicker) {
            MediaArchivePickerDialog(
                baseUrl = session.baseUrl,
                repository = repository,
                onDismiss = { showArchivePicker = false },
                onSelectFromArchive = { chosenUrl ->
                    showArchivePicker = false
                    pendingImageTarget?.invoke(chosenUrl)
                },
                onUploadNewFromDevice = {
                    showArchivePicker = false
                    imagePicker.launch("image/*")
                }
            )
        }
        pendingCropUri?.let { uri ->
            ImageCropperDialog(
                imageUri = uri,
                onDismiss = { pendingCropUri = null },
                onCropped = { dataUrl, _ ->
                    pendingCropUri = null
                    pendingImageTarget?.invoke(dataUrl)
                }
            )
        }
        return
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.surface),
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = null)
                    }
                },
                title = {
                    Column {
                        Text(
                            text = exam?.title ?: s.examSettings,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        val hMeta = exam?.header
                        val gradeTag = hMeta?.examGrade?.ifBlank { hMeta.gradeLevel }.orEmpty()
                        val trackTag = hMeta?.examTrack.orEmpty()
                        val termTag = hMeta?.examTerm.orEmpty()
                        Row(
                            modifier = Modifier
                                .horizontalScroll(rememberScrollState())
                                .padding(top = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            if (gradeTag.isNotBlank()) {
                                EduTagBadge(
                                    text = "پایه $gradeTag",
                                    containerColor = EduColors.PrimaryBlue.copy(alpha = 0.14f),
                                    contentColor = EduColors.PrimaryBlue
                                )
                            }
                            if (trackTag.isNotBlank()) {
                                EduTagBadge(
                                    text = trackTag,
                                    containerColor = Color(0xFF7C3AED).copy(alpha = 0.14f),
                                    contentColor = Color(0xFF7C3AED)
                                )
                            }
                            if (termTag.isNotBlank()) {
                                EduTagBadge(
                                    text = termTag,
                                    containerColor = Color(0xFFD97706).copy(alpha = 0.14f),
                                    contentColor = Color(0xFFD97706)
                                )
                            }
                            if (gradeTag.isBlank() && trackTag.isBlank() && termTag.isBlank()) {
                                Text(
                                    "بدون برچسب پایه/دوره",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            when {
                                savingOrder || savingHeader -> EduTagBadge(
                                    text = "در حال ذخیره...",
                                    containerColor = EduColors.PrimaryBlue.copy(alpha = 0.14f),
                                    contentColor = EduColors.PrimaryBlue
                                )
                                hasUnsavedHeader -> EduTagBadge(
                                    text = "سربرگ ذخیره‌نشده",
                                    containerColor = EduColors.Terracotta.copy(alpha = 0.14f),
                                    contentColor = EduColors.Terracotta
                                )
                                fromCache -> EduTagBadge(
                                    text = "آفلاین",
                                    containerColor = EduColors.Terracotta.copy(alpha = 0.14f),
                                    contentColor = EduColors.Terracotta
                                )
                            }
                        }
                    }
                },
                actions = {
                    IconButton(onClick = { load(showRefreshToast = true) }, enabled = !loading && !savingHeader) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "تازه‌سازی از سرور")
                    }
                    exam?.let { cur ->
                        IconButton(onClick = { saveExamMeta(cur) }, enabled = !savingHeader) {
                            if (savingHeader) BuildingCubeLoader(cubeSize = 22.dp)
                            else Icon(Icons.Rounded.Save, contentDescription = s.save, tint = EduColors.PrimaryBlue)
                        }
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            if (tab == 1 && exam != null) {
                FloatingActionButton(
                    onClick = {
                        isNewQuestion = true
                        editingQuestion = QuestionItem(id = "q_${System.currentTimeMillis()}")
                    },
                    containerColor = EduColors.PrimaryBlue,
                    contentColor = Color.White,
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
            TabRow(selectedTabIndex = tab) {
                Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("سربرگ", maxLines = 1) })
                Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("سوالات (${toPersianDigits((exam?.questions?.size ?: 0).toString())})", maxLines = 1) })
                Tab(selected = tab == 2, onClick = { tab = 2 }, text = { Text("برگه A4", maxLines = 1) })
                Tab(selected = tab == 3, onClick = { tab = 3 }, text = { Text("خروجی‌ها", maxLines = 1) })
            }

            when {
                loading -> EduLoadingBox(s.loading)
                errorMsg != null || exam == null -> EduEmptyState(
                    icon = Icons.Rounded.Description,
                    message = errorMsg ?: s.empty,
                    actionLabel = s.retry,
                    onAction = { load() },
                    modifier = Modifier.padding(16.dp)
                )
                tab == 0 -> ExamHeaderTab(
                    exam = exam!!,
                    baseUrl = session.baseUrl,
                    saving = savingHeader,
                    hasUnsaved = hasUnsavedHeader,
                    onExamChange = { next ->
                        hasUnsavedHeader = true
                        exam = next
                    },
                    onSave = { saveExamMeta(it) },
                    onTemplateQuickSelect = { tplId ->
                        exam = exam!!.copy(
                            header = exam!!.header.copy(
                                headerTemplate = tplId,
                                showHeader = tplId != "none"
                            )
                        )
                        hasUnsavedHeader = true
                    },
                    onPickLogo = {
                        cropForLogo = true
                        pendingImageTarget = { url ->
                            exam = exam?.let { cur -> cur.copy(header = cur.header.copy(logoDataUrl = url)) }
                            hasUnsavedHeader = true
                        }
                        showArchivePicker = true
                    }
                )
                tab == 1 -> ExamQuestionsTab(
                    exam = exam!!,
                    baseUrl = session.baseUrl,
                    savingOrder = savingOrder,
                    onEdit = { q ->
                        isNewQuestion = false
                        editingQuestion = q
                    },
                    onMoveUp = { idx -> reorderQuestion(idx, -1) },
                    onMoveDown = { idx -> reorderQuestion(idx, 1) },
                    onCommitOrder = { ordered -> saveQuestionOrder(ordered) },
                    onDelete = { q ->
                        scope.launch {
                            repository.deleteQuestion(exam!!.id, q.id).onSuccess {
                                val next = exam!!.copy(questions = exam!!.questions.filterNot { it.id == q.id })
                                exam = next
                                repository.cacheExamLocally(next)
                            }.onFailure { snackbar.showSnackbar(it.message ?: "خطا در حذف") }
                        }
                    },
                    onAdd = {
                        isNewQuestion = true
                        editingQuestion = QuestionItem(id = "q_${System.currentTimeMillis()}")
                    }
                )
                tab == 2 -> A4PaperPreview(
                    exam = exam!!,
                    baseUrl = session.baseUrl,
                    repository = repository,
                    hasUnsavedChanges = hasUnsavedHeader,
                    previewRevision = previewRevision,
                    modifier = Modifier.padding(10.dp)
                )
                tab == 3 -> ExamExportsTab(
                    exam = exam!!,
                    session = session,
                    repository = repository,
                    onMessage = { msg, uri, mime ->
                        scope.launch {
                            if (uri != null && mime != null) {
                                val res = snackbar.showSnackbar(msg, actionLabel = s.openFile, duration = SnackbarDuration.Long)
                                if (res == SnackbarResult.ActionPerformed) {
                                    FileStorageHelper.openFile(context, uri, mime)
                                }
                            } else {
                                snackbar.showSnackbar(msg)
                            }
                        }
                    }
                )
            }
        }
    }

    if (showImportDialog && exam != null && session.user?.isSuperAdmin == true) {
        var jsonInput by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showImportDialog = false },
            title = { Text("ورود گروهی سوالات از JSON") },
            text = {
                OutlinedTextField(
                    value = jsonInput,
                    onValueChange = { jsonInput = it },
                    placeholder = { Text(s.pasteJsonHint) },
                    minLines = 6,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    enabled = jsonInput.isNotBlank(),
                    onClick = {
                        scope.launch {
                            repository.importJson(exam!!.id, jsonInput).onSuccess { count ->
                                showImportDialog = false
                                snackbar.showSnackbar("${toPersianDigits(count.toString())} سوال با موفقیت افزوده شد")
                                load()
                            }.onFailure { err ->
                                snackbar.showSnackbar(err.message ?: "خطا در JSON")
                            }
                        }
                    }
                ) { Text(s.importJsonBtn) }
            },
            dismissButton = { TextButton(onClick = { showImportDialog = false }) { Text(s.cancel) } }
        )
    }

    if (showArchivePicker) {
        MediaArchivePickerDialog(
            baseUrl = session.baseUrl,
            repository = repository,
            onDismiss = { showArchivePicker = false },
            onSelectFromArchive = { chosenUrl ->
                showArchivePicker = false
                if (cropForLogo && exam != null) {
                    exam = exam!!.copy(header = exam!!.header.copy(logoDataUrl = chosenUrl))
                    hasUnsavedHeader = true
                } else {
                    pendingImageTarget?.invoke(chosenUrl)
                }
            },
            onUploadNewFromDevice = {
                showArchivePicker = false
                imagePicker.launch("image/*")
            }
        )
    }

    pendingCropUri?.let { uri ->
        ImageCropperDialog(
            imageUri = uri,
            onDismiss = { pendingCropUri = null },
            onCropped = { dataUrl, _ ->
                pendingCropUri = null
                if (cropForLogo && exam != null) {
                    exam = exam!!.copy(header = exam!!.header.copy(logoDataUrl = dataUrl))
                    hasUnsavedHeader = true
                } else {
                    pendingImageTarget?.invoke(dataUrl)
                }
            }
        )
    }
}

@Composable
private fun ExamHeaderTab(
    exam: ExamDetail,
    baseUrl: String,
    saving: Boolean,
    hasUnsaved: Boolean,
    onExamChange: (ExamDetail) -> Unit,
    onSave: (ExamDetail) -> Unit,
    onTemplateQuickSelect: (String) -> Unit,
    onPickLogo: () -> Unit
) {
    val s = LocalAppStrings.current
    val h = exam.header
    fun updateH(block: ExamHeader.() -> ExamHeader) = onExamChange(exam.copy(header = exam.header.block()))

    Box(modifier = Modifier.fillMaxSize()) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 92.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("انتخاب قالب رسمی سربرگ (پیش‌نمایش زنده در برگه A4)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OFFICIAL_HEADER_TEMPLATES.forEach { tpl ->
                            val selected = h.headerTemplate.ifBlank { "classic" } == tpl.id
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = if (selected) EduColors.PrimaryBlue.copy(alpha = 0.14f) else MaterialTheme.colorScheme.background,
                                border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier
                                    .width(160.dp)
                                    .clickable { onTemplateQuickSelect(tpl.id) }
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(tpl.titleFa, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(tpl.subtitleFa, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
                                }
                            }
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("نمایش سربرگ روی برگه", style = MaterialTheme.typography.bodyMedium)
                        Switch(checked = h.showHeader, onCheckedChange = { updateH { copy(showHeader = it) } }, colors = highContrastSwitchColors())
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(s.visibilityPublic, style = MaterialTheme.typography.bodyMedium)
                        Switch(checked = exam.isPublic, onCheckedChange = { onExamChange(exam.copy(isPublic = it)) }, colors = highContrastSwitchColors())
                    }
                }
            }
        }

        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("اطلاعات اصلی و سازمانی آزمون", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    OutlinedTextField(exam.title, { onExamChange(exam.copy(title = it)) }, label = { Text(s.examTitle) }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.examTitleAndYear, { updateH { copy(examTitleAndYear = it) } }, label = { Text("عنوان رسمی روی سربرگ و سال تحصیلی") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.courseName, { updateH { copy(courseName = it) } }, label = { Text(s.courseName) }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    TarahDropdownField(
                        label = "پایه تحصیلی",
                        value = h.examGrade.ifBlank { h.gradeLevel },
                        options = OFFICIAL_EXAM_GRADES,
                        onSelect = { g -> updateH { copy(gradeLevel = g, examGrade = g) } }
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.weight(1f)) {
                            TarahDropdownField(
                                label = "نوبت آزمون",
                                value = h.examTerm,
                                options = OFFICIAL_EXAM_TERMS,
                                onSelect = { t -> updateH { copy(examTerm = t) } }
                            )
                        }
                        Box(Modifier.weight(1f)) {
                            TarahDropdownField(
                                label = "دوره / مقطع",
                                value = h.examTrack,
                                options = OFFICIAL_EXAM_TRACKS,
                                onSelect = { tr -> updateH { copy(examTrack = tr) } }
                            )
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(h.className, { updateH { copy(className = it) } }, label = { Text("کلاس") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f))
                        OutlinedTextField(h.fieldOfStudy, { updateH { copy(fieldOfStudy = it) } }, label = { Text("رشته تحصیلی") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(h.teacherName, { updateH { copy(teacherName = it) } }, label = { Text("نام دبیر / طراح") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f))
                        OutlinedTextField(h.examShift, { updateH { copy(examShift = it) } }, label = { Text("شیفت") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(h.examDate, { updateH { copy(examDate = it) } }, label = { Text(s.examDate) }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f))
                        OutlinedTextField(h.duration, { updateH { copy(duration = it) } }, label = { Text("مدت آزمون") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f))
                    }
                    OutlinedTextField(h.provinceOffice, { updateH { copy(provinceOffice = it) } }, label = { Text("اداره کل آموزش و پرورش") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.districtOffice, { updateH { copy(districtOffice = it) } }, label = { Text("منطقه / ناحیه") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.schoolAndShift, { updateH { copy(schoolAndShift = it) } }, label = { Text("نام مدرسه / هنرستان") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.examInstruction, { updateH { copy(examInstruction = it) } }, label = { Text("تذکر و راهنمای آزمون") }, minLines = 2, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.footerMessage, { updateH { copy(footerMessage = it) } }, label = { Text("پیام پایین برگه") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                }
            }
        }

        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("لوگو و برچسب سربرگ", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (h.logoDataUrl.isNotBlank()) {
                            NetworkImageBox(
                                src = ApiConfig.resolveMediaUrl(baseUrl, h.logoDataUrl),
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(56.dp).clip(RoundedCornerShape(10.dp))
                            )
                        }
                        OutlinedButton(onClick = onPickLogo, shape = RoundedCornerShape(12.dp)) {
                            Icon(Icons.Rounded.Crop, null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("انتخاب و برش لوگو")
                        }
                        if (h.logoDataUrl.isNotBlank()) {
                            TextButton(onClick = { updateH { copy(logoDataUrl = "") } }) { Text("حذف") }
                        }
                    }
                    OutlinedTextField(h.logoBrandTitle, { updateH { copy(logoBrandTitle = it) } }, label = { Text("عنوان لوگو / موسسه") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(h.examBadgeText, { updateH { copy(examBadgeText = it) } }, label = { Text("برچسب ویژه (مثلاً نهایی)") }, singleLine = true, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
                }
            }
        }

        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("تنظیمات چاپ، فونت و چیدمان A4", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.weight(1f)) {
                            TarahDropdownField(
                                label = "فونت فارسی",
                                value = h.persianFont.ifBlank { "B Mitra" },
                                options = OFFICIAL_PERSIAN_FONTS,
                                onSelect = { f -> updateH { copy(persianFont = f) } }
                            )
                        }
                        Box(Modifier.weight(1f)) {
                            TarahDropdownField(
                                label = "فونت انگلیسی / کد",
                                value = h.englishFont.ifBlank { "Courier New" },
                                options = OFFICIAL_ENGLISH_FONTS,
                                onSelect = { f -> updateH { copy(englishFont = f) } }
                            )
                        }
                    }
                    Text("تراکم برگه:", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("normal" to "عادی", "compact" to "فشرده").forEach { (k, lbl) ->
                            FilterChip(selected = h.examDensity == k, onClick = { updateH { copy(examDensity = k) } }, label = { Text(lbl) })
                        }
                    }
                    Text("نوع ارقام:", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("auto" to "خودکار", "persian" to "فارسی ۱۲۳", "english" to "لاتین 123").forEach { (k, lbl) ->
                            FilterChip(selected = h.digitMode == k, onClick = { updateH { copy(digitMode = k) } }, label = { Text(lbl) })
                        }
                    }
                    Text("کادر امضای مصحح:", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("none" to "ندارد", "single" to "تکی", "double" to "دوتایی").forEach { (k, lbl) ->
                            FilterChip(selected = h.graderRowMode == k, onClick = { updateH { copy(graderRowMode = k) } }, label = { Text(lbl) })
                        }
                    }
                }
            }
        }

        item {
            Spacer(Modifier.height(12.dp))
        }
    }

    // Floating Save bar pinned inside the Header pane so users never have to scroll down to save
    Surface(
        modifier = Modifier
            .align(Alignment.BottomCenter)
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 10.dp),
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.97f),
        shadowElevation = if (hasUnsaved) 10.dp else 4.dp,
        border = BorderStroke(
            width = if (hasUnsaved) 1.5.dp else 1.dp,
            color = if (hasUnsaved) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = when {
                        saving -> "در حال ثبت در سرور..."
                        hasUnsaved -> "تغییرات سربرگ ذخیره نشده"
                        else -> "سربرگ هماهنگ با سرور"
                    },
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = if (hasUnsaved) MaterialTheme.colorScheme.primary else EduColors.MintAccent,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (hasUnsaved) "برای اعمال نهایی روی سرور ذخیره کنید" else "تغییرات جدید بدون ذخیره ثبت نمی‌شوند",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 10.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Button(
                onClick = { onSave(exam) },
                enabled = !saving,
                shape = RoundedCornerShape(14.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp)
            ) {
                if (saving) {
                    BuildingCubeLoader(cubeSize = 22.dp, onDarkBackdrop = true)
                } else {
                    Icon(Icons.Rounded.Save, null, modifier = Modifier.size(16.dp))
                }
                Spacer(Modifier.width(6.dp))
                Text(if (saving) "ذخیره..." else "ذخیره سربرگ", style = MaterialTheme.typography.labelLarge, maxLines = 1)
            }
        }
    }
    }
}

@Composable
private fun ExamQuestionsTab(
    exam: ExamDetail,
    baseUrl: String,
    savingOrder: Boolean = false,
    onEdit: (QuestionItem) -> Unit,
    onMoveUp: (Int) -> Unit,
    onMoveDown: (Int) -> Unit,
    onCommitOrder: (List<QuestionItem>) -> Unit,
    onDelete: (QuestionItem) -> Unit,
    onAdd: () -> Unit
) {
    val s = LocalAppStrings.current
    // Accordion state: all questions start COLLAPSED, click to animate open/closed!
    val expandedMap = remember { mutableStateMapOf<String, Boolean>() }

    // Drag-and-drop ordering state
    var orderedQuestions by remember(exam.id) { mutableStateOf(exam.questions) }
    var draggingId by remember { mutableStateOf<String?>(null) }
    var dragDeltaY by remember { mutableFloatStateOf(0f) }
    var hasMovedDuringDrag by remember { mutableStateOf(false) }

    LaunchedEffect(exam.questions, draggingId) {
        if (draggingId == null) {
            orderedQuestions = exam.questions
        }
    }

    val listState = rememberLazyListState()
    val haptic = LocalHapticFeedback.current
    val itemSpacingPx = with(LocalDensity.current) { 10.dp.toPx() }
    val currentOrdered by rememberUpdatedState(orderedQuestions)

    if (orderedQuestions.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.Center) {
            EduEmptyState(
                icon = Icons.Rounded.Description,
                message = "هنوز سوالی ثبت نشده است.",
                actionLabel = s.addQuestion,
                onAction = onAdd
            )
        }
        return
    }

    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (orderedQuestions.size > 1) {
            item(key = "reorder_hint") {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = EduColors.PrimaryBlue.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, EduColors.PrimaryBlue.copy(alpha = 0.22f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (savingOrder) {
                            BuildingCubeLoader(cubeSize = 20.dp)
                        } else {
                            Icon(Icons.Rounded.DragIndicator, null, tint = EduColors.PrimaryBlue, modifier = Modifier.size(18.dp))
                        }
                        Text(
                            text = if (savingOrder) "در حال ذخیره ترتیب جدید سوالات در سرور..."
                            else "برای تغییر ترتیب، دستگیره کنار سوال را نگه دارید و جابجا کنید (ذخیره خودکار در سرور).",
                            style = MaterialTheme.typography.labelSmall,
                            color = EduColors.PrimaryBlue,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        itemsIndexed(orderedQuestions, key = { _, q -> q.id }) { idx, q ->
            val isExpanded = expandedMap[q.id] == true
            val isDragging = draggingId == q.id
            val hasTable = q.tables.isNotEmpty() || q.prompt.contains("[[TABLE") || q.codeBlock.contains("[[TABLE")
            val hasImg = q.images.isNotEmpty() || q.prompt.contains("{{IMG:")
            val hasMatching = parseMatchingData(q) != null

            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(
                    width = if (isDragging) 2.dp else if (isExpanded) 1.5.dp else 1.dp,
                    color = if (isDragging || isExpanded) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outlineVariant
                ),
                shadowElevation = if (isDragging) 10.dp else if (isExpanded) 2.dp else 0.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .zIndex(if (isDragging) 2f else 0f)
                    .graphicsLayer {
                        translationY = if (isDragging) dragDeltaY else 0f
                        scaleX = if (isDragging) 1.02f else 1f
                        scaleY = if (isDragging) 1.02f else 1f
                        alpha = if (isDragging) 0.96f else 1f
                    }
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    // Compact Collapsed Header (Tap to Expand/Collapse, Long-press handle to Drag & Reorder!)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(enabled = draggingId == null) { expandedMap[q.id] = !isExpanded }
                            .padding(start = 6.dp, end = 12.dp, top = 12.dp, bottom = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        // Drag handle (long press + drag up/down)
                        if (orderedQuestions.size > 1) {
                            Box(
                                modifier = Modifier
                                    .size(width = 28.dp, height = 38.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (isDragging) EduColors.PrimaryBlue.copy(alpha = 0.14f) else Color.Transparent)
                                    .pointerInput(q.id) {
                                        detectDragGesturesAfterLongPress(
                                            onDragStart = {
                                                draggingId = q.id
                                                dragDeltaY = 0f
                                                hasMovedDuringDrag = false
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            },
                                            onDrag = { change, dragAmount ->
                                                change.consume()
                                                dragDeltaY += dragAmount.y
                                                val items = listState.layoutInfo.visibleItemsInfo
                                                val draggingInfo = items.firstOrNull { it.key == q.id } ?: return@detectDragGesturesAfterLongPress
                                                val draggedCenter = draggingInfo.offset + draggingInfo.size / 2f + dragDeltaY
                                                val list = currentOrdered
                                                val fromIdx = list.indexOfFirst { it.id == q.id }
                                                if (fromIdx < 0) return@detectDragGesturesAfterLongPress

                                                val targetInfo = items.firstOrNull { info ->
                                                    val k = info.key as? String ?: return@firstOrNull false
                                                    if (k == q.id) return@firstOrNull false
                                                    val toIdxCandidate = list.indexOfFirst { it.id == k }
                                                    if (toIdxCandidate < 0) return@firstOrNull false
                                                    val mid = info.offset + info.size / 2f
                                                    (toIdxCandidate > fromIdx && draggedCenter > mid) ||
                                                        (toIdxCandidate < fromIdx && draggedCenter < mid)
                                                }

                                                if (targetInfo != null) {
                                                    val targetKey = targetInfo.key as String
                                                    val toIdx = list.indexOfFirst { it.id == targetKey }
                                                    if (toIdx >= 0 && toIdx != fromIdx) {
                                                        val mutable = list.toMutableList()
                                                        val moved = mutable.removeAt(fromIdx)
                                                        mutable.add(toIdx, moved)
                                                        val stepShift = targetInfo.size.toFloat() + itemSpacingPx
                                                        dragDeltaY += if (toIdx > fromIdx) -stepShift else stepShift
                                                        orderedQuestions = mutable
                                                        hasMovedDuringDrag = true
                                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    }
                                                }
                                            },
                                            onDragEnd = {
                                                val shouldSave = hasMovedDuringDrag
                                                val finalList = currentOrdered
                                                draggingId = null
                                                dragDeltaY = 0f
                                                hasMovedDuringDrag = false
                                                if (shouldSave) {
                                                    onCommitOrder(finalList)
                                                }
                                            },
                                            onDragCancel = {
                                                val shouldSave = hasMovedDuringDrag
                                                val finalList = currentOrdered
                                                draggingId = null
                                                dragDeltaY = 0f
                                                hasMovedDuringDrag = false
                                                if (shouldSave) {
                                                    onCommitOrder(finalList)
                                                }
                                            }
                                        )
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.DragIndicator,
                                    contentDescription = "جابجایی ترتیب سوال",
                                    tint = if (isDragging) EduColors.PrimaryBlue else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f),
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        } else {
                            Spacer(Modifier.width(6.dp))
                        }

                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (isDragging || isExpanded) EduColors.PrimaryBlue else MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.size(32.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = toPersianDigits("${idx + 1}"),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    color = if (isDragging || isExpanded) Color.White else MaterialTheme.colorScheme.primary
                                )
                            }
                        }

                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(
                                text = cleanQuestionSnippet(q.prompt),
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = if (isExpanded || isDragging) FontWeight.Bold else FontWeight.Medium,
                                maxLines = if (isExpanded) 2 else 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                EduTagBadge("${toPersianDigits(q.score.ifBlank { "1" })} نمره", EduColors.MintAccent.copy(alpha = 0.14f), EduColors.MintAccent)
                                if (hasImg) EduTagBadge("تصویر", EduColors.BrightMagenta.copy(alpha = 0.14f), EduColors.BrightMagenta)
                                if (hasTable) EduTagBadge("جدول", EduColors.Terracotta.copy(alpha = 0.14f), EduColors.Terracotta)
                                if (hasMatching) EduTagBadge("وصل‌کردنی", EduColors.DeepIndigo.copy(alpha = 0.14f), EduColors.DeepIndigo)
                            }
                        }

                        Icon(
                            imageVector = if (isExpanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    // Smooth Animated Expanded Body!
                    AnimatedVisibility(
                        visible = isExpanded,
                        enter = expandVertically() + fadeIn(),
                        exit = shrinkVertically() + fadeOut()
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(MaterialTheme.colorScheme.background.copy(alpha = 0.55f))
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            // Full Rich Prompt + inline [[TABLE ...]] + inline {{IMG:...}} + LaTeX!
                            RichFormattedText(
                                text = q.prompt,
                                fontSize = 13.5.sp,
                                digitMode = if (exam.header.digitMode == "auto") "persian" else exam.header.digitMode,
                                baseUrl = baseUrl
                            )
                            if (q.codeBlock.isNotBlank()) {
                                LtrCodeBlockView(q.codeBlock, compact = true, baseUrl = baseUrl)
                            }
                            if (q.images.isNotEmpty()) {
                                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    q.images.forEach { img ->
                                        NetworkImageBox(
                                            src = ApiConfig.resolveMediaUrl(baseUrl, img.effectiveSrc),
                                            contentScale = ContentScale.Fit,
                                            modifier = Modifier.height(90.dp).width(120.dp).clip(RoundedCornerShape(10.dp))
                                        )
                                    }
                                }
                            }
                            q.tables.forEach { tbl ->
                                val mat = remember(tbl) { tbl.matrix() }
                                if (mat.isNotEmpty()) {
                                    NativeInlineTableView(
                                        table = ParsedInlineTable(
                                            widthPercent = tbl.widthPercent.coerceIn(35, 100),
                                            align = tbl.align,
                                            headerRow = tbl.headerRow,
                                            isLtr = tbl.direction.equals("ltr", ignoreCase = true),
                                            outerBorder = tbl.outerBorder,
                                            innerBorder = tbl.innerBorder,
                                            rows = mat
                                        ),
                                        baseUrl = baseUrl,
                                        fontSize = 11.sp
                                    )
                                }
                            }
                            if (q.optionStyle != "none") {
                                val nonEmpty = q.options.filter { it.isNotBlank() }
                                if (nonEmpty.isNotEmpty()) {
                                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        nonEmpty.forEachIndexed { oi, opt ->
                                            Text("• ${toPersianDigits("${oi + 1}")}) $opt", style = MaterialTheme.typography.bodySmall)
                                        }
                                    }
                                }
                            }

                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            // Action Buttons Row
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row {
                                    IconButton(onClick = { onMoveUp(idx) }, enabled = idx > 0, modifier = Modifier.size(34.dp)) {
                                        Icon(Icons.Rounded.ArrowUpward, null, modifier = Modifier.size(18.dp))
                                    }
                                    IconButton(onClick = { onMoveDown(idx) }, enabled = idx < orderedQuestions.lastIndex, modifier = Modifier.size(34.dp)) {
                                        Icon(Icons.Rounded.ArrowDownward, null, modifier = Modifier.size(18.dp))
                                    }
                                    IconButton(onClick = { onDelete(q) }, modifier = Modifier.size(34.dp)) {
                                        Icon(Icons.Rounded.Delete, null, tint = EduColors.Terracotta, modifier = Modifier.size(18.dp))
                                    }
                                }
                                Button(
                                    onClick = { onEdit(q) },
                                    shape = RoundedCornerShape(12.dp),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                                ) {
                                    Icon(Icons.Rounded.Edit, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("ویرایش کامل سوال", style = MaterialTheme.typography.labelMedium)
                                }
                            }
                        }
                    }
                }
            }
        }
        item { Spacer(Modifier.height(78.dp)) }
    }
}

/**
 * FULL-SCREEN PROFESSIONAL QUESTION EDITOR (no popup AlertDialog!).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun QuestionEditorFullScreen(
    initial: QuestionItem,
    isNew: Boolean,
    questionNumber: Int,
    persianFont: String,
    englishFont: String,
    digitMode: String,
    baseUrl: String,
    onRequestImageCrop: ((String) -> Unit) -> Unit,
    onBack: () -> Unit,
    onSave: (QuestionItem) -> Unit
) {
    val s = LocalAppStrings.current
    val initialAns = remember(initial) { initial.parsedAnswer() }

    var prompt by remember { mutableStateOf(initial.prompt) }
    var score by remember { mutableStateOf(initial.score) }
    var codeBlock by remember { mutableStateOf(initial.codeBlock) }
    var optionStyle by remember { mutableStateOf(initial.optionStyle) }
    var optionLayout by remember { mutableStateOf(initial.optionLayout) }
    var opt0 by remember { mutableStateOf(initial.options.getOrElse(0) { "" }) }
    var opt1 by remember { mutableStateOf(initial.options.getOrElse(1) { "" }) }
    var opt2 by remember { mutableStateOf(initial.options.getOrElse(2) { "" }) }
    var opt3 by remember { mutableStateOf(initial.options.getOrElse(3) { "" }) }
    var correctOpt by remember { mutableIntStateOf(initialAns.correctOption ?: 0) }
    var answerText by remember { mutableStateOf(initialAns.answerText) }
    var blankLines by remember { mutableStateOf(initial.blankLines.toString()) }
    var images by remember { mutableStateOf(initial.images) }
    var afterImagesText by remember { mutableStateOf(initial.afterImagesText) }
    var tables by remember { mutableStateOf(initial.tables) }
    var matchingData by remember { mutableStateOf(parseMatchingData(initial)) }

    val promptCtrl = rememberVisualBlockEditorController(prompt)
    val codeCtrl = rememberVisualBlockEditorController(codeBlock)
    val answerCtrl = rememberVisualBlockEditorController(answerText)

    var showTableDialog by remember { mutableStateOf(false) }
    var editingStructuredTableIdx by remember { mutableStateOf<Int?>(null) }
    var editingInlineTable by remember { mutableStateOf<Triple<String, String?, InlineTableMatch>?>(null) } // (target, blockId, match)
    var tableInsertTarget by remember { mutableStateOf("prompt") }
    var showFormulaDialog by remember { mutableStateOf(false) }
    var formulaInsertTarget by remember { mutableStateOf("prompt") }
    var editingFormulaInitialLatex by remember { mutableStateOf("") }
    var editingFormulaBlockId by remember { mutableStateOf<String?>(null) }
    var showShapeStudioTab by remember { mutableStateOf<Int?>(null) }
    var shapeInsertTarget by remember { mutableStateOf("prompt") }
    var showMatchingDialog by remember { mutableStateOf(false) }
    var matchingInsertTarget by remember { mutableStateOf("prompt") }

    fun controllerFor(target: String) = when (target) {
        "prompt" -> promptCtrl
        "codeBlock" -> codeCtrl
        "answer" -> answerCtrl
        else -> null
    }

    fun setterFor(target: String): ((String) -> Unit)? = when (target) {
        "prompt" -> { v -> prompt = v }
        "codeBlock" -> { v -> codeBlock = v }
        "answer" -> { v -> answerText = v }
        else -> null
    }

    fun insertBlockIntoTarget(target: String, kind: EditorBlockKind, token: String) {
        val ctrl = controllerFor(target)
        val setFn = setterFor(target)
        if (ctrl != null && setFn != null) {
            ctrl.insertBlockAtCursor(kind, token, setFn)
        } else {
            when (target) {
                "opt0" -> opt0 = if (opt0.isBlank()) token else "$opt0 $token"
                "opt1" -> opt1 = if (opt1.isBlank()) token else "$opt1 $token"
                "opt2" -> opt2 = if (opt2.isBlank()) token else "$opt2 $token"
                "opt3" -> opt3 = if (opt3.isBlank()) token else "$opt3 $token"
                else -> promptCtrl.insertBlockAtCursor(kind, token) { prompt = it }
            }
        }
    }

    fun appendToField(target: String, snippet: String) {
        if (snippet.isBlank()) return
        val ctrl = controllerFor(target)
        val setFn = setterFor(target)
        if (ctrl != null && setFn != null) {
            ctrl.insertAtCursor(snippet, setFn)
            return
        }
        when (target) {
            "opt0" -> opt0 = if (opt0.isBlank()) snippet else "$opt0 $snippet"
            "opt1" -> opt1 = if (opt1.isBlank()) snippet else "$opt1 $snippet"
            "opt2" -> opt2 = if (opt2.isBlank()) snippet else "$opt2 $snippet"
            "opt3" -> opt3 = if (opt3.isBlank()) snippet else "$opt3 $snippet"
            else -> promptCtrl.insertAtCursor(snippet) { prompt = it }
        }
    }

    fun openImageFor(target: String) {
        onRequestImageCrop { dataUrl ->
            val w = if (target == "prompt") 180 else 150
            insertBlockIntoTarget(target, EditorBlockKind.IMAGE, "{{IMG:$w:$dataUrl}}")
        }
    }

    fun openTableFor(target: String) {
        editingStructuredTableIdx = null
        editingInlineTable = null
        tableInsertTarget = target
        showTableDialog = true
    }

    fun openFormulaFor(target: String, initialLatex: String = "", blockId: String? = null) {
        formulaInsertTarget = target
        editingFormulaInitialLatex = initialLatex
        editingFormulaBlockId = blockId
        showFormulaDialog = true
    }

    fun openMatchingFor(target: String) {
        matchingInsertTarget = target
        showMatchingDialog = true
    }

    fun openShapeFor(target: String, tab: Int) {
        shapeInsertTarget = target
        showShapeStudioTab = tab
    }

    BackHandler { onBack() }

    fun buildUpdated(): QuestionItem {
        val matchingJson = matchingData?.takeIf { it.pairs.isNotEmpty() }?.let { md ->
            val map = linkedMapOf<String, Any>(
                "enabled" to true,
                "direction" to "rtl",
                "rightTitle" to md.leftTitle.ifBlank { "ستون الف" },
                "leftTitle" to md.rightTitle.ifBlank { "ستون ب" },
                "rightItems" to md.pairs.map { it.left },
                "leftItems" to md.pairs.map { it.right },
                "showColumnTitles" to true,
                "outerBorder" to true,
                "innerBorder" to true,
                "showAnswerBox" to md.showAnswerBox
            )
            Gson().toJsonTree(map)
        }
        return initial.copy(
            prompt = prompt.trim(),
            score = score.ifBlank { "1" },
            codeBlock = codeBlock,
            optionStyle = optionStyle,
            optionLayout = optionLayout,
            options = listOf(opt0, opt1, opt2, opt3),
            blankLines = blankLines.toIntOrNull() ?: 0,
            images = images,
            afterImagesText = afterImagesText,
            tables = tables,
            matching = matchingJson
        ).withAnswer(
            QuestionAnswer(
                kind = if (optionStyle == "none") "descriptive" else "mcq",
                correctOption = if (optionStyle == "none") null else correctOpt,
                answerText = answerText
            )
        )
    }

    val liveDraftQuestion = buildUpdated()

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.surface),
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "برگشت")
                    }
                },
                title = {
                    Text(
                        if (isNew) s.addQuestion else s.editQuestion,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                },
                actions = {
                    Button(
                        enabled = prompt.isNotBlank() || images.isNotEmpty() || tables.isNotEmpty(),
                        onClick = { onSave(buildUpdated()) },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.padding(end = 8.dp)
                    ) {
                        Icon(Icons.Rounded.CheckCircle, null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(s.save)
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Card 1: Main Prompt Editor with inline compact icon toolbar & attached previews
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("متن و فرمول سوال", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        Spacer(Modifier.width(6.dp))
                        CompactInsertIconToolbar(
                            onImage = { openImageFor("prompt") },
                            onTable = { openTableFor("prompt") },
                            onFormula = { openFormulaFor("prompt") },
                            onGraph = { openShapeFor("prompt", 0) },
                            onShape = { openShapeFor("prompt", 2) },
                            onMatching = { openMatchingFor("prompt") }
                        )
                    }
                    VisualBlockRichEditor(
                        value = prompt,
                        onValueChange = { prompt = it },
                        controller = promptCtrl,
                        placeholder = s.questionPrompt,
                        isLtr = false,
                        minHeightDp = 128,
                        baseUrl = baseUrl,
                        matchingData = matchingData,
                        onOpenFormulaStudio = { initTex, blkId -> openFormulaFor("prompt", initTex, blkId) },
                        onEditTableBlock = { blkId, match ->
                            editingStructuredTableIdx = null
                            editingInlineTable = Triple("prompt", blkId, match)
                            showTableDialog = true
                        },
                        onEditMatchingBlock = { openMatchingFor("prompt") },
                        onDeleteMatchingBlock = {
                            matchingData = null
                            codeBlock = codeBlock.replace("\n[[MATCHING]]\n", "\n").replace("[[MATCHING]]", "").trim()
                        }
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(score, { score = it }, label = { Text(s.questionScore) }, singleLine = true, shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f))
                        OutlinedTextField(blankLines, { blankLines = it.filter { c -> c.isDigit() } }, label = { Text(s.blankLinesLabel) }, singleLine = true, shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f))
                    }

                    if (images.isNotEmpty()) {
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            images.forEachIndexed { idx, img ->
                                Box {
                                    NetworkImageBox(
                                        src = ApiConfig.resolveMediaUrl(baseUrl, img.effectiveSrc),
                                        contentScale = ContentScale.Fit,
                                        modifier = Modifier.size(92.dp).clip(RoundedCornerShape(12.dp))
                                    )
                                    IconButton(
                                        onClick = { images = images.filterIndexed { i, _ -> i != idx } },
                                        modifier = Modifier.size(26.dp).align(Alignment.TopEnd).background(Color.Black.copy(alpha = 0.65f), RoundedCornerShape(8.dp))
                                    ) {
                                        Icon(Icons.Rounded.Delete, null, tint = Color.White, modifier = Modifier.size(15.dp))
                                    }
                                }
                            }
                        }
                        OutlinedTextField(afterImagesText, { afterImagesText = it }, label = { Text("متن بعد از تصاویر (اختیاری)") }, singleLine = true, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth())
                    }

                    // Legacy structured tables (from older exams) with quick "درج در متن" migration button
                    tables.forEachIndexed { idx, t ->
                        val mat = t.matrix()
                        val parsedLegacy = ParsedInlineTable(t.widthPercent, t.align, t.headerRow, t.direction == "ltr", t.outerBorder, t.innerBorder, mat)
                        Surface(shape = RoundedCornerShape(12.dp), color = MaterialTheme.colorScheme.background, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        "جدول ${toPersianDigits("${idx + 1}")} (${toPersianDigits("${t.rowCount}")}×${toPersianDigits("${t.colCount}")})",
                                        style = MaterialTheme.typography.labelLarge,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Row(horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
                                        TextButton(
                                            onClick = {
                                                val tok = serializeInlineTableToken(parsedLegacy, "center")
                                                insertBlockIntoTarget("prompt", EditorBlockKind.TABLE, tok)
                                                tables = tables.filterIndexed { i, _ -> i != idx }
                                            },
                                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)
                                        ) { Text("درج در متن", fontSize = 11.sp, maxLines = 1) }
                                        IconButton(onClick = {
                                            editingInlineTable = null
                                            editingStructuredTableIdx = idx
                                            showTableDialog = true
                                        }, modifier = Modifier.size(30.dp)) {
                                            Icon(Icons.Rounded.Edit, "ویرایش جدول", modifier = Modifier.size(16.dp), tint = EduColors.PrimaryBlue)
                                        }
                                        IconButton(onClick = { tables = tables.filterIndexed { i, _ -> i != idx } }, modifier = Modifier.size(30.dp)) {
                                            Icon(Icons.Rounded.Delete, "حذف", modifier = Modifier.size(16.dp), tint = EduColors.Terracotta)
                                        }
                                    }
                                }
                                if (mat.isNotEmpty()) {
                                    NativeInlineTableView(
                                        table = parsedLegacy,
                                        baseUrl = baseUrl,
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }
                    }

                    // Show external legacy matching card ONLY if [[MATCHING]] is NOT already inline anywhere
                    val hasInlineMatchingAnywhere = prompt.contains("[[MATCHING]]") || codeBlock.contains("[[MATCHING]]") || afterImagesText.contains("[[MATCHING]]")
                    if (!hasInlineMatchingAnywhere) {
                        matchingData?.let { md ->
                            VisualMatchingPreviewCard(
                                data = md,
                                isInlineInPrompt = false,
                                onMoveIntoPrompt = { insertBlockIntoTarget("prompt", EditorBlockKind.MATCHING, "[[MATCHING]]") },
                                onEdit = { openMatchingFor("prompt") },
                                onDelete = { matchingData = null }
                            )
                        }
                    }
                }
            }

            // Card 2: Question Type & Options (with inline icon-only toolbar on every option like the web editor!)
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(s.questionType, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    val primaryTypeLabel = when (optionStyle) {
                        "abcd_fa", "abcd_en" -> "چهارگزینه‌ای"
                        "tf_fa", "tf_en" -> "درست و نادرست"
                        else -> "تشریحی"
                    }
                    TarahDropdownField(
                        label = "نوع سوال",
                        value = primaryTypeLabel,
                        options = listOf("تشریحی", "چهارگزینه‌ای", "درست و نادرست"),
                        onSelect = { chosen ->
                            optionStyle = when (chosen) {
                                "چهارگزینه‌ای" -> if (optionStyle == "abcd_en") "abcd_en" else "abcd_fa"
                                "درست و نادرست" -> if (optionStyle == "tf_en") "tf_en" else "tf_fa"
                                else -> "none"
                            }
                        }
                    )
                    if (optionStyle == "abcd_fa" || optionStyle == "abcd_en") {
                        TarahDropdownField(
                            label = "نوع نمایش گزینه‌ها",
                            value = if (optionStyle == "abcd_en") "A / B / C / D (انگلیسی)" else "الف / ب / ج / د (فارسی)",
                            options = listOf("الف / ب / ج / د (فارسی)", "A / B / C / D (انگلیسی)"),
                            onSelect = { chosen ->
                                optionStyle = if (chosen.startsWith("A / B")) "abcd_en" else "abcd_fa"
                            }
                        )
                    } else if (optionStyle == "tf_fa" || optionStyle == "tf_en") {
                        TarahDropdownField(
                            label = "عنوان گزینه‌های درست و نادرست",
                            value = if (optionStyle == "tf_en") "True / False (انگلیسی)" else "درست / نادرست (فارسی)",
                            options = listOf("درست / نادرست (فارسی)", "True / False (انگلیسی)"),
                            onSelect = { chosen ->
                                optionStyle = if (chosen.startsWith("True")) "tf_en" else "tf_fa"
                            }
                        )
                    }
                    if (optionStyle == "abcd_fa" || optionStyle == "abcd_en") {
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf("auto" to "خودکار", "row" to "افقی", "grid" to "دوتایی", "stack" to "عمودی").forEach { (k, lbl) ->
                                FilterChip(selected = optionLayout == k, onClick = { optionLayout = k }, label = { Text(lbl, style = MaterialTheme.typography.labelSmall) })
                            }
                        }
                        val optLabels = if (optionStyle == "abcd_en") listOf("گزینه 1 (a)", "گزینه 2 (b)", "گزینه 3 (c)", "گزینه 4 (d)")
                            else listOf("گزینه ۱ (الف)", "گزینه ۲ (ب)", "گزینه ۳ (ج)", "گزینه ۴ (د)")
                        listOf(
                            "opt0" to (opt0 to { v: String -> opt0 = v }),
                            "opt1" to (opt1 to { v: String -> opt1 = v }),
                            "opt2" to (opt2 to { v: String -> opt2 = v }),
                            "opt3" to (opt3 to { v: String -> opt3 = v })
                        ).forEachIndexed { idx, (key, pair) ->
                            val (valStr, setter) = pair
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        RadioButton(selected = correctOpt == idx, onClick = { correctOpt = idx }, modifier = Modifier.size(32.dp))
                                        Text(optLabels[idx], style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                                    }
                                    CompactInsertIconToolbar(
                                        onImage = { openImageFor(key) },
                                        onTable = { openTableFor(key) },
                                        onFormula = { openFormulaFor(key) },
                                        onGraph = { openShapeFor(key, 0) },
                                        onShape = { openShapeFor(key, 2) }
                                    )
                                }
                                OutlinedTextField(
                                    value = valStr,
                                    onValueChange = setter,
                                    placeholder = { Text("متن ${optLabels[idx]}...") },
                                    singleLine = false,
                                    maxLines = 3,
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                if (valStr.contains("[[TABLE") || valStr.contains("{{IMG:") || valStr.contains("$")) {
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = MaterialTheme.colorScheme.background,
                                        border = BorderStroke(0.8.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        RichFormattedText(
                                            text = valStr,
                                            baseUrl = baseUrl,
                                            fontSize = 11.sp,
                                            modifier = Modifier.padding(8.dp)
                                        )
                                    }
                                }
                            }
                        }
                    } else if (optionStyle.startsWith("tf")) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            FilterChip(selected = correctOpt == 0, onClick = { correctOpt = 0 }, label = { Text(if (optionStyle == "tf_fa") "درست" else "True") })
                            FilterChip(selected = correctOpt == 1, onClick = { correctOpt = 1 }, label = { Text(if (optionStyle == "tf_fa") "نادرست" else "False") })
                        }
                    }
                }
            }

            // Card 3: Code / English Text & Answer Key (each with its own inline icon toolbar!)
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("کد / متن انگلیسی", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        Spacer(Modifier.width(6.dp))
                        CompactInsertIconToolbar(
                            onImage = { openImageFor("codeBlock") },
                            onTable = { openTableFor("codeBlock") },
                            onFormula = { openFormulaFor("codeBlock") },
                            onGraph = { openShapeFor("codeBlock", 0) },
                            onShape = { openShapeFor("codeBlock", 2) },
                            onMatching = { openMatchingFor("codeBlock") }
                        )
                    }
                    VisualBlockRichEditor(
                        value = codeBlock,
                        onValueChange = { codeBlock = it },
                        controller = codeCtrl,
                        placeholder = s.codeBlockLabel,
                        isLtr = true,
                        minHeightDp = 110,
                        baseUrl = baseUrl,
                        matchingData = matchingData,
                        onOpenFormulaStudio = { initTex, blkId -> openFormulaFor("codeBlock", initTex, blkId) },
                        onEditTableBlock = { blkId, match ->
                            editingStructuredTableIdx = null
                            editingInlineTable = Triple("codeBlock", blkId, match)
                            showTableDialog = true
                        },
                        onEditMatchingBlock = { openMatchingFor("codeBlock") },
                        onDeleteMatchingBlock = {
                            matchingData = null
                            prompt = prompt.replace("\n[[MATCHING]]\n", "\n").replace("[[MATCHING]]", "").trim()
                        }
                    )

                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("پاسخ‌نامه تشریحی", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        Spacer(Modifier.width(6.dp))
                        CompactInsertIconToolbar(
                            onImage = { openImageFor("answer") },
                            onTable = { openTableFor("answer") },
                            onFormula = { openFormulaFor("answer") },
                            onGraph = { openShapeFor("answer", 0) },
                            onShape = { openShapeFor("answer", 2) }
                        )
                    }
                    VisualBlockRichEditor(
                        value = answerText,
                        onValueChange = { answerText = it },
                        controller = answerCtrl,
                        placeholder = s.answerLabel,
                        isLtr = false,
                        minHeightDp = 92,
                        baseUrl = baseUrl,
                        matchingData = null,
                        onOpenFormulaStudio = { initTex, blkId -> openFormulaFor("answer", initTex, blkId) },
                        onEditTableBlock = { blkId, match ->
                            editingStructuredTableIdx = null
                            editingInlineTable = Triple("answer", blkId, match)
                            showTableDialog = true
                        },
                        onEditMatchingBlock = {},
                        onDeleteMatchingBlock = {}
                    )
                }
            }

            // LIVE REAL-TIME SINGLE-QUESTION A4 PREVIEW (updates immediately without saving!)
            LiveQuestionA4Preview(
                question = liveDraftQuestion,
                matchingData = matchingData,
                questionNumber = questionNumber,
                persianFont = persianFont,
                englishFont = englishFont,
                digitMode = digitMode,
                baseUrl = baseUrl
            )

            Button(
                enabled = prompt.isNotBlank() || images.isNotEmpty() || tables.isNotEmpty() || matchingData != null,
                onClick = { onSave(buildUpdated()) },
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Icon(Icons.Rounded.Save, null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("ذخیره سوال")
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    if (showTableDialog) {
        val inlineTarget = editingInlineTable
        val structIdx = editingStructuredTableIdx
        val initParsed: ParsedInlineTable? = when {
            inlineTarget != null -> inlineTarget.third.parsed
            structIdx != null -> tables.getOrNull(structIdx)?.let { t ->
                ParsedInlineTable(t.widthPercent, t.align, t.headerRow, t.direction == "ltr", t.outerBorder, t.innerBorder, t.matrix())
            }
            else -> null
        }
        val initCellAlign = inlineTarget?.third?.cellAlign ?: "center"
        VisualTableEditorDialog(
            initialTable = initParsed,
            initialCellAlign = initCellAlign,
            title = if (initParsed == null) "ساخت و درج جدول بردردار" else "ویرایش جدول سوال",
            baseUrl = baseUrl,
            onRequestImageCrop = onRequestImageCrop,
            onDismiss = {
                showTableDialog = false
                editingInlineTable = null
                editingStructuredTableIdx = null
            },
            onConfirm = { parsed, cellAlign, structured ->
                when {
                    inlineTarget != null -> {
                        val (target, blkId, matchObj) = inlineTarget
                        val updatedToken = serializeInlineTableToken(parsed, cellAlign)
                        val ctrl = controllerFor(target)
                        val setFn = setterFor(target)
                        if (ctrl != null && setFn != null && blkId != null) {
                            ctrl.replaceBlockRaw(blkId, updatedToken, setFn)
                        } else if (ctrl != null && setFn != null) {
                            ctrl.replaceFirstMatchingRaw(matchObj.fullToken, updatedToken, setFn)
                        } else {
                            when (target) {
                                "codeBlock" -> codeBlock = codeBlock.replaceFirst(matchObj.fullToken, updatedToken)
                                "answer" -> answerText = answerText.replaceFirst(matchObj.fullToken, updatedToken)
                                else -> prompt = prompt.replaceFirst(matchObj.fullToken, updatedToken)
                            }
                        }
                    }
                    structIdx != null -> {
                        tables = tables.mapIndexed { i, old -> if (i == structIdx) structured.copy(id = old.id) else old }
                    }
                    else -> {
                        val tok = serializeInlineTableToken(parsed, cellAlign)
                        insertBlockIntoTarget(tableInsertTarget, EditorBlockKind.TABLE, tok)
                    }
                }
                showTableDialog = false
                editingInlineTable = null
                editingStructuredTableIdx = null
            }
        )
    }

    if (showFormulaDialog) {
        MathFormulaEditorDialog(
            initialLatex = editingFormulaInitialLatex,
            onDismiss = {
                showFormulaDialog = false
                editingFormulaInitialLatex = ""
                editingFormulaBlockId = null
            },
            onInsert = { snippet ->
                val blkId = editingFormulaBlockId
                val ctrl = controllerFor(formulaInsertTarget)
                val setFn = setterFor(formulaInsertTarget)
                if (blkId != null && ctrl != null && setFn != null) {
                    ctrl.replaceBlockRaw(blkId, snippet.trim(), setFn)
                } else {
                    appendToField(formulaInsertTarget, snippet)
                }
                showFormulaDialog = false
                editingFormulaInitialLatex = ""
                editingFormulaBlockId = null
            }
        )
    }

    showShapeStudioTab?.let { startTab ->
        ShapeAndGraphStudioDialog(
            initialTab = startTab,
            onDismiss = { showShapeStudioTab = null },
            onInsertImage = { dataUrl, caption ->
                insertBlockIntoTarget(shapeInsertTarget, EditorBlockKind.IMAGE, "{{IMG:180:$dataUrl}}")
                showShapeStudioTab = null
            }
        )
    }

    if (showMatchingDialog) {
        MatchingBuilderDialog(
            initial = matchingData ?: MatchingBlockData(),
            onDismiss = { showMatchingDialog = false },
            onSave = { data ->
                matchingData = data
                val alreadyInline = prompt.contains("[[MATCHING]]") ||
                    codeBlock.contains("[[MATCHING]]") ||
                    afterImagesText.contains("[[MATCHING]]")
                if (!alreadyInline) {
                    insertBlockIntoTarget(matchingInsertTarget, EditorBlockKind.MATCHING, "[[MATCHING]]")
                }
                showMatchingDialog = false
            }
        )
    }
}

@Composable
private fun ExamExportsTab(
    exam: ExamDetail,
    session: SessionState,
    repository: TarrahRepository,
    onMessage: (String, Uri?, String?) -> Unit
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var busyFmt by remember { mutableStateOf<String?>(null) }

    val isAdmin = session.user?.isSuperAdmin == true
    val exports = buildList {
        add(Triple("pdf", "دانلود مستقیم PDF برگه آزمون (تهیه روی سرور)", "application/pdf"))
        add(Triple("answer_pdf", "دانلود مستقیم PDF پاسخ‌نامه کلید (تهیه روی سرور)", "application/pdf"))
        add(Triple("sheet_pdf", "دانلود مستقیم PDF برگ پاسخ دانش‌آموز (تهیه روی سرور)", "application/pdf"))
        add(Triple("docx", "خروجی Word استاندارد (.docx)", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
        add(Triple("doc", "خروجی Word قدیمی (.doc)", "application/msword"))
        add(Triple("excel", "خروجی اکسل (CSV / UTF-8)", "text/csv"))
        if (isAdmin) add(Triple("html", "خروجی HTML قابل چاپ", "text/html"))
        add(Triple("answer_docx", "پاسخ‌نامه کلید Word (.docx)", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
        if (isAdmin) add(Triple("answer_html", "پاسخ‌نامه کلید HTML", "text/html"))
        add(Triple("sheet_docx", "برگ پاسخ دانش‌آموز Word (.docx)", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
        if (isAdmin) add(Triple("sheet_html", "برگ پاسخ دانش‌آموز HTML", "text/html"))
    }

    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.35f))
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(s.exportCenterTitle, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(
                            "همه فایل‌ها از جمله PDF روی سرور ساخته شده و مستقیماً در پوشه ${session.storageTarget.folderPath} دانلود و ذخیره می‌شوند.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            itemsIndexed(exports) { _, (fmt, label, mime) ->
                val isPdf = fmt.endsWith("pdf")
                val icon = when {
                    isPdf -> Icons.Rounded.PictureAsPdf
                    fmt.contains("excel") -> Icons.Rounded.TableView
                    fmt.contains("json") -> Icons.Rounded.Code
                    fmt.contains("html") -> Icons.Rounded.Description
                    else -> Icons.Rounded.Download
                }
                val ext = when (fmt) {
                    "pdf", "answer_pdf", "sheet_pdf" -> "pdf"
                    "excel" -> "csv"
                    "docx", "answer_docx", "sheet_docx" -> "docx"
                    "doc" -> "doc"
                    "json" -> "json"
                    else -> "html"
                }
                val accentColor = if (isPdf) Color(0xFFDC2626) else MaterialTheme.colorScheme.primary
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(
                        width = if (isPdf) 1.2.dp else 1.dp,
                        color = if (isPdf) Color(0xFFDC2626).copy(alpha = 0.35f) else MaterialTheme.colorScheme.outlineVariant
                    ),
                    modifier = Modifier.fillMaxWidth().clickable(enabled = busyFmt == null) {
                        busyFmt = fmt
                        scope.launch {
                            val bytesResult = if (fmt == "json") {
                                Result.success(repository.toJson(exam).toByteArray(Charsets.UTF_8))
                            } else {
                                repository.downloadExamExport(exam.id, fmt)
                            }
                            busyFmt = null
                            bytesResult.onSuccess { bytes ->
                                val fileName = "exam_${exam.id}_${fmt}_${System.currentTimeMillis() / 1000}.$ext"
                                FileStorageHelper.saveBytes(context, fileName, mime, bytes, session.storageTarget)
                                    .onSuccess { saved -> onMessage("${s.savedToFolder} ${saved.displayPath}", saved.uri, mime) }
                                    .onFailure { onMessage(it.message ?: "خطا در ذخیره فایل", null, null) }
                            }.onFailure { err ->
                                onMessage(err.message ?: "خطا در تهیه و دانلود خروجی از سرور", null, null)
                            }
                        }
                    }
                ) {
                    Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(accentColor.copy(alpha = 0.12f)),
                            contentAlignment = Alignment.Center
                        ) {
                            if (busyFmt == fmt) BuildingCubeLoader(cubeSize = 28.dp)
                            else Icon(icon, null, tint = accentColor)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(label, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                            Text(
                                text = if (isPdf) "تهیه سریع روی سرور و دانلود مستقیم .pdf" else ".$ext • ${session.storageTarget.folderPath}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Icon(Icons.Rounded.Download, null, tint = accentColor, modifier = Modifier.size(20.dp))
                    }
                }
            }
        }

        if (busyFmt != null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background.copy(alpha = 0.88f)),
                contentAlignment = Alignment.Center
            ) {
                BuildingCubeLoader(
                    label = if (busyFmt?.endsWith("pdf") == true) "در حال ساخت و دانلود فایل PDF از سرور..." else "در حال دریافت فایل از سرور...",
                    cubeSize = 86.dp,
                    textColor = MaterialTheme.colorScheme.onSurface
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CompactInsertIconToolbar(
    onImage: () -> Unit,
    onTable: () -> Unit,
    onFormula: () -> Unit,
    onGraph: () -> Unit,
    onShape: () -> Unit,
    onMatching: (() -> Unit)? = null
) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(3.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconTooltipBtn(Icons.Rounded.Image, "درج تصویر", onImage)
        IconTooltipBtn(Icons.Rounded.TableChart, "درج جدول", onTable)
        IconTooltipBtn(Icons.Rounded.Functions, "درج فرمول (Σ)", onFormula)
        IconTooltipBtn(Icons.Rounded.ShowChart, "رسم نمودار", onGraph)
        IconTooltipBtn(Icons.Rounded.Draw, "شکل و مدار", onShape)
        if (onMatching != null) {
            IconTooltipBtn(Icons.Rounded.CompareArrows, "سوال وصل‌کردنی", onMatching)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun IconTooltipBtn(
    icon: ImageVector,
    tooltipText: String,
    onClick: () -> Unit
) {
    TooltipBox(
        positionProvider = TooltipDefaults.rememberPlainTooltipPositionProvider(),
        tooltip = {
            PlainTooltip { Text(tooltipText) }
        },
        state = rememberTooltipState()
    ) {
        Surface(
            shape = RoundedCornerShape(7.dp),
            color = EduColors.PrimaryBlue.copy(alpha = 0.08f),
            border = BorderStroke(0.8.dp, EduColors.PrimaryBlue.copy(alpha = 0.28f)),
            modifier = Modifier.size(28.dp)
        ) {
            IconButton(onClick = onClick, modifier = Modifier.size(28.dp)) {
                Icon(
                    imageVector = icon,
                    contentDescription = tooltipText,
                    tint = EduColors.DeepIndigo,
                    modifier = Modifier.size(15.dp)
                )
            }
        }
    }
}

@Composable
private fun VisualMatchingPreviewCard(
    data: MatchingBlockData,
    isInlineInPrompt: Boolean = false,
    onMoveUp: (() -> Unit)? = null,
    onMoveDown: (() -> Unit)? = null,
    onJumpAfter: (() -> Unit)? = null,
    onMoveIntoPrompt: (() -> Unit)? = null,
    onEdit: () -> Unit,
    onDelete: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = Color(0xFFF0FDFA),
        border = BorderStroke(1.2.dp, Color(0xFF5EEAD4)),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onEdit() }
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "⇄ جدول وصل‌کردنی (${toPersianDigits("${data.pairs.size}")} ردیف)${if (isInlineInPrompt) " • داخل متن" else ""}",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF0F766E),
                    modifier = Modifier.weight(1f)
                )
                Row(horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (onMoveUp != null) {
                        IconButton(onClick = onMoveUp, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Rounded.ArrowUpward, "انتقال به بالا", modifier = Modifier.size(16.dp), tint = Color(0xFF0F766E))
                        }
                    }
                    if (onMoveDown != null) {
                        IconButton(onClick = onMoveDown, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Rounded.ArrowDownward, "انتقال به پایین", modifier = Modifier.size(16.dp), tint = Color(0xFF0F766E))
                        }
                    }
                    if (onJumpAfter != null) {
                        TextButton(onClick = onJumpAfter, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 2.dp)) {
                            Text("خط بعد", fontSize = 10.5.sp, color = Color(0xFF0F766E))
                        }
                    }
                    if (onMoveIntoPrompt != null) {
                        TextButton(onClick = onMoveIntoPrompt, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 2.dp)) {
                            Text("درج در متن", fontSize = 10.5.sp, color = EduColors.PrimaryBlue)
                        }
                    }
                    TextButton(onClick = onEdit, contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)) {
                        Text("ویرایش", fontSize = 11.sp, color = Color(0xFF0F766E))
                    }
                    TextButton(onClick = onDelete, contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)) {
                        Text("حذف", fontSize = 11.sp, color = EduColors.Terracotta)
                    }
                }
            }
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = Color.White,
                border = BorderStroke(0.8.dp, Color(0xFFCBD5E1)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFFF8FAFC))
                            .padding(horizontal = 8.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(data.leftTitle.ifBlank { "ستون الف" }, fontWeight = FontWeight.Bold, fontSize = 11.sp, modifier = Modifier.weight(1f))
                        Spacer(Modifier.width(24.dp))
                        Text(data.rightTitle.ifBlank { "ستون ب" }, fontWeight = FontWeight.Bold, fontSize = 11.sp, modifier = Modifier.weight(1f))
                    }
                    data.pairs.forEachIndexed { idx, p ->
                        HorizontalDivider(color = Color(0xFFE2E8F0), thickness = 0.7.dp)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 8.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(p.left.ifBlank { "—" }, fontSize = 11.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(" ●  ┄  ● ", fontSize = 10.sp, color = Color(0xFF0F766E))
                            Text(p.right.ifBlank { "—" }, fontSize = 11.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MatchingBuilderDialog(
    initial: MatchingBlockData,
    onDismiss: () -> Unit,
    onSave: (MatchingBlockData) -> Unit
) {
    var leftTitle by remember { mutableStateOf(initial.leftTitle) }
    var rightTitle by remember { mutableStateOf(initial.rightTitle) }
    var pairs by remember { mutableStateOf(initial.pairs) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("سوال وصل‌کردنی") },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedTextField(leftTitle, { leftTitle = it }, label = { Text("عنوان الف") }, singleLine = true, modifier = Modifier.weight(1f))
                    OutlinedTextField(rightTitle, { rightTitle = it }, label = { Text("عنوان ب") }, singleLine = true, modifier = Modifier.weight(1f))
                }
                pairs.forEachIndexed { idx, p ->
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(p.left, { v -> pairs = pairs.mapIndexed { i, it -> if (i == idx) it.copy(left = v) else it } }, label = { Text("الف ${toPersianDigits("${idx + 1}")}") }, singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(p.right, { v -> pairs = pairs.mapIndexed { i, it -> if (i == idx) it.copy(right = v) else it } }, label = { Text("ب ${toPersianDigits("${idx + 1}")}") }, singleLine = true, modifier = Modifier.weight(1f))
                    }
                }
                OutlinedButton(onClick = { pairs = pairs + MatchingPair() }, modifier = Modifier.fillMaxWidth()) {
                    Text("+ افزودن ردیف جفت")
                }
            }
        },
        confirmButton = {
            Button(onClick = { onSave(MatchingBlockData(leftTitle, rightTitle, pairs)) }) { Text("تایید") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}
