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
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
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
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.AdminExam
import com.blpsoftar.tarahsoal.data.AdminOverview
import com.blpsoftar.tarahsoal.data.AdminUpdateExamBody
import com.blpsoftar.tarahsoal.data.AdminUpdateUserBody
import com.blpsoftar.tarahsoal.data.AdminUser
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduStatCard
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun AdminScreen(
    session: SessionState,
    repository: TarrahRepository,
    onOpenLandingCms: (Int) -> Unit = {},
    onOpenBackups: () -> Unit = {}
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var tab by remember { mutableIntStateOf(0) } // 0=overview, 1=users, 2=exams
    var overview by remember { mutableStateOf<AdminOverview?>(null) }
    var users by remember { mutableStateOf<List<AdminUser>>(emptyList()) }
    var exams by remember { mutableStateOf<List<AdminExam>>(emptyList()) }
    var search by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun loadAll() {
        loading = true
        errorMsg = null
        scope.launch {
            val ov = repository.adminOverview()
            val us = repository.adminUsers(search)
            val ex = repository.adminExams(search)
            loading = false
            ov.onSuccess { overview = it }.onFailure { errorMsg = it.message }
            us.onSuccess { users = it }
            ex.onSuccess { exams = it }
        }
    }

    LaunchedEffect(Unit) { loadAll() }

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
                EduHeroBanner(
                    title = s.adminTitle,
                    subtitle = s.adminSubtitle,
                    badgeText = s.roleAdmin
                )
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        0 to s.adminTabOverview,
                        1 to "${s.adminTabUsers} (${users.size})",
                        2 to "${s.adminTabExams} (${exams.size})"
                    ).forEach { (idx, label) ->
                        FilterChip(
                            selected = tab == idx,
                            onClick = { tab = idx },
                            label = { Text(label) }
                        )
                    }
                }
            }

            when {
                loading -> item { EduLoadingBox(s.loading) }
                errorMsg != null && overview == null -> item {
                    EduEmptyState(
                        icon = Icons.Rounded.AdminPanelSettings,
                        message = errorMsg!!,
                        actionLabel = s.retry,
                        onAction = { loadAll() }
                    )
                }
                tab == 0 -> {
                    val ov = overview ?: AdminOverview()
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            EduStatCard(ov.totalUsers.toString(), s.statUsers, Icons.Rounded.Group, EduColors.PrimaryBlue, Modifier.weight(1f))
                            EduStatCard(ov.totalAdmins.toString(), s.statAdmins, Icons.Rounded.AdminPanelSettings, EduColors.BrightMagenta, Modifier.weight(1f))
                        }
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            EduStatCard(ov.totalExams.toString(), s.statExams, Icons.Rounded.Assignment, EduColors.DeepIndigo, Modifier.weight(1f))
                            EduStatCard(ov.totalQuestions.toString(), s.statQuestions, Icons.Rounded.Quiz, EduColors.MintAccent, Modifier.weight(1f))
                        }
                    }
                    item {
                        val mb = "%.1f MB".format(ov.totalStorageBytes / (1024.0 * 1024.0))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            EduStatCard(mb, s.statStorage, Icons.Rounded.Storage, EduColors.Terracotta, Modifier.weight(1f))
                            EduStatCard(ov.serverVersion, s.statVersion, Icons.Rounded.CloudDone, EduColors.PrimaryBlue, Modifier.weight(1f))
                        }
                    }
                    item {
                        Button(
                            onClick = {
                                val payload = mapOf(
                                    "overview" to ov,
                                    "users" to users,
                                    "exams" to exams
                                )
                                val json = repository.toJson(payload)
                                val fileName = "tarahsoal_admin_backup_${System.currentTimeMillis() / 1000}.json"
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
                            },
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                        ) {
                            Icon(Icons.Rounded.Download, null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(s.exportBackupJson)
                        }
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = { onOpenLandingCms(0) },
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.weight(1f)
                            ) { Text("تم‌های سایت") }
                            OutlinedButton(
                                onClick = { onOpenLandingCms(1) },
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.weight(1f)
                            ) { Text("محتوای سایت") }
                            OutlinedButton(
                                onClick = onOpenBackups,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.weight(1f)
                            ) { Text("بکاپ‌ها") }
                        }
                    }
                }
                tab == 1 -> {
                    item {
                        OutlinedTextField(
                            value = search,
                            onValueChange = { search = it },
                            placeholder = { Text(s.search) },
                            singleLine = true,
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    val filtered = users.filter {
                        val q = search.trim().lowercase()
                        q.isEmpty() || "${it.displayName} ${it.username} ${it.mobile} ${it.email}".lowercase().contains(q)
                    }
                    items(filtered, key = { it.id }) { u ->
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
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(u.displayName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                        Text(
                                            listOf(u.username, u.mobile, u.email).filter { it.isNotBlank() }.joinToString(" • "),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    EduTagBadge(
                                        text = if (u.role == "super_admin") s.roleAdmin else s.roleTeacher,
                                        containerColor = if (u.role == "super_admin") EduColors.BrightMagenta.copy(alpha = 0.14f)
                                        else MaterialTheme.colorScheme.primaryContainer,
                                        contentColor = if (u.role == "super_admin") EduColors.BrightMagenta
                                        else MaterialTheme.colorScheme.primary
                                    )
                                }
                                Spacer(Modifier.height(10.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    listOf("free" to s.planFree, "pro" to s.planPro, "vip" to s.planVip).forEach { (pid, plabel) ->
                                        FilterChip(
                                            selected = u.plan == pid,
                                            onClick = {
                                                scope.launch {
                                                    repository.adminUpdateUser(u.id, AdminUpdateUserBody(plan = pid))
                                                        .onSuccess { loadAll() }
                                                        .onFailure { snackbar.showSnackbar(it.message ?: "Error") }
                                                }
                                            },
                                            label = { Text(plabel, style = MaterialTheme.typography.labelSmall) }
                                        )
                                    }
                                    Spacer(Modifier.weight(1f))
                                    if (u.id != session.user?.id) {
                                        IconButton(
                                            onClick = {
                                                scope.launch {
                                                    repository.adminDeleteUser(u.id)
                                                        .onSuccess { loadAll() }
                                                        .onFailure { snackbar.showSnackbar(it.message ?: "Error") }
                                                }
                                            }
                                        ) {
                                            Icon(Icons.Rounded.Delete, contentDescription = s.deleteUser, tint = EduColors.Terracotta)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                tab == 2 -> {
                    item {
                        OutlinedTextField(
                            value = search,
                            onValueChange = { search = it },
                            placeholder = { Text(s.search) },
                            singleLine = true,
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    val filtered = exams.filter {
                        val q = search.trim().lowercase()
                        q.isEmpty() || "${it.title} ${it.ownerName} ${it.courseName}".lowercase().contains(q)
                    }
                    items(filtered, key = { it.id }) { ex ->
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
                                    Text(ex.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                    EduTagBadge(
                                        text = if (ex.isPublic) s.publicBadge else s.privateBadge,
                                        containerColor = if (ex.isPublic) EduColors.MintAccent.copy(alpha = 0.14f)
                                        else MaterialTheme.colorScheme.surfaceVariant,
                                        contentColor = if (ex.isPublic) EduColors.MintAccent
                                        else MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    "${ex.ownerName} • ${ex.questionCount} ${s.questionsUnit}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Spacer(Modifier.height(8.dp))
                                OutlinedButton(
                                    onClick = {
                                        scope.launch {
                                            repository.adminUpdateExam(ex.id, AdminUpdateExamBody(isPublic = !ex.isPublic))
                                                .onSuccess { loadAll() }
                                                .onFailure { snackbar.showSnackbar(it.message ?: "Error") }
                                        }
                                    },
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Icon(Icons.Rounded.Public, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(if (ex.isPublic) s.makePrivate else s.makePublic)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
