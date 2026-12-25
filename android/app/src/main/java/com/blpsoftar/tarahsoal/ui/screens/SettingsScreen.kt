package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.ColorThemeChoice
import com.blpsoftar.tarahsoal.data.FontChoice
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.StorageTarget
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.UpdateProfileBody
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.LocalAppPalette
import com.blpsoftar.tarahsoal.ui.theme.fontFamilyFor
import com.blpsoftar.tarahsoal.ui.theme.themeSwatchColors
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(
    session: SessionState,
    sessionManager: SessionManager,
    repository: TarrahRepository,
    onOpenChangelog: () -> Unit,
    onBackToSite: () -> Unit = {},
    onLoggedOut: () -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var firstName by remember(session.user) { mutableStateOf(session.user?.firstName.orEmpty()) }
    var lastName by remember(session.user) { mutableStateOf(session.user?.lastName.orEmpty()) }
    var schoolName by remember(session.user) { mutableStateOf(session.user?.schoolName.orEmpty()) }
    var jobTitle by remember(session.user) { mutableStateOf(session.user?.jobTitle.orEmpty()) }
    var showServerDialog by remember { mutableStateOf(false) }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                AnimatedEntrance(delayMillis = 0) {
                    val roleLabel = if (session.user?.isSuperAdmin == true) s.roleAdmin else s.roleTeacher
                    EduHeroBanner(
                        title = s.settingsTitle,
                        subtitle = "${session.user?.displayName?.ifBlank { s.appName } ?: s.appName} • نسخه ${ApiConfig.APP_VERSION}",
                        badgeText = roleLabel
                    )
                }
            }

            // Appearance: Day/Night + Font + Language
            item {
                AnimatedEntrance(delayMillis = 70) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(s.appearanceSection, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

                        val palette = LocalAppPalette.current
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.DarkMode, null, tint = palette.primary)
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(s.darkModeLabel, style = MaterialTheme.typography.bodyLarge)
                                    Text(s.darkModeHint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            Switch(
                                checked = session.darkMode,
                                onCheckedChange = { enabled ->
                                    scope.launch { sessionManager.setDarkMode(enabled) }
                                },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = palette.primary,
                                    checkedBorderColor = palette.primaryDark,
                                    uncheckedThumbColor = Color.White,
                                    uncheckedTrackColor = Color(0xFF94A3B8),
                                    uncheckedBorderColor = Color(0xFF64748B)
                                )
                            )
                        }

                        // Color Theme Picker (Android Only: Default, Golden, Energetic, Joy)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Palette, null, tint = palette.primary, modifier = Modifier.size(18.dp))
                            Text(
                                text = if (session.language == AppLanguage.EN) "App Color Theme" else "تم رنگی اپلیکیشن",
                                style = MaterialTheme.typography.labelLarge
                            )
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            ColorThemeChoice.entries.chunked(2).forEach { pair ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    pair.forEach { themeOption ->
                                        val isSelected = session.colorTheme == themeOption
                                        val swatches = themeSwatchColors(themeOption)
                                        Surface(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clickable { scope.launch { sessionManager.setColorTheme(themeOption) } },
                                            shape = RoundedCornerShape(16.dp),
                                            color = if (isSelected) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
                                            else MaterialTheme.colorScheme.background,
                                            border = BorderStroke(
                                                width = if (isSelected) 2.dp else 1.dp,
                                                color = if (isSelected) swatches.first() else MaterialTheme.colorScheme.outlineVariant
                                            )
                                        ) {
                                            Column(
                                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 10.dp),
                                                verticalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    horizontalArrangement = Arrangement.SpaceBetween,
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                        swatches.forEach { sw ->
                                                            Box(
                                                                modifier = Modifier
                                                                    .size(15.dp)
                                                                    .clip(CircleShape)
                                                                    .background(sw)
                                                            )
                                                        }
                                                    }
                                                    if (isSelected) {
                                                        Icon(
                                                            Icons.Rounded.CheckCircle,
                                                            contentDescription = null,
                                                            tint = swatches.first(),
                                                            modifier = Modifier.size(17.dp)
                                                        )
                                                    }
                                                }
                                                Text(
                                                    text = if (session.language == AppLanguage.EN) themeOption.labelEn else themeOption.labelFa,
                                                    style = MaterialTheme.typography.labelMedium,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = themeOption.descFa,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    fontSize = 10.sp,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    }
                                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                                }
                            }
                        }

                        // Font selector (Vazir, Lalezar, Kara) with live preview
                        Text(s.fontLabel, style = MaterialTheme.typography.labelLarge)
                        FontChoice.entries.forEach { font ->
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { scope.launch { sessionManager.setFontChoice(font) } },
                                shape = RoundedCornerShape(14.dp),
                                color = if (session.fontChoice == font) MaterialTheme.colorScheme.primaryContainer
                                else MaterialTheme.colorScheme.background,
                                border = BorderStroke(
                                    1.dp,
                                    if (session.fontChoice == font) palette.primary else MaterialTheme.colorScheme.outline
                                )
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    RadioButton(
                                        selected = session.fontChoice == font,
                                        onClick = { scope.launch { sessionManager.setFontChoice(font) } }
                                    )
                                    Column {
                                        Text(
                                            text = if (session.language == AppLanguage.EN) font.labelEn else font.labelFa,
                                            fontFamily = fontFamilyFor(font),
                                            fontWeight = FontWeight.Bold,
                                            style = MaterialTheme.typography.bodyLarge
                                        )
                                        Text(
                                            text = s.fontPreviewText,
                                            fontFamily = fontFamilyFor(font),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                }
                            }
                        }

                        // Language selector (FA RTL / EN LTR)
                        Text(s.languageLabel, style = MaterialTheme.typography.labelLarge)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            AppLanguage.entries.forEach { lang ->
                                FilterChip(
                                    selected = session.language == lang,
                                    onClick = { scope.launch { sessionManager.setLanguage(lang) } },
                                    label = { Text(if (session.language == AppLanguage.EN) lang.labelEn else lang.labelFa) },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
                }
            }

            // Storage Folder: Downloads/tarahsaol or Documents/tarahsaol
            item {
                AnimatedEntrance(delayMillis = 140) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Folder, null, tint = EduColors.Terracotta)
                            Spacer(Modifier.width(8.dp))
                            Text(s.storageSection, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        }
                        Text(
                            s.storageFolderHint,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        StorageTarget.entries.forEach { target ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { scope.launch { sessionManager.setStorageTarget(target) } }
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(
                                    selected = session.storageTarget == target,
                                    onClick = { scope.launch { sessionManager.setStorageTarget(target) } }
                                )
                                Text(
                                    if (target == StorageTarget.DOWNLOADS) s.storageDownloads else s.storageDocuments,
                                    style = MaterialTheme.typography.bodyMedium
                                )
                            }
                        }
                    }
                }
                }
            }

            // Profile edit (shown when signed in via native API token)
            if (session.user != null) {
            item {
                AnimatedEntrance(delayMillis = 200) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(s.profileSection, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(firstName, { firstName = it }, label = { Text(s.firstName) }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp))
                            OutlinedTextField(lastName, { lastName = it }, label = { Text(s.lastName) }, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp))
                        }
                        OutlinedTextField(schoolName, { schoolName = it }, label = { Text(s.schoolName) }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
                        OutlinedTextField(jobTitle, { jobTitle = it }, label = { Text(s.jobTitle) }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
                        Button(
                            onClick = {
                                scope.launch {
                                    repository.updateProfile(
                                        UpdateProfileBody(
                                            firstName = firstName.trim(),
                                            lastName = lastName.trim(),
                                            schoolName = schoolName.trim(),
                                            jobTitle = jobTitle.trim()
                                        )
                                    ).onSuccess {
                                        snackbar.showSnackbar(s.profileUpdated)
                                    }.onFailure { err ->
                                        snackbar.showSnackbar(err.message ?: "Error")
                                    }
                                }
                            },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Rounded.Save, null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(s.saveChanges)
                        }
                    }
                }
                }
            }
            }

            // Server URL Card (STRICTLY Super Admin Only — clean LTR monospace styling!)
            if (session.user?.isSuperAdmin == true) {
                item {
                    AnimatedEntrance(delayMillis = 240) {
                        Surface(
                            shape = RoundedCornerShape(22.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, EduColors.PrimaryBlue.copy(alpha = 0.28f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(34.dp)
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(EduColors.PrimaryBlue.copy(alpha = 0.12f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Rounded.Dns, null, tint = EduColors.PrimaryBlue, modifier = Modifier.size(18.dp))
                                        }
                                        Column {
                                            Text(
                                                text = s.serverSettings,
                                                style = MaterialTheme.typography.titleSmall,
                                                fontWeight = FontWeight.Bold
                                            )
                                            Text(
                                                text = "فقط برای مدیر کل سامانه قابل ویرایش است",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }
                                    Box(
                                        modifier = Modifier
                                            .size(9.dp)
                                            .clip(CircleShape)
                                            .background(EduColors.MintAccent)
                                    )
                                }

                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MaterialTheme.colorScheme.background,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                        Text(
                                            text = session.baseUrl,
                                            fontFamily = FontFamily.Monospace,
                                            fontSize = 12.sp,
                                            color = EduColors.DeepIndigo,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                        )
                                    }
                                }

                                OutlinedButton(
                                    onClick = { showServerDialog = true },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Rounded.Edit, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("تغییر و تست اتصال سرور")
                                }
                            }
                        }
                    }
                }
            }

            // Changelog, Back to Panel, Logout
            item {
                AnimatedEntrance(delayMillis = 270) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = onBackToSite,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text(s.backToSite)
                    }
                    OutlinedButton(
                        onClick = onOpenChangelog,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Icon(Icons.Rounded.History, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("${s.changelogLabel} (نسخه ${ApiConfig.APP_VERSION})")
                    }
                    Button(
                        onClick = {
                            scope.launch {
                                repository.logout()
                                onLoggedOut()
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = EduColors.Terracotta),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Icon(Icons.AutoMirrored.Rounded.Logout, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(s.logout)
                    }
                }
                }
            }
        }
    }

    if (showServerDialog && session.user?.isSuperAdmin == true) {
        ServerUrlDialog(
            currentUrl = session.baseUrl,
            repository = repository,
            onApplyUrl = { nextUrl -> sessionManager.setBaseUrl(nextUrl) },
            onSave = { nextUrl ->
                scope.launch {
                    sessionManager.setBaseUrl(nextUrl)
                    showServerDialog = false
                }
            },
            onDismiss = { showServerDialog = false }
        )
    }
}
