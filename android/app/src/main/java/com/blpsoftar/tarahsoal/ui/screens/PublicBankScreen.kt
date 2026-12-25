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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.ExamSummary
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun PublicBankScreen(
    repository: TarrahRepository,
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
                        subtitle = s.bankSubtitle,
                        badgeText = "${items.size}"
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
                        modifier = Modifier.fillMaxWidth(),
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
                                    "${exam.questionCount} ${s.questionsUnit}",
                                    EduColors.MintAccent.copy(alpha = 0.12f),
                                    EduColors.MintAccent
                                )
                            }
                            if (!exam.publisherName.isNullOrBlank()) {
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = exam.publisherName,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            Button(
                                onClick = {
                                    scope.launch {
                                        repository.clonePublicExam(exam.id).onSuccess { newId ->
                                            snackbar.showSnackbar(s.clonedSuccess)
                                            onClonedExam(newId)
                                        }.onFailure { err ->
                                            snackbar.showSnackbar(err.message ?: "Error")
                                        }
                                    }
                                },
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(s.cloneToMine)
                            }
                        }
                    }
                }
            }
        }
    }
}
