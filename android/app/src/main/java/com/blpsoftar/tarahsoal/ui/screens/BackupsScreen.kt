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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Backup
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.BackupItem
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.formatJalaliDateTime
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun BackupsScreen(
    session: SessionState,
    repository: TarrahRepository
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var backups by remember { mutableStateOf<List<BackupItem>>(emptyList()) }
    var fromCache by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var creating by remember { mutableStateOf(false) }

    fun load() {
        loading = true
        scope.launch {
            val res = repository.listBackups()
            loading = false
            backups = res.data
            fromCache = res.fromCache
        }
    }

    LaunchedEffect(Unit) { load() }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                AnimatedEntrance {
                    EduHeroBanner(
                        title = s.sideBackups,
                        subtitle = "ساخت نسخه پشتیبان روی سرور و ذخیره JSON در پوشه tarahsaol",
                        badgeText = "${backups.size} بکاپ",
                        trailing = {
                            IconButton(onClick = { load() }) { Icon(Icons.Rounded.Refresh, null, tint = Color.White) }
                        }
                    )
                }
            }

            if (fromCache) {
                item {
                    Surface(shape = RoundedCornerShape(14.dp), color = EduColors.Terracotta.copy(alpha = 0.12f)) {
                        Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                            Text("نمایش آفلاین لیست پشتیبان‌ها", style = MaterialTheme.typography.labelSmall, color = EduColors.Terracotta)
                        }
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            creating = true
                            scope.launch {
                                repository.createBackup().onSuccess {
                                    creating = false
                                    snackbar.showSnackbar("نسخه پشتیبان جدید ایجاد شد")
                                    load()
                                }.onFailure { err ->
                                    creating = false
                                    snackbar.showSnackbar(err.message ?: "خطا در ساخت پشتیبان")
                                }
                            }
                        },
                        enabled = !creating,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Backup, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(if (creating) "در حال ساخت..." else "ساخت بکاپ جدید")
                    }
                    Button(
                        onClick = {
                            scope.launch {
                                val ov = repository.adminOverview().getOrNull()
                                val us = repository.adminUsers().getOrDefault(emptyList())
                                val ex = repository.adminExams().getOrDefault(emptyList())
                                val json = repository.toJson(mapOf("overview" to ov, "users" to us, "exams" to ex))
                                val fileName = "tarahsoal_full_backup_${System.currentTimeMillis() / 1000}.json"
                                FileStorageHelper.saveBytes(context, fileName, "application/json", json.toByteArray(Charsets.UTF_8), session.storageTarget)
                                    .onSuccess { snackbar.showSnackbar("${s.savedToFolder} ${it.displayPath}") }
                                    .onFailure { snackbar.showSnackbar(it.message ?: "خطا") }
                            }
                        },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Download, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("دانلود JSON")
                    }
                }
            }

            when {
                loading -> item { EduLoadingBox(s.loading) }
                backups.isEmpty() -> item {
                    EduEmptyState(
                        icon = Icons.Rounded.CloudDone,
                        message = "هنوز نسخه پشتیبانی ثبت نشده است."
                    )
                }
                else -> items(backups, key = { it.id }) { b ->
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Icon(Icons.Rounded.CloudDone, null, tint = EduColors.MintAccent, modifier = Modifier.size(28.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(b.fileName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text(
                                    "${(b.sizeBytes / 1024).coerceAtLeast(1)} KB • ${formatJalaliDateTime(b.createdAt)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
