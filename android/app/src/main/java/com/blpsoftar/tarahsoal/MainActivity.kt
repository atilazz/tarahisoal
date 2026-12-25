package com.blpsoftar.tarahsoal

import android.app.Activity
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Backup
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ColorLens
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.FileDownload
import androidx.compose.material.icons.rounded.FolderCopy
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material.icons.rounded.ViewQuilt
import androidx.compose.material.icons.rounded.Web
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.config.WebSection
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.SavedFileResult
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.AnimatedGradientSurface
import com.blpsoftar.tarahsoal.ui.components.MotionTokens
import com.blpsoftar.tarahsoal.ui.components.PulsingStatusDot
import com.blpsoftar.tarahsoal.ui.components.bounceClick
import com.blpsoftar.tarahsoal.ui.i18n.AppStrings
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.i18n.stringsFor
import com.blpsoftar.tarahsoal.ui.screens.ChangelogScreen
import com.blpsoftar.tarahsoal.ui.screens.SettingsScreen
import com.blpsoftar.tarahsoal.ui.screens.WebWorkspaceController
import com.blpsoftar.tarahsoal.ui.screens.WebWorkspaceScreen
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.TarahSoalTheme
import kotlinx.coroutines.launch

private enum class ShellDestination { WEB, SETTINGS, CHANGELOG }

private data class DrawerMenuItem(
    val section: WebSection,
    val label: String,
    val icon: ImageVector,
    val accent: Color
)

private data class BottomNavSpec(
    val id: String,
    val label: String,
    val icon: ImageVector,
    val section: WebSection? = null,
    val isSettings: Boolean = false
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val sessionManager = SessionManager(applicationContext)
        val repository = TarrahRepository(sessionManager)

        setContent {
            val session by sessionManager.stateFlow.collectAsState(initial = SessionState())
            val strings = stringsFor(session.language)
            val direction = if (session.language == AppLanguage.FA) LayoutDirection.Rtl else LayoutDirection.Ltr

            CompositionLocalProvider(
                LocalAppStrings provides strings,
                LocalLayoutDirection provides direction
            ) {
                TarahSoalTheme(
                    darkTheme = session.darkMode,
                    fontChoice = session.fontChoice
                ) {
                    TarahSoalShellRoot(
                        session = session,
                        sessionManager = sessionManager,
                        repository = repository
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TarahSoalShellRoot(
    session: SessionState,
    sessionManager: SessionManager,
    repository: TarrahRepository
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val snackbarHostState = remember { SnackbarHostState() }
    val webController = remember { WebWorkspaceController() }

    var destination by remember { mutableStateOf(ShellDestination.WEB) }
    var showExportSheet by remember { mutableStateOf(false) }
    var lastSavedFile by remember { mutableStateOf<Pair<SavedFileResult, String>?>(null) }
    var lastBackPressTime by remember { mutableLongStateOf(0L) }

    // Unified Back stack:
    // 1. Close Export sheet  2. Close Drawer  3. Changelog -> Settings  4. Settings -> Web
    // 5. WebView goBack()    6. Secondary web section -> Dashboard     7. Double-back within 2s to exit with Toast warning
    BackHandler(enabled = true) {
        when {
            showExportSheet -> showExportSheet = false
            drawerState.isOpen -> scope.launch { drawerState.close() }
            destination == ShellDestination.CHANGELOG -> destination = ShellDestination.SETTINGS
            destination == ShellDestination.SETTINGS -> destination = ShellDestination.WEB
            webController.goBack() -> Unit
            webController.activeSection != WebSection.DASHBOARD -> {
                webController.navigateTo(session.baseUrl, WebSection.DASHBOARD)
            }
            else -> {
                val now = System.currentTimeMillis()
                if (now - lastBackPressTime < 2000L) {
                    (context as? Activity)?.finish()
                } else {
                    lastBackPressTime = now
                    Toast.makeText(context, s.pressBackAgainToExit, Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    fun sectionTitle(sec: WebSection): String = when (sec) {
        WebSection.DASHBOARD -> s.sideDashboard
        WebSection.BUILDER -> s.sideBuilder
        WebSection.PUBLIC_BANK -> s.sidePublicBank
        WebSection.MEDIA -> s.sideMedia
        WebSection.COLLEAGUES -> s.sideColleagues
        WebSection.PLANS -> s.sidePlans
        WebSection.ADMIN -> s.sideAdmin
        WebSection.LANDING_THEMES -> s.sideLandingThemes
        WebSection.LANDING_CONTENT -> s.sideLandingContent
        WebSection.LANDING_FOOTER -> s.sideLandingFooter
        WebSection.BACKUPS -> s.sideBackups
        WebSection.PROFILE -> s.sideProfile
    }

    fun showSavedFileSnackbar(saved: SavedFileResult, mimeType: String) {
        lastSavedFile = saved to mimeType
        scope.launch {
            val res = snackbarHostState.showSnackbar(
                message = "${s.savedToFolder} ${saved.displayPath}",
                actionLabel = s.openFile,
                withDismissAction = true,
                duration = SnackbarDuration.Long
            )
            if (res == SnackbarResult.ActionPerformed) {
                FileStorageHelper.openFile(context, saved.uri, mimeType)
            }
        }
    }

    fun showErrorSnackbar(message: String) {
        scope.launch {
            snackbarHostState.showSnackbar(message = message, withDismissAction = true)
        }
    }

    fun openWebSection(section: WebSection) {
        destination = ShellDestination.WEB
        webController.navigateTo(session.baseUrl, section)
        scope.launch { drawerState.close() }
    }

    val mainItems = listOf(
        DrawerMenuItem(WebSection.DASHBOARD, s.sideDashboard, Icons.Rounded.Dashboard, EduColors.PrimaryBlue),
        DrawerMenuItem(WebSection.BUILDER, s.sideBuilder, Icons.Rounded.EditNote, EduColors.BrightMagenta),
        DrawerMenuItem(WebSection.PUBLIC_BANK, s.sidePublicBank, Icons.Rounded.LibraryBooks, EduColors.MintAccent),
        DrawerMenuItem(WebSection.MEDIA, s.sideMedia, Icons.Rounded.FolderCopy, EduColors.Terracotta),
        DrawerMenuItem(WebSection.COLLEAGUES, s.sideColleagues, Icons.Rounded.Group, EduColors.DeepIndigo),
        DrawerMenuItem(WebSection.PLANS, s.sidePlans, Icons.Rounded.WorkspacePremium, EduColors.PrimaryBlue),
        DrawerMenuItem(WebSection.PROFILE, s.sideProfile, Icons.Rounded.Person, EduColors.MintAccent)
    )

    val adminItems = listOf(
        DrawerMenuItem(WebSection.ADMIN, s.sideAdmin, Icons.Rounded.AdminPanelSettings, EduColors.BrightMagenta),
        DrawerMenuItem(WebSection.LANDING_THEMES, s.sideLandingThemes, Icons.Rounded.ColorLens, EduColors.PrimaryBlue),
        DrawerMenuItem(WebSection.LANDING_CONTENT, s.sideLandingContent, Icons.Rounded.ViewQuilt, EduColors.DeepIndigo),
        DrawerMenuItem(WebSection.LANDING_FOOTER, s.sideLandingFooter, Icons.Rounded.Web, EduColors.Terracotta),
        DrawerMenuItem(WebSection.BACKUPS, s.sideBackups, Icons.Rounded.Backup, EduColors.MintAccent)
    )

    val bottomItems = listOf(
        BottomNavSpec("dashboard", s.sideDashboard, Icons.Rounded.Dashboard, section = WebSection.DASHBOARD),
        BottomNavSpec("builder", s.navExams, Icons.Rounded.EditNote, section = WebSection.BUILDER),
        BottomNavSpec("public", s.navBank, Icons.Rounded.LibraryBooks, section = WebSection.PUBLIC_BANK),
        BottomNavSpec("media", s.navFiles, Icons.Rounded.FolderCopy, section = WebSection.MEDIA),
        BottomNavSpec("settings", s.navSettings, Icons.Rounded.Settings, isSettings = true)
    )

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = destination == ShellDestination.WEB,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = MaterialTheme.colorScheme.surface,
                modifier = Modifier.width(308.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxHeight()
                        .verticalScroll(rememberScrollState())
                        .statusBarsPadding()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // Animated Brand Header with drifting gradient & live status dot
                    AnimatedGradientSurface(
                        shape = RoundedCornerShape(22.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Surface(
                                    color = Color.White.copy(alpha = 0.22f),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        PulsingStatusDot(color = Color(0xFF4ADE80), size = 7.dp)
                                        Text(
                                            text = s.liveSiteBadge,
                                            color = Color.White,
                                            style = MaterialTheme.typography.labelSmall
                                        )
                                    }
                                }
                                Text(
                                    text = "v${ApiConfig.APP_VERSION}",
                                    color = Color.White.copy(alpha = 0.9f),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = s.appName,
                                color = Color.White,
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = ApiConfig.webRootUrl(session.baseUrl).removeSuffix("/"),
                                color = Color.White.copy(alpha = 0.85f),
                                style = MaterialTheme.typography.bodySmall,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Spacer(Modifier.height(6.dp))
                    DrawerSectionTitle(s.sideGroupMain)
                    mainItems.forEachIndexed { idx, item ->
                        AnimatedEntrance(delayMillis = idx * 25, offsetY = 10.dp) {
                            DrawerNavRow(
                                icon = item.icon,
                                label = item.label,
                                accent = item.accent,
                                selected = destination == ShellDestination.WEB && webController.activeSection == item.section,
                                onClick = { openWebSection(item.section) }
                            )
                        }
                    }

                    HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp), color = MaterialTheme.colorScheme.outline)
                    DrawerSectionTitle(s.sideGroupAdmin)
                    adminItems.forEach { item ->
                        DrawerNavRow(
                            icon = item.icon,
                            label = item.label,
                            accent = item.accent,
                            selected = destination == ShellDestination.WEB && webController.activeSection == item.section,
                            onClick = { openWebSection(item.section) }
                        )
                    }

                    HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp), color = MaterialTheme.colorScheme.outline)
                    DrawerSectionTitle(s.sideGroupExports)
                    DrawerNavRow(
                        icon = Icons.Rounded.PictureAsPdf,
                        label = s.exportPdfPrint,
                        accent = EduColors.Terracotta,
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            webController.printCurrentPage()
                        }
                    )
                    DrawerNavRow(
                        icon = Icons.Rounded.TableChart,
                        label = s.exportExcelCsv,
                        accent = EduColors.MintAccent,
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            val eid = webController.activeExamId
                            if (!eid.isNullOrBlank()) {
                                val url = ApiConfig.exportUrl(session.baseUrl, "export_excel.php", eid)
                                webController.downloadDirectUrl(
                                    url = url,
                                    fallbackName = "exam_${eid}.csv",
                                    mimeType = "text/csv",
                                    session = session,
                                    context = context.applicationContext,
                                    onSaved = { saved, mime -> showSavedFileSnackbar(saved, mime) },
                                    onError = { webController.exportExcelFromPage() }
                                )
                            } else {
                                webController.exportExcelFromPage()
                            }
                        }
                    )
                    DrawerNavRow(
                        icon = Icons.Rounded.FileDownload,
                        label = s.exportCenterTitle,
                        accent = EduColors.PrimaryBlue,
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            showExportSheet = true
                        }
                    )

                    HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp), color = MaterialTheme.colorScheme.outline)
                    DrawerSectionTitle(s.sideGroupApp)
                    DrawerNavRow(
                        icon = Icons.Rounded.Settings,
                        label = s.navSettings,
                        accent = EduColors.DeepIndigo,
                        selected = destination == ShellDestination.SETTINGS,
                        onClick = {
                            destination = ShellDestination.SETTINGS
                            scope.launch { drawerState.close() }
                        }
                    )
                    DrawerNavRow(
                        icon = Icons.Rounded.History,
                        label = s.changelogLabel,
                        accent = EduColors.BrightMagenta,
                        selected = destination == ShellDestination.CHANGELOG,
                        onClick = {
                            destination = ShellDestination.CHANGELOG
                            scope.launch { drawerState.close() }
                        }
                    )
                    DrawerNavRow(
                        icon = Icons.AutoMirrored.Rounded.Logout,
                        label = s.logout,
                        accent = EduColors.Terracotta,
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            destination = ShellDestination.WEB
                            webController.triggerLogoutAndClearCookies(session.baseUrl)
                        }
                    )
                    Spacer(Modifier.height(14.dp))
                }
            }
        }
    ) {
        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            snackbarHost = {
                SnackbarHost(snackbarHostState) { data ->
                    Snackbar(
                        modifier = Modifier.padding(12.dp),
                        shape = RoundedCornerShape(16.dp),
                        containerColor = MaterialTheme.colorScheme.inverseSurface,
                        contentColor = MaterialTheme.colorScheme.inverseOnSurface,
                        action = {
                            Row {
                                data.visuals.actionLabel?.let { label ->
                                    TextButton(onClick = { data.performAction() }) {
                                        Icon(Icons.Rounded.OpenInNew, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(label, color = EduColors.SoftPeriwinkle)
                                    }
                                }
                                lastSavedFile?.let { (saved, mime) ->
                                    TextButton(onClick = {
                                        FileStorageHelper.shareFile(context, saved.uri, mime, s.shareFile)
                                    }) {
                                        Icon(Icons.Rounded.Share, null, modifier = Modifier.size(16.dp), tint = Color.White)
                                    }
                                }
                            }
                        }
                    ) {
                        Text(data.visuals.message, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            },
            topBar = {
                if (destination != ShellDestination.CHANGELOG) {
                    TopAppBar(
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            titleContentColor = MaterialTheme.colorScheme.onSurface
                        ),
                        navigationIcon = {
                            IconButton(
                                onClick = { scope.launch { drawerState.open() } },
                                modifier = Modifier.bounceClick { scope.launch { drawerState.open() } }
                            ) {
                                Icon(Icons.Rounded.Menu, contentDescription = "Menu")
                            }
                        },
                        title = {
                            val titleText = when (destination) {
                                ShellDestination.WEB -> sectionTitle(webController.activeSection)
                                ShellDestination.SETTINGS -> s.settingsTitle
                                ShellDestination.CHANGELOG -> s.changelogTitle
                            }
                            AnimatedContent(
                                targetState = titleText,
                                transitionSpec = {
                                    (fadeIn(tween(220)) + slideInVertically { it / 3 }) togetherWith
                                        (fadeOut(tween(150)) + slideOutVertically { -it / 3 })
                                },
                                label = "topbar_title"
                            ) { label ->
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(
                                        text = label,
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    if (destination == ShellDestination.WEB) {
                                        PulsingStatusDot(color = EduColors.MintAccent, size = 6.dp)
                                    }
                                }
                            }
                        },
                        actions = {
                            if (destination == ShellDestination.WEB) {
                                val spinTransition = rememberInfiniteTransition(label = "refresh_spin")
                                val spinAngle by spinTransition.animateFloat(
                                    initialValue = 0f,
                                    targetValue = 360f,
                                    animationSpec = infiniteRepeatable(
                                        animation = tween(900, easing = LinearEasing),
                                        repeatMode = RepeatMode.Restart
                                    ),
                                    label = "spin_angle"
                                )
                                IconButton(onClick = { showExportSheet = true }) {
                                    Icon(
                                        Icons.Rounded.FileDownload,
                                        contentDescription = s.exportCenterTitle,
                                        tint = EduColors.PrimaryBlue
                                    )
                                }
                                IconButton(onClick = { webController.reload() }) {
                                    Icon(
                                        Icons.Rounded.Refresh,
                                        contentDescription = s.refresh,
                                        modifier = Modifier.rotate(if (webController.isLoading) spinAngle else 0f)
                                    )
                                }
                            }
                            val themeRotation by animateFloatAsState(
                                targetValue = if (session.darkMode) 180f else 0f,
                                animationSpec = MotionTokens.BouncySpring,
                                label = "theme_rot"
                            )
                            IconButton(onClick = {
                                scope.launch { sessionManager.setDarkMode(!session.darkMode) }
                            }) {
                                Icon(
                                    imageVector = if (session.darkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                    contentDescription = s.darkModeLabel,
                                    tint = if (session.darkMode) Color(0xFFFBBF24) else EduColors.DeepIndigo,
                                    modifier = Modifier.rotate(themeRotation)
                                )
                            }
                        }
                    )
                }
            },
            bottomBar = {
                if (destination != ShellDestination.CHANGELOG) {
                    AnimatedEducationBottomBar(
                        items = bottomItems,
                        selectedId = when {
                            destination == ShellDestination.SETTINGS -> "settings"
                            else -> webController.activeSection.tab
                        },
                        onSelect = { spec ->
                            if (spec.isSettings) {
                                destination = ShellDestination.SETTINGS
                            } else if (spec.section != null) {
                                openWebSection(spec.section)
                            }
                        }
                    )
                }
            }
        ) { padding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
            ) {
                // Keep the WebView alive behind Settings/Changelog so users never lose unsaved edits!
                val showWeb = destination == ShellDestination.WEB
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer {
                            alpha = if (showWeb) 1f else 0f
                            translationY = if (showWeb) 0f else 24f
                        }
                ) {
                    WebWorkspaceScreen(
                        session = session,
                        controller = webController,
                        onFileSaved = { saved, mime -> showSavedFileSnackbar(saved, mime) },
                        onError = { msg -> showErrorSnackbar(msg) },
                        onOpenServerSettings = { destination = ShellDestination.SETTINGS }
                    )
                }

                // Smooth animated overlays for native Settings & Changelog
                AnimatedContent(
                    targetState = destination,
                    transitionSpec = {
                        (fadeIn(tween(260)) + slideInHorizontally(tween(300)) { it / 6 } + scaleIn(initialScale = 0.97f)) togetherWith
                            (fadeOut(tween(180)) + slideOutHorizontally(tween(220)) { -it / 8 } + scaleOut(targetScale = 0.98f)) using
                            SizeTransform(clip = false)
                    },
                    label = "overlay_dest"
                ) { dest ->
                    when (dest) {
                        ShellDestination.WEB -> Spacer(Modifier.size(0.dp))
                        ShellDestination.SETTINGS -> SettingsScreen(
                            session = session,
                            sessionManager = sessionManager,
                            repository = repository,
                            onOpenChangelog = { destination = ShellDestination.CHANGELOG },
                            onBackToSite = { destination = ShellDestination.WEB },
                            onLoggedOut = {
                                destination = ShellDestination.WEB
                                webController.triggerLogoutAndClearCookies(session.baseUrl)
                            }
                        )
                        ShellDestination.CHANGELOG -> ChangelogScreen(
                            language = session.language,
                            repository = repository,
                            onBack = { destination = ShellDestination.SETTINGS }
                        )
                    }
                }
            }
        }
    }

    // Lively Quick Export Bottom Sheet (Word .docx/.doc, Excel .csv UTF-8 BOM, PDF A4, JSON, HTML)
    if (showExportSheet) {
        ModalBottomSheet(
            onDismissRequest = { showExportSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            ExportCenterSheet(
                s = s,
                examId = webController.activeExamId,
                onWordDocx = { eid ->
                    showExportSheet = false
                    val url = ApiConfig.exportUrl(session.baseUrl, "export_word.php", eid)
                    webController.downloadDirectUrl(
                        url, "exam_${eid}.docx",
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        session, context.applicationContext,
                        onSaved = { sv, mm -> showSavedFileSnackbar(sv, mm) },
                        onError = { err -> showErrorSnackbar(err) }
                    )
                },
                onWordDoc = { eid ->
                    showExportSheet = false
                    val url = ApiConfig.exportUrl(session.baseUrl, "export_word.php", eid, "format=doc")
                    webController.downloadDirectUrl(
                        url, "exam_${eid}.doc",
                        "application/msword",
                        session, context.applicationContext,
                        onSaved = { sv, mm -> showSavedFileSnackbar(sv, mm) },
                        onError = { err -> showErrorSnackbar(err) }
                    )
                },
                onExcel = {
                    showExportSheet = false
                    val eid = webController.activeExamId
                    if (!eid.isNullOrBlank()) {
                        val url = ApiConfig.exportUrl(session.baseUrl, "export_excel.php", eid)
                        webController.downloadDirectUrl(
                            url, "exam_${eid}.csv", "text/csv",
                            session, context.applicationContext,
                            onSaved = { sv, mm -> showSavedFileSnackbar(sv, mm) },
                            onError = { webController.exportExcelFromPage() }
                        )
                    } else {
                        webController.exportExcelFromPage()
                    }
                },
                onPdfPrint = {
                    showExportSheet = false
                    webController.printCurrentPage()
                },
                onJson = { eid ->
                    showExportSheet = false
                    val url = ApiConfig.exportUrl(session.baseUrl, "export_json.php", eid)
                    webController.downloadDirectUrl(
                        url, "exam_${eid}.json", "application/json",
                        session, context.applicationContext,
                        onSaved = { sv, mm -> showSavedFileSnackbar(sv, mm) },
                        onError = { err -> showErrorSnackbar(err) }
                    )
                },
                onHtml = { eid ->
                    showExportSheet = false
                    val url = ApiConfig.exportUrl(session.baseUrl, "export_html.php", eid)
                    webController.downloadDirectUrl(
                        url, "exam_${eid}.html", "text/html",
                        session, context.applicationContext,
                        onSaved = { sv, mm -> showSavedFileSnackbar(sv, mm) },
                        onError = { err -> showErrorSnackbar(err) }
                    )
                },
                onNoExamHint = {
                    showExportSheet = false
                    showErrorSnackbar(s.openExamFirstHint)
                }
            )
        }
    }
}

@Composable
private fun DrawerSectionTitle(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
    )
}

@Composable
private fun DrawerNavRow(
    icon: ImageVector,
    label: String,
    accent: Color,
    selected: Boolean,
    onClick: () -> Unit
) {
    val bgColor = if (selected) accent.copy(alpha = 0.14f) else Color.Transparent
    val borderStroke = if (selected) BorderStroke(1.dp, accent.copy(alpha = 0.35f)) else null
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .bounceClick(pressedScale = 0.96f, onClick = onClick),
        shape = RoundedCornerShape(15.dp),
        color = bgColor,
        border = borderStroke
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(accent.copy(alpha = if (selected) 0.22f else 0.12f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = label,
                    tint = accent,
                    modifier = Modifier.size(19.dp)
                )
            }
            Text(
                text = label,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                color = if (selected) accent else MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            if (selected) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(accent)
                )
            }
        }
    }
}

@Composable
private fun AnimatedEducationBottomBar(
    items: List<BottomNavSpec>,
    selectedId: String,
    onSelect: (BottomNavSpec) -> Unit
) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 6.dp,
        shadowElevation = 8.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically
        ) {
            items.forEach { item ->
                val isSelected = selectedId == item.id ||
                    (item.section == WebSection.DASHBOARD && selectedId !in setOf("builder", "public", "media", "settings"))
                val iconScale by animateFloatAsState(
                    targetValue = if (isSelected) 1.18f else 1f,
                    animationSpec = MotionTokens.BouncySpring,
                    label = "nav_scale"
                )
                val liftDp by animateFloatAsState(
                    targetValue = if (isSelected) -3f else 0f,
                    animationSpec = MotionTokens.BouncySpring,
                    label = "nav_lift"
                )
                val pillColor = if (isSelected) {
                    MaterialTheme.colorScheme.primaryContainer
                } else {
                    Color.Transparent
                }
                val contentColor = if (isSelected) {
                    EduColors.PrimaryBlue
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(16.dp))
                        .clickable { onSelect(item) }
                        .padding(vertical = 4.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .graphicsLayer { translationY = liftDp * density }
                            .clip(RoundedCornerShape(14.dp))
                            .background(pillColor)
                            .padding(horizontal = 14.dp, vertical = 5.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = item.label,
                            tint = contentColor,
                            modifier = Modifier
                                .size(22.dp)
                                .scale(iconScale)
                        )
                    }
                    Text(
                        text = item.label,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = contentColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun ExportCenterSheet(
    s: AppStrings,
    examId: String?,
    onWordDocx: (String) -> Unit,
    onWordDoc: (String) -> Unit,
    onExcel: () -> Unit,
    onPdfPrint: () -> Unit,
    onJson: (String) -> Unit,
    onHtml: (String) -> Unit,
    onNoExamHint: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        AnimatedEntrance(delayMillis = 0) {
            Column {
                Text(
                    text = s.exportCenterTitle,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = s.exportCenterSubtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        if (examId.isNullOrBlank()) {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = EduColors.Terracotta.copy(alpha = 0.12f),
                border = BorderStroke(1.dp, EduColors.Terracotta.copy(alpha = 0.35f))
            ) {
                Text(
                    text = s.openExamFirstHint,
                    style = MaterialTheme.typography.bodySmall,
                    color = EduColors.Terracotta,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }

        val items = listOf(
            Triple(s.exportPdfPrint, Icons.Rounded.PictureAsPdf, EduColors.Terracotta) to { onPdfPrint() },
            Triple(s.exportExcelCsv, Icons.Rounded.TableChart, EduColors.MintAccent) to { onExcel() },
            Triple(s.exportWordDocx, Icons.Rounded.Description, EduColors.PrimaryBlue) to {
                if (!examId.isNullOrBlank()) onWordDocx(examId) else onNoExamHint()
            },
            Triple(s.exportWordDoc, Icons.Rounded.Description, EduColors.DeepIndigo) to {
                if (!examId.isNullOrBlank()) onWordDoc(examId) else onNoExamHint()
            },
            Triple(s.exportJson, Icons.Rounded.Code, EduColors.BrightMagenta) to {
                if (!examId.isNullOrBlank()) onJson(examId) else onNoExamHint()
            },
            Triple(s.exportHtml, Icons.Rounded.Web, EduColors.PrimaryBlue) to {
                if (!examId.isNullOrBlank()) onHtml(examId) else onNoExamHint()
            }
        )

        items.forEachIndexed { idx, (meta, action) ->
            AnimatedEntrance(delayMillis = 40 * (idx + 1), offsetY = 14.dp) {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .bounceClick(pressedScale = 0.96f, onClick = action),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.background,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(13.dp))
                                .background(meta.third.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(meta.second, null, tint = meta.third, modifier = Modifier.size(22.dp))
                        }
                        Text(
                            text = meta.first,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(1f)
                        )
                        Icon(
                            Icons.Rounded.FileDownload,
                            null,
                            tint = meta.third,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
        Spacer(Modifier.height(22.dp))
    }
}
