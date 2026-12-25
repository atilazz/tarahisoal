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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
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
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.ChangelogData
import com.blpsoftar.tarahsoal.data.ChangelogEntry
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChangelogScreen(
    language: AppLanguage,
    repository: TarrahRepository,
    onBack: () -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    var entries by remember { mutableStateOf(ChangelogData.entries) }
    var filter by remember { mutableStateOf("all") }

    LaunchedEffect(Unit) {
        scope.launch {
            repository.getChangelog().onSuccess { list ->
                if (list.isNotEmpty()) entries = list
            }
        }
    }

    val filtered = remember(entries, filter) {
        if (filter == "all") entries
        else entries.filter { it.tags.any { tag -> tag.equals(filter, ignoreCase = true) } }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.surface),
                title = { Text(s.changelogTitle) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, null)
                    }
                }
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        "all" to s.filterAll,
                        "android" to s.filterAndroid,
                        "web" to s.filterWeb
                    ).forEach { (id, label) ->
                        FilterChip(
                            selected = filter == id,
                            onClick = { filter = id },
                            label = { Text(label) }
                        )
                    }
                }
            }

            items(filtered.size, key = { filtered[it].version }) { idx ->
                val entry = filtered[idx]
                AnimatedEntrance(delayMillis = (idx.coerceAtMost(6)) * 55, offsetY = 14.dp) {
                    ChangelogCard(entry = entry, isEn = language == AppLanguage.EN)
                }
            }
        }
    }
}

@Composable
private fun ChangelogCard(entry: ChangelogEntry, isEn: Boolean) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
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
                EduTagBadge(
                    text = "v${entry.version}",
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = entry.date,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = if (isEn) entry.titleEn.ifBlank { entry.titleFa } else entry.titleFa.ifBlank { entry.titleEn },
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(8.dp))
            val items = if (isEn) entry.itemsEn.ifEmpty { entry.itemsFa } else entry.itemsFa.ifEmpty { entry.itemsEn }
            items.forEach { bullet ->
                Text(
                    text = "• $bullet",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(vertical = 2.dp)
                )
            }
            if (entry.tags.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    entry.tags.forEach { tag ->
                        EduTagBadge(
                            text = tag.uppercase(),
                            containerColor = EduColors.BrightMagenta.copy(alpha = 0.12f),
                            contentColor = EduColors.BrightMagenta
                        )
                    }
                }
            }
        }
    }
}
