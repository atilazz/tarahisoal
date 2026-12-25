package com.blpsoftar.tarahsoal.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.MediaItem
import com.blpsoftar.tarahsoal.data.MediaListResponse
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.components.ImageCropperDialog
import com.blpsoftar.tarahsoal.ui.components.NetworkImageBox
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun MediaLibraryScreen(
    session: SessionState,
    repository: TarrahRepository
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var mediaData by remember { mutableStateOf(MediaListResponse()) }
    var fromCache by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    var search by remember { mutableStateOf("") }
    var sourceFilter by remember { mutableStateOf("all") } // all | upload | exam | unused
    var currentPage by remember { mutableIntStateOf(1) }
    val pageSize = 10
    var pendingCropUri by remember { mutableStateOf<Uri?>(null) }
    var deleteTarget by remember { mutableStateOf<MediaItem?>(null) }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) pendingCropUri = uri
    }

    fun load() {
        loading = true
        errorMsg = null
        scope.launch {
            val res = repository.listMediaCached()
            loading = false
            mediaData = res.data
            fromCache = res.fromCache
            if (res.error != null) errorMsg = res.error
        }
    }

    LaunchedEffect(Unit) { load() }
    LaunchedEffect(search, sourceFilter) { currentPage = 1 }

    val filtered = remember(mediaData.items, search, sourceFilter) {
        val q = search.trim().lowercase()
        mediaData.items.filter { item ->
            val srcOk = when (sourceFilter) {
                "upload" -> item.source != "exam"
                "exam" -> item.source == "exam"
                "unused" -> item.source != "exam" && item.usageCount == 0
                else -> true
            }
            srcOk && (q.isEmpty() || item.fileName.lowercase().contains(q) || item.examTitle.lowercase().contains(q))
        }
    }
    val totalPages = ((filtered.size + pageSize - 1) / pageSize).coerceAtLeast(1)
    val safePage = currentPage.coerceIn(1, totalPages)
    val pageItems = remember(filtered, safePage) {
        val from = (safePage - 1) * pageSize
        val to = (from + pageSize).coerceAtMost(filtered.size)
        if (from in 0..to && to <= filtered.size) filtered.subList(from, to) else emptyList()
    }

    val usedMb = mediaData.usedBytes / (1024.0 * 1024.0)
    val quotaMb = (mediaData.quotaBytes.coerceAtLeast(1L)) / (1024.0 * 1024.0)
    val ratio = (mediaData.usedBytes.toFloat() / mediaData.quotaBytes.coerceAtLeast(1L).toFloat()).coerceIn(0f, 1f)

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { picker.launch("image/*") },
                containerColor = EduColors.PrimaryBlue,
                contentColor = Color.White,
                shape = RoundedCornerShape(18.dp)
            ) {
                Icon(Icons.Rounded.AddPhotoAlternate, contentDescription = "آپلود تصویر")
            }
        }
    ) { padding ->
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(span = { GridItemSpan(2) }) {
                AnimatedEntrance {
                    EduHeroBanner(
                        title = s.sideMedia,
                        subtitle = "مدیریت تصاویر سوالات، برش حرفه‌ای و سهمیه فضا",
                        badgeText = "${toPersianDigits(mediaData.items.size.toString())} فایل",
                        trailing = {
                            IconButton(onClick = { load() }) {
                                Icon(Icons.Rounded.Refresh, null, tint = Color.White)
                            }
                        }
                    )
                }
            }

            if (fromCache || errorMsg != null) {
                item(span = { GridItemSpan(2) }) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = EduColors.Terracotta.copy(alpha = 0.12f),
                        border = BorderStroke(1.dp, EduColors.Terracotta.copy(alpha = 0.4f))
                    ) {
                        Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(Icons.Rounded.CloudOff, null, tint = EduColors.Terracotta, modifier = Modifier.size(16.dp))
                            Text(
                                text = errorMsg ?: "حالت آفلاین: نمایش آخرین تصاویر ذخیره‌شده در کش",
                                style = MaterialTheme.typography.labelSmall,
                                color = EduColors.Terracotta
                            )
                        }
                    }
                }
            }

            item(span = { GridItemSpan(2) }) {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("فضای مصرفی کتابخانه", style = MaterialTheme.typography.labelLarge)
                            Text(toPersianDigits("%.1f / %.0f مگابایت".format(usedMb, quotaMb)), style = MaterialTheme.typography.labelMedium, color = EduColors.PrimaryBlue)
                        }
                        LinearProgressIndicator(
                            progress = { ratio },
                            modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(6.dp)),
                            color = if (ratio > 0.85f) EduColors.Terracotta else EduColors.PrimaryBlue
                        )
                    }
                }
            }

            item(span = { GridItemSpan(2) }) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        placeholder = { Text(s.search) },
                        leadingIcon = { Icon(Icons.Rounded.Search, null) },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(
                            "all" to "همه (${toPersianDigits(mediaData.items.size.toString())})",
                            "upload" to "آپلودها",
                            "exam" to "تصاویر آزمون‌ها",
                            "unused" to "استفاده‌نشده"
                        ).forEach { (key, label) ->
                            FilterChip(
                                selected = sourceFilter == key,
                                onClick = { sourceFilter = key },
                                label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                            )
                        }
                    }
                }
            }

            when {
                loading -> item(span = { GridItemSpan(2) }) { EduLoadingBox(s.loading) }
                filtered.isEmpty() -> item(span = { GridItemSpan(2) }) {
                    EduEmptyState(
                        icon = Icons.Rounded.Image,
                        message = "تصویری در کتابخانه یافت نشد.",
                        actionLabel = "آپلود و برش تصویر",
                        onAction = { picker.launch("image/*") }
                    )
                }
                else -> {
                    items(pageItems, key = { it.id }) { item ->
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                        ) {
                            Column {
                                Box(modifier = Modifier.fillMaxWidth().height(120.dp)) {
                                    NetworkImageBox(
                                        src = ApiConfig.resolveMediaUrl(session.baseUrl, item.effectiveSrc),
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp))
                                    )
                                    Box(modifier = Modifier.align(Alignment.TopStart).padding(6.dp)) {
                                        val badgeTxt = when {
                                            item.source == "exam" -> "آزمون"
                                            item.usageCount > 0 -> "${toPersianDigits(item.usageCount.toString())} بار"
                                            else -> "آزاد"
                                        }
                                        EduTagBadge(
                                            text = badgeTxt,
                                            containerColor = if (item.source == "exam") EduColors.PrimaryBlue.copy(alpha = 0.88f)
                                            else if (item.usageCount > 0) EduColors.MintAccent.copy(alpha = 0.85f)
                                            else Color.Black.copy(alpha = 0.6f),
                                            contentColor = Color.White
                                        )
                                    }
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(item.fileName, style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        val sub = if (item.source == "exam" && item.examTitle.isNotBlank()) {
                                            "${item.examTitle} • ${toPersianDigits("${(item.sizeBytes / 1024).coerceAtLeast(1)} KB")}"
                                        } else {
                                            toPersianDigits("${(item.sizeBytes / 1024).coerceAtLeast(1)} KB")
                                        }
                                        Text(sub, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                    IconButton(onClick = { deleteTarget = item }, modifier = Modifier.size(32.dp)) {
                                        Icon(Icons.Rounded.Delete, contentDescription = "حذف تصویر", tint = EduColors.Terracotta, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }

                    if (totalPages > 1) {
                        item(span = { GridItemSpan(2) }) {
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    OutlinedButton(
                                        enabled = safePage > 1,
                                        onClick = { currentPage = (safePage - 1).coerceAtLeast(1) },
                                        shape = RoundedCornerShape(10.dp),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                    ) {
                                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, modifier = Modifier.size(16.dp))
                                        Text("قبلی", style = MaterialTheme.typography.labelSmall)
                                    }
                                    Text(
                                        "صفحه ${toPersianDigits("$safePage")} از ${toPersianDigits("$totalPages")} (${toPersianDigits("${filtered.size}")} تصویر)",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold
                                    )
                                    OutlinedButton(
                                        enabled = safePage < totalPages,
                                        onClick = { currentPage = (safePage + 1).coerceAtMost(totalPages) },
                                        shape = RoundedCornerShape(10.dp),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                    ) {
                                        Text("بعدی", style = MaterialTheme.typography.labelSmall)
                                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, null, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
            item(span = { GridItemSpan(2) }) { Spacer(Modifier.height(72.dp)) }
        }
    }

    pendingCropUri?.let { uri ->
        ImageCropperDialog(
            imageUri = uri,
            onDismiss = { pendingCropUri = null },
            onCropped = { dataUrl, fileName ->
                pendingCropUri = null
                scope.launch {
                    repository.uploadMedia(fileName, dataUrl).onSuccess {
                        snackbar.showSnackbar("تصویر با موفقیت آپلود شد")
                        load()
                    }.onFailure { err ->
                        snackbar.showSnackbar(err.message ?: "خطا در آپلود تصویر")
                    }
                }
            }
        )
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text(s.delete) },
            text = {
                Text(
                    if (target.source == "exam") "آیا از حذف تصویر «${target.fileName}» از آزمون «${target.examTitle}» مطمئن هستید؟"
                    else "آیا از حذف تصویر «${target.fileName}» مطمئن هستید؟"
                )
            },
            confirmButton = {
                Button(onClick = {
                    scope.launch {
                        repository.deleteMedia(target.id).onSuccess {
                            deleteTarget = null
                            load()
                        }.onFailure { snackbar.showSnackbar(it.message ?: "خطا در حذف") }
                    }
                }) { Text(s.delete) }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text(s.cancel) } }
        )
    }
}
