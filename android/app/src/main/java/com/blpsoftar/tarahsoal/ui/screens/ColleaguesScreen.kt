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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.ExamSummary
import com.blpsoftar.tarahsoal.data.ShareRecord
import com.blpsoftar.tarahsoal.data.SharesResponse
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
fun ColleaguesScreen(
    repository: TarrahRepository,
    onOpenExam: (String) -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var tab by remember { mutableIntStateOf(0) } // 0=outgoing, 1=incoming
    var shares by remember { mutableStateOf(SharesResponse()) }
    var myExams by remember { mutableStateOf<List<ExamSummary>>(emptyList()) }
    var fromCache by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var showShareDialog by remember { mutableStateOf(false) }

    fun load() {
        loading = true
        scope.launch {
            val sh = repository.listSharesCached()
            val ex = repository.listExamsCached()
            loading = false
            shares = sh.data
            fromCache = sh.fromCache
            myExams = ex.data
        }
    }

    LaunchedEffect(Unit) { load() }

    val list: List<ShareRecord> = if (tab == 0) shares.outgoing else shares.incoming

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showShareDialog = true },
                containerColor = EduColors.PrimaryBlue,
                contentColor = Color.White,
                shape = RoundedCornerShape(18.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = "اشتراک آزمون")
            }
        }
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item {
                    AnimatedEntrance {
                        EduHeroBanner(
                            title = s.sideColleagues,
                            subtitle = "اشتراک‌گذاری آزمون‌ها با دبیران همکار و تعیین سطح دسترسی",
                            badgeText = "${shares.outgoing.size + shares.incoming.size}",
                            trailing = {
                                IconButton(onClick = { load() }) { Icon(Icons.Rounded.Refresh, null, tint = Color.White) }
                            }
                        )
                    }
                }

                if (fromCache) {
                    item {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = EduColors.Terracotta.copy(alpha = 0.12f)
                        ) {
                            Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                                Text("نمایش آفلاین لیست اشتراک‌ها", style = MaterialTheme.typography.labelSmall, color = EduColors.Terracotta)
                            }
                        }
                    }
                }

                item {
                    TabRow(selectedTabIndex = tab) {
                        Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("ارسال‌شده (${shares.outgoing.size})") })
                        Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("دریافتی (${shares.incoming.size})") })
                    }
                }

                when {
                    loading -> item { EduLoadingBox(s.loading) }
                    list.isEmpty() -> item {
                        EduEmptyState(
                            icon = Icons.Rounded.Group,
                            message = if (tab == 0) "هنوز آزمونی را با همکاری به اشتراک نگذاشته‌اید." else "آزمونی از سوی همکاران دریافت نشده است.",
                            actionLabel = if (tab == 0) "اشتراک آزمون جدید" else null,
                            onAction = if (tab == 0) { { showShareDialog = true } } else null
                        )
                    }
                    else -> items(list, key = { it.id }) { rec ->
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(rec.examTitle.ifBlank { "آزمون" }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                    Text(rec.colleagueName.ifBlank { "همکار" }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    EduTagBadge(
                                        text = if (rec.permission == "edit") "دسترسی ویرایش" else "فقط مشاهده",
                                        containerColor = if (rec.permission == "edit") EduColors.MintAccent.copy(alpha = 0.14f) else MaterialTheme.colorScheme.primaryContainer,
                                        contentColor = if (rec.permission == "edit") EduColors.MintAccent else MaterialTheme.colorScheme.primary
                                    )
                                }
                                Row {
                                    if (tab == 1 && rec.examId.isNotBlank()) {
                                        TextButton(onClick = { onOpenExam(rec.examId) }) { Text("باز کردن") }
                                    }
                                    if (tab == 0) {
                                        IconButton(onClick = {
                                            scope.launch {
                                                repository.deleteShare(rec.id).onSuccess {
                                                    snackbar.showSnackbar("اشتراک لغو شد")
                                                    load()
                                                }.onFailure { snackbar.showSnackbar(it.message ?: "خطا") }
                                            }
                                        }) {
                                            Icon(Icons.Rounded.Delete, null, tint = EduColors.Terracotta)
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
    }

    if (showShareDialog) {
        var selectedExamId by remember { mutableStateOf(myExams.firstOrNull()?.id.orEmpty()) }
        var target by remember { mutableStateOf("") }
        var permission by remember { mutableStateOf("view") }

        AlertDialog(
            onDismissRequest = { showShareDialog = false },
            title = { Text("اشتراک‌گذاری آزمون با همکار") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("انتخاب آزمون:", style = MaterialTheme.typography.labelLarge)
                    myExams.take(5).forEach { ex ->
                        FilterChip(
                            selected = selectedExamId == ex.id,
                            onClick = { selectedExamId = ex.id },
                            label = { Text(ex.title, maxLines = 1) }
                        )
                    }
                    OutlinedTextField(
                        value = target,
                        onValueChange = { target = it },
                        label = { Text("نام کاربری، موبایل یا ایمیل همکار") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = permission == "view", onClick = { permission = "view" }, label = { Text("فقط مشاهده") })
                        FilterChip(selected = permission == "edit", onClick = { permission = "edit" }, label = { Text("قابل ویرایش") })
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = selectedExamId.isNotBlank() && target.isNotBlank(),
                    onClick = {
                        scope.launch {
                            repository.createShare(selectedExamId, target, permission).onSuccess {
                                showShareDialog = false
                                snackbar.showSnackbar("آزمون با موفقیت به اشتراک گذاشته شد")
                                load()
                            }.onFailure { snackbar.showSnackbar(it.message ?: "خطا در اشتراک") }
                        }
                    }
                ) { Text("ارسال اشتراک") }
            },
            dismissButton = { TextButton(onClick = { showShareDialog = false }) { Text(s.cancel) } }
        )
    }
}
