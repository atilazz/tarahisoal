package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import com.blpsoftar.tarahsoal.data.CreateExamBody
import com.blpsoftar.tarahsoal.data.ExamHeader
import com.blpsoftar.tarahsoal.data.ExamSummary
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduSectionHeader
import com.blpsoftar.tarahsoal.ui.components.EduStatCard
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun DashboardScreen(
    session: SessionState,
    repository: TarrahRepository,
    onOpenExam: (String) -> Unit
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var exams by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var searchQuery by remember { mutableStateOf("") }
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

    val filtered = remember(exams, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) exams
        else exams.filter {
            "${it.title} ${it.courseName} ${it.gradeLevel} ${it.examTerm} ${it.examTrack}".lowercase().contains(q)
        }
    }
    val totalQuestions = remember(exams) { exams.sumOf { it.questionCount } }
    val publicCount = remember(exams) { exams.count { it.isPublic } }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showCreateDialog = true },
                containerColor = EduColors.PrimaryBlue,
                contentColor = MaterialTheme.colorScheme.onPrimary,
                shape = RoundedCornerShape(18.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = s.newExam)
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                AnimatedEntrance(delayMillis = 0) {
                    EduHeroBanner(
                        title = "${s.greetingPrefix}، ${session.user?.displayName.orEmpty()}",
                        subtitle = "${session.storageTarget.folderPath} • ${session.user?.jobTitle.orEmpty().ifBlank { s.roleTeacher }}",
                        badgeText = if (session.user?.isSuperAdmin == true) s.roleAdmin else s.roleTeacher,
                        trailing = {
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surface.copy(alpha = 0.2f)
                            ) {
                                IconButton(onClick = { load() }) {
                                    Icon(
                                        Icons.Rounded.Refresh,
                                        contentDescription = s.refresh,
                                        tint = MaterialTheme.colorScheme.onPrimary
                                    )
                                }
                            }
                        }
                    )
                }
            }

            if (fromCache) {
                item {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = EduColors.Terracotta.copy(alpha = 0.12f),
                        border = BorderStroke(1.dp, EduColors.Terracotta.copy(alpha = 0.4f))
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                            Text(
                                "حالت آفلاین: نمایش آخرین آزمون‌های کش‌شده روی دستگاه",
                                style = MaterialTheme.typography.labelSmall,
                                color = EduColors.Terracotta
                            )
                        }
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    EduStatCard(
                        value = exams.size.toString(),
                        label = s.totalExamsLabel,
                        icon = Icons.Rounded.Assignment,
                        accent = EduColors.PrimaryBlue,
                        modifier = Modifier.weight(1f)
                    )
                    EduStatCard(
                        value = totalQuestions.toString(),
                        label = s.totalQuestionsLabel,
                        icon = Icons.Rounded.Quiz,
                        accent = EduColors.BrightMagenta,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    EduStatCard(
                        value = publicCount.toString(),
                        label = s.publicExamsLabel,
                        icon = Icons.Rounded.Public,
                        accent = EduColors.MintAccent,
                        modifier = Modifier.weight(1f)
                    )
                    EduStatCard(
                        value = (session.user?.plan ?: "free").uppercase(),
                        label = s.activePlanLabel,
                        icon = Icons.Rounded.WorkspacePremium,
                        accent = EduColors.Terracotta,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            item {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text(s.search) },
                    leadingIcon = { Icon(Icons.Rounded.Search, null) },
                    singleLine = true,
                    shape = RoundedCornerShape(18.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            item {
                EduSectionHeader(
                    title = "${s.myExams} (${filtered.size})",
                    actionText = s.newExam,
                    onAction = { showCreateDialog = true }
                )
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
                else -> items(filtered, key = { it.id }) { exam ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenExam(exam.id) },
                        shape = RoundedCornerShape(22.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = exam.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                Spacer(Modifier.width(8.dp))
                                EduTagBadge(
                                    text = if (exam.isPublic) s.publicBadge else s.privateBadge,
                                    containerColor = if (exam.isPublic) EduColors.MintAccent.copy(alpha = 0.14f)
                                    else MaterialTheme.colorScheme.primaryContainer,
                                    contentColor = if (exam.isPublic) EduColors.MintAccent
                                    else MaterialTheme.colorScheme.primary
                                )
                            }

                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = listOf(exam.courseName, exam.gradeLevel, exam.examTerm, exam.examDate)
                                    .filter { it.isNotBlank() }
                                    .joinToString(" • ")
                                    .ifBlank { "—" },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )

                            Spacer(Modifier.height(10.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                EduTagBadge(
                                    text = "${exam.questionCount} ${s.questionsUnit}",
                                    containerColor = EduColors.BrightMagenta.copy(alpha = 0.12f),
                                    contentColor = EduColors.BrightMagenta
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    IconButton(
                                        onClick = {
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
                                        modifier = Modifier.size(36.dp)
                                    ) {
                                        Icon(Icons.Rounded.Download, contentDescription = s.exportJson, tint = EduColors.PrimaryBlue)
                                    }
                                    IconButton(
                                        onClick = { deleteTarget = exam },
                                        modifier = Modifier.size(36.dp)
                                    ) {
                                        Icon(Icons.Rounded.Delete, contentDescription = s.delete, tint = EduColors.Terracotta)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(72.dp)) }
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
private fun CreateExamDialog(
    onDismiss: () -> Unit,
    onCreate: (CreateExamBody) -> Unit
) {
    val s = LocalAppStrings.current
    var title by remember { mutableStateOf("") }
    var course by remember { mutableStateOf("") }
    var grade by remember { mutableStateOf("") }
    var term by remember { mutableStateOf("") }
    var track by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(s.newExam) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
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
                OutlinedTextField(
                    value = grade,
                    onValueChange = { grade = it },
                    label = { Text(s.gradeLevel) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = term,
                    onValueChange = { term = it },
                    label = { Text(s.examTerm) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = track,
                    onValueChange = { track = it },
                    label = { Text(s.examTrack) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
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
                                gradeLevel = grade.trim(),
                                examGrade = grade.trim(),
                                examTerm = term.trim(),
                                examTrack = track.trim()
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
