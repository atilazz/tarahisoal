package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.R
import com.blpsoftar.tarahsoal.config.AppSection
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.CreateExamBody
import com.blpsoftar.tarahsoal.data.ExamHeader
import com.blpsoftar.tarahsoal.data.ExamSummary
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_GRADES
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_TERMS
import com.blpsoftar.tarahsoal.data.OFFICIAL_EXAM_TRACKS
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.localizePlanName
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.components.LazyLoadCubeFooter
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.LocalAppPalette
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch

@Composable
fun DashboardScreen(
    session: SessionState,
    repository: TarrahRepository,
    onOpenExam: (String) -> Unit,
    onNavigateSection: (AppSection) -> Unit = {}
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val isFa = session.language == AppLanguage.FA
    fun num(v: Any): String = if (isFa) toPersianDigits(v.toString()) else v.toString()

    var exams by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var searchQuery by remember { mutableStateOf("") }
    var statusFilter by remember { mutableIntStateOf(0) } // 0=all, 1=public, 2=private
    var loading by remember { mutableStateOf(true) }
    var fromCache by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var showCreateDialog by remember { mutableStateOf(false) }
    var deleteTarget by remember { mutableStateOf<ExamSummary?>(null) }

    fun load() {
        loading = true
        errorMsg = null
        scope.launch {
            val res = repository.listExamsCached()
            loading = false
            exams = res.data
            fromCache = res.fromCache
            if (res.data.isEmpty() && res.error != null) {
                errorMsg = res.error
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    val palette = LocalAppPalette.current
    val listState = rememberLazyListState()
    var visibleCount by remember { mutableIntStateOf(12) }
    var loadingMore by remember { mutableStateOf(false) }

    val filtered = remember(exams, searchQuery, statusFilter) {
        val q = searchQuery.trim().lowercase()
        exams.filter { ex ->
            val passStatus = when (statusFilter) {
                1 -> ex.isPublic
                2 -> !ex.isPublic
                else -> true
            }
            val passSearch = q.isEmpty() || "${ex.title} ${ex.courseName} ${ex.gradeLevel} ${ex.examTerm} ${ex.examTrack}".lowercase().contains(q)
            passStatus && passSearch
        }
    }
    LaunchedEffect(searchQuery, statusFilter, exams.size) {
        visibleCount = 12
    }
    val visibleExams = remember(filtered, visibleCount) {
        filtered.take(visibleCount.coerceAtMost(filtered.size))
    }
    val hasMore = visibleExams.size < filtered.size
    LaunchedEffect(listState, hasMore, filtered.size) {
        snapshotFlow {
            val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            val total = listState.layoutInfo.totalItemsCount
            last >= (total - 3).coerceAtLeast(0) && total > 0
        }.distinctUntilChanged().collect { nearEnd ->
            if (nearEnd && hasMore && !loadingMore && !loading) {
                loadingMore = true
                delay(180L)
                visibleCount = (visibleCount + 12).coerceAtMost(filtered.size)
                loadingMore = false
            }
        }
    }
    val totalQuestions = remember(exams) { exams.sumOf { it.questionCount } }
    val publicCount = remember(exams) { exams.count { it.isPublic } }
    val roleText = if (session.user?.isSuperAdmin == true) s.roleAdmin else s.roleTeacher
    val planLabel = localizePlanName(session.user?.plan, isFa)

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showCreateDialog = true },
                containerColor = palette.primary,
                contentColor = Color.White,
                shape = CircleShape
            ) {
                Icon(Icons.Rounded.Add, contentDescription = s.newExam)
            }
        }
    ) { padding ->
        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // WordPress-style Clean Site/Teacher Identity Card
            item {
                AnimatedEntrance(delayMillis = 0) {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Image(
                                    painter = painterResource(id = R.drawable.ic_app_logo),
                                    contentDescription = s.appName,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .size(50.dp)
                                        .clip(CircleShape)
                                        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, CircleShape)
                                )
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        text = session.user?.displayName.orEmpty().ifBlank { s.appName },
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = roleText,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        EduTagBadge(
                                            text = planLabel,
                                            containerColor = palette.primary.copy(alpha = 0.12f),
                                            contentColor = palette.primary
                                        )
                                    }
                                }
                                IconButton(
                                    onClick = { load() },
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(MaterialTheme.colorScheme.surfaceVariant)
                                ) {
                                    Icon(
                                        Icons.Rounded.Refresh,
                                        contentDescription = s.refresh,
                                        tint = palette.primary,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }

                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

                            // Jetpack-style Unified Stats Strip
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 12.dp, horizontal = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                StatMiniCell(num(exams.size), s.totalExamsLabel, Modifier.weight(1f))
                                Box(Modifier.width(1.dp).height(26.dp).background(MaterialTheme.colorScheme.outlineVariant))
                                StatMiniCell(num(totalQuestions), s.totalQuestionsLabel, Modifier.weight(1f))
                                Box(Modifier.width(1.dp).height(26.dp).background(MaterialTheme.colorScheme.outlineVariant))
                                StatMiniCell(num(publicCount), s.publicExamsLabel, Modifier.weight(1f))
                                Box(Modifier.width(1.dp).height(26.dp).background(MaterialTheme.colorScheme.outlineVariant))
                                StatMiniCell(planLabel, s.activePlanLabel, Modifier.weight(1f), valueColor = palette.primary)
                            }
                        }
                    }
                }
            }

            if (fromCache) {
                item {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = EduColors.Terracotta.copy(alpha = 0.10f),
                        border = BorderStroke(1.dp, EduColors.Terracotta.copy(alpha = 0.35f))
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                            Text(
                                "حالت آفلاین: نمایش آخرین آزمون‌های ذخیره‌شده روی دستگاه",
                                style = MaterialTheme.typography.labelSmall,
                                color = EduColors.Terracotta
                            )
                        }
                    }
                }
            }

            // WordPress Quick Actions Strip
            item {
                AnimatedEntrance(delayMillis = 40, offsetY = 10.dp) {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 12.dp, horizontal = 6.dp),
                            horizontalArrangement = Arrangement.SpaceEvenly
                        ) {
                            QuickActionTile(Icons.Rounded.Add, "آزمون جدید", EduColors.PrimaryBlue) { showCreateDialog = true }
                            QuickActionTile(Icons.Rounded.LibraryBooks, "بانک سوال", EduColors.MintAccent) { onNavigateSection(AppSection.PUBLIC_BANK) }
                            QuickActionTile(Icons.Rounded.Image, "تصاویر", EduColors.BrightMagenta) { onNavigateSection(AppSection.MEDIA) }
                            QuickActionTile(Icons.Rounded.Group, "همکاران", EduColors.BrandTeal) { onNavigateSection(AppSection.COLLEAGUES) }
                        }
                    }
                }
            }

            // Search + WordPress Status Filter Chips
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text(s.search, style = MaterialTheme.typography.bodyMedium) },
                        leadingIcon = { Icon(Icons.Rounded.Search, null, modifier = Modifier.size(20.dp)) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf(
                                0 to "همه (${num(exams.size)})",
                                1 to "عمومی (${num(publicCount)})",
                                2 to "خصوصی (${num(exams.size - publicCount)})"
                            ).forEach { (idx, lbl) ->
                                FilterChip(
                                    selected = statusFilter == idx,
                                    onClick = { statusFilter = idx },
                                    label = { Text(lbl, style = MaterialTheme.typography.labelSmall) }
                                )
                            }
                        }
                    }
                }
            }

            when {
                loading -> item { EduLoadingBox(s.loading) }
                errorMsg != null -> item {
                    EduEmptyState(
                        icon = Icons.Rounded.Description,
                        message = errorMsg!!,
                        actionLabel = s.retry,
                        onAction = { load() }
                    )
                }
                filtered.isEmpty() -> item {
                    EduEmptyState(
                        icon = Icons.Rounded.Assignment,
                        message = s.noExamsYet,
                        actionLabel = s.newExam,
                        onAction = { showCreateDialog = true }
                    )
                }
                else -> {
                    itemsIndexed(visibleExams, key = { _, it -> it.id }) { idx, exam ->
                        AnimatedEntrance(delayMillis = (idx.coerceAtMost(5)) * 28, offsetY = 10.dp) {
                            WordPressExamRowCard(
                                exam = exam,
                                isFa = isFa,
                                onOpen = { onOpenExam(exam.id) },
                                onExportJson = {
                                    scope.launch {
                                        val cached = repository.getExamCached(exam.id)
                                        val detail = cached.data
                                        if (detail != null) {
                                            val json = repository.toJson(detail)
                                            val fileName = "exam_${exam.id}_${System.currentTimeMillis() / 1000}.json"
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
                                        } else {
                                            snackbar.showSnackbar(cached.error ?: "Error")
                                        }
                                    }
                                },
                                onDelete = { deleteTarget = exam }
                            )
                        }
                    }
                    if (hasMore) {
                        item(key = "lazy_footer") {
                            LazyLoadCubeFooter(
                                label = "در حال بارگذاری آزمون‌های بیشتر (${num(visibleExams.size)} از ${num(filtered.size)})..."
                            )
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(76.dp)) }
        }
    }

    if (showCreateDialog) {
        CreateExamDialog(
            onDismiss = { showCreateDialog = false },
            onCreate = { body ->
                scope.launch {
                    repository.createExam(body).onSuccess { newId ->
                        showCreateDialog = false
                        load()
                        onOpenExam(newId)
                    }.onFailure { err ->
                        snackbar.showSnackbar(err.message ?: "Error")
                    }
                }
            }
        )
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text(s.delete) },
            text = { Text("${s.confirmDelete}\n${target.title}") },
            confirmButton = {
                Button(
                    onClick = {
                        scope.launch {
                            repository.deleteExam(target.id).onSuccess {
                                deleteTarget = null
                                load()
                            }.onFailure { err ->
                                snackbar.showSnackbar(err.message ?: "Error")
                            }
                        }
                    }
                ) { Text(s.delete) }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) { Text(s.cancel) }
            }
        )
    }
}

@Composable
private fun StatMiniCell(
    value: String,
    label: String,
    modifier: Modifier = Modifier,
    valueColor: Color = MaterialTheme.colorScheme.onSurface
) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            text = value,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            color = valueColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun QuickActionTile(
    icon: ImageVector,
    label: String,
    accent: Color,
    onClick: () -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp)
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(accent.copy(alpha = 0.12f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(icon, contentDescription = label, tint = accent, modifier = Modifier.size(22.dp))
        }
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Medium,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1
        )
    }
}

@Composable
private fun WordPressExamRowCard(
    exam: ExamSummary,
    isFa: Boolean,
    onOpen: () -> Unit,
    onExportJson: () -> Unit,
    onDelete: () -> Unit
) {
    val s = LocalAppStrings.current
    fun num(v: Any): String = if (isFa) toPersianDigits(v.toString()) else v.toString()
    var menuExpanded by remember { mutableStateOf(false) }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpen),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(
                        if (exam.isPublic) EduColors.MintAccent.copy(alpha = 0.12f)
                        else EduColors.PrimaryBlue.copy(alpha = 0.10f)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Rounded.EditNote,
                    contentDescription = null,
                    tint = if (exam.isPublic) EduColors.MintAccent else EduColors.PrimaryBlue,
                    modifier = Modifier.size(22.dp)
                )
            }

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = num(exam.title),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                val meta = listOf(
                    exam.courseName,
                    exam.examGrade.ifBlank { exam.gradeLevel },
                    exam.examTerm,
                    "${num(exam.questionCount)} ${s.questionsUnit}"
                ).filter { it.isNotBlank() }.joinToString(" • ")
                Text(
                    text = num(meta),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    EduTagBadge(
                        text = if (exam.isPublic) s.publicBadge else s.privateBadge,
                        containerColor = if (exam.isPublic) EduColors.MintAccent.copy(alpha = 0.12f)
                        else MaterialTheme.colorScheme.surfaceVariant,
                        contentColor = if (exam.isPublic) EduColors.MintAccent
                        else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (exam.examDate.isNotBlank()) {
                        Text(
                            text = num(exam.examDate),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            Box {
                IconButton(onClick = { menuExpanded = true }, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.Rounded.MoreVert, contentDescription = "More", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                    DropdownMenuItem(
                        leadingIcon = { Icon(Icons.Rounded.Edit, null, modifier = Modifier.size(18.dp)) },
                        text = { Text("ویرایش آزمون") },
                        onClick = { menuExpanded = false; onOpen() }
                    )
                    DropdownMenuItem(
                        leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = EduColors.Terracotta, modifier = Modifier.size(18.dp)) },
                        text = { Text(s.delete, color = EduColors.Terracotta) },
                        onClick = { menuExpanded = false; onDelete() }
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TarahDropdownField(
    label: String,
    value: String,
    options: List<String>,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { expanded = !expanded },
        modifier = modifier.fillMaxWidth()
    ) {
        OutlinedTextField(
            value = value.ifBlank { "انتخاب کنید..." },
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier
                .fillMaxWidth()
                .menuAnchor(MenuAnchorType.PrimaryNotEditable)
        )
        ExposedDropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false }
        ) {
            options.forEach { opt ->
                DropdownMenuItem(
                    text = { Text(opt) },
                    onClick = {
                        onSelect(opt)
                        expanded = false
                    }
                )
            }
        }
    }
}

@Composable
private fun CreateExamDialog(
    onDismiss: () -> Unit,
    onCreate: (CreateExamBody) -> Unit
) {
    val s = LocalAppStrings.current
    var title by remember { mutableStateOf("") }
    var course by remember { mutableStateOf("") }
    var grade by remember { mutableStateOf("دهم") }
    var term by remember { mutableStateOf("پایانی اول") }
    var track by remember { mutableStateOf("متوسطه دوم") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(s.newExam) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text(s.examTitle) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = course,
                    onValueChange = { course = it },
                    label = { Text(s.courseName) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                TarahDropdownField(
                    label = s.gradeLevel,
                    value = grade,
                    options = OFFICIAL_EXAM_GRADES,
                    onSelect = { grade = it }
                )
                TarahDropdownField(
                    label = s.examTerm,
                    value = term,
                    options = OFFICIAL_EXAM_TERMS,
                    onSelect = { term = it }
                )
                TarahDropdownField(
                    label = s.examTrack,
                    value = track,
                    options = OFFICIAL_EXAM_TRACKS,
                    onSelect = { track = it }
                )
            }
        },
        confirmButton = {
            Button(
                enabled = title.isNotBlank(),
                onClick = {
                    onCreate(
                        CreateExamBody(
                            title = title.trim(),
                            header = ExamHeader(
                                courseName = course.trim(),
                                gradeLevel = grade,
                                examGrade = grade,
                                examTerm = term,
                                examTrack = track,
                                headerTemplate = "classic",
                                showHeader = true
                            )
                        )
                    )
                }
            ) { Text(s.create) }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(s.cancel) }
        }
    )
}
