package com.blpsoftar.tarahsoal

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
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
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.foundation.background
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material.icons.rounded.Web
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.config.AppSection
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.AppNotificationItem
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.notifications.NotificationPollingWorker
import com.blpsoftar.tarahsoal.notifications.TarahMessagingService
import androidx.compose.runtime.LaunchedEffect
import com.blpsoftar.tarahsoal.ui.components.AnimatedGradientSurface
import com.blpsoftar.tarahsoal.ui.components.ImageAuthHolder
import com.blpsoftar.tarahsoal.ui.components.PulsingStatusDot
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.i18n.stringsFor
import com.blpsoftar.tarahsoal.ui.screens.AdminScreen
import com.blpsoftar.tarahsoal.ui.screens.BackupsScreen
import com.blpsoftar.tarahsoal.ui.screens.ChangelogScreen
import com.blpsoftar.tarahsoal.ui.screens.ColleaguesScreen
import com.blpsoftar.tarahsoal.ui.screens.DashboardScreen
import com.blpsoftar.tarahsoal.ui.screens.ExamEditorScreen
import com.blpsoftar.tarahsoal.ui.screens.LandingCmsScreen
import com.blpsoftar.tarahsoal.ui.screens.LoginScreen
import com.blpsoftar.tarahsoal.ui.screens.MediaLibraryScreen
import com.blpsoftar.tarahsoal.ui.screens.PlansScreen
import com.blpsoftar.tarahsoal.ui.screens.PublicBankScreen
import com.blpsoftar.tarahsoal.ui.screens.SettingsScreen
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.TarahSoalTheme
import android.provider.Settings
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var pendingOpenTarget by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        NotificationPollingWorker.ensureChannel(applicationContext)
        TarahMessagingService.subscribeToDefaultTopic(applicationContext)
        handleIncomingNotificationIntent(intent)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.auto(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.auto(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
        )

        val sessionManager = SessionManager(applicationContext)
        val repository = TarrahRepository(sessionManager, applicationContext)

        setContent {
            val startupNotifPermissionLauncher = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.RequestPermission()
            ) { /* Permission state is re-checked dynamically on resume and inside shell */ }

            LaunchedEffect(Unit) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val granted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) == PackageManager.PERMISSION_GRANTED
                    if (!granted) {
                        startupNotifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
            }

            val session by sessionManager.stateFlow.collectAsState(initial = null)
            val current = session ?: return@setContent
            val strings = stringsFor(current.language)
            val direction = if (current.language == AppLanguage.FA) LayoutDirection.Rtl else LayoutDirection.Ltr

            var useDarkStatusBarIcons by remember { mutableStateOf(false) }

            LaunchedEffect(current.darkMode, current.token, current.isLoggedIn, useDarkStatusBarIcons) {
                ImageAuthHolder.token = current.token
                // On light-surface screens (Login, Exam Editor, Question Editor) in light mode, use dark icons
                // so the clock, Wi-Fi, battery, and notifications are crisp and clearly visible.
                // On the main shell with the deep-blue gradient top bar, keep light icons.
                val darkIcons = !current.darkMode && (!current.isLoggedIn || useDarkStatusBarIcons)
                val barStyle = if (darkIcons) {
                    SystemBarStyle.light(
                        AndroidColor.argb(26, 15, 23, 42),
                        AndroidColor.argb(26, 15, 23, 42)
                    )
                } else {
                    SystemBarStyle.dark(AndroidColor.argb(46, 0, 0, 0))
                }
                val navStyle = if (current.darkMode) {
                    SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                } else {
                    SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                }
                enableEdgeToEdge(statusBarStyle = barStyle, navigationBarStyle = navStyle)
                WindowCompat.getInsetsController(window, window.decorView).apply {
                    isAppearanceLightStatusBars = darkIcons
                    isAppearanceLightNavigationBars = !current.darkMode
                }
            }

            CompositionLocalProvider(
                LocalAppStrings provides strings,
                LocalLayoutDirection provides direction
            ) {
                TarahSoalTheme(
                    darkTheme = current.darkMode,
                    fontChoice = current.fontChoice,
                    colorTheme = current.colorTheme
                ) {
                    if (!current.isLoggedIn) {
                        LoginScreen(
                            session = current,
                            sessionManager = sessionManager,
                            repository = repository,
                            onLoggedIn = {}
                        )
                    } else {
                        PureNativeShell(
                            session = current,
                            sessionManager = sessionManager,
                            repository = repository,
                            pendingOpenTarget = pendingOpenTarget,
                            onConsumeOpenTarget = { pendingOpenTarget = null },
                            onStatusBarDarkIconsChange = { useDarkStatusBarIcons = it }
                        )
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingNotificationIntent(intent)
    }

    private fun handleIncomingNotificationIntent(intent: Intent?) {
        if (intent == null) return
        val raw = sequenceOf(
            intent.getStringExtra(NotificationPollingWorker.EXTRA_OPEN_TARGET),
            intent.getStringExtra("linkUrl"),
            intent.getStringExtra("url")
        ).map { it?.trim().orEmpty() }.firstOrNull { it.isNotEmpty() }.orEmpty()

        if (raw.isEmpty()) return

        intent.removeExtra(NotificationPollingWorker.EXTRA_OPEN_TARGET)
        intent.removeExtra("linkUrl")
        intent.removeExtra("url")

        if (NotificationPollingWorker.isExternalWebUrl(raw)) {
            runCatching {
                startActivity(
                    Intent(Intent.ACTION_VIEW, Uri.parse(raw)).apply {
                        addCategory(Intent.CATEGORY_BROWSABLE)
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }
                )
            }
        } else if (NotificationPollingWorker.isInAppTarget(raw)) {
            pendingOpenTarget = raw.lowercase()
        }
    }
}

private data class DrawerEntry(val section: AppSection, val label: String, val icon: ImageVector)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PureNativeShell(
    session: com.blpsoftar.tarahsoal.data.SessionState,
    sessionManager: SessionManager,
    repository: TarrahRepository,
    pendingOpenTarget: String?,
    onConsumeOpenTarget: () -> Unit,
    onStatusBarDarkIconsChange: (Boolean) -> Unit
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val drawerState = rememberDrawerState(DrawerValue.Closed)

    var activeSection by remember { mutableStateOf(AppSection.DASHBOARD) }
    var activeExamId by remember { mutableStateOf<String?>(null) }
    val backStack = remember { mutableStateListOf<AppSection>() }
    var lastBackPressMs by remember { mutableLongStateOf(0L) }
    val forceUpdatePolicy by repository.forceUpdatePolicy.collectAsState()
    var notifications by remember { mutableStateOf<List<AppNotificationItem>>(emptyList()) }
    var unreadCount by remember { mutableIntStateOf(0) }
    var showNotificationsDialog by remember { mutableStateOf(false) }
    var notifPermissionGranted by remember { mutableStateOf(NotificationPollingWorker.hasNotificationPermission(context)) }
    val lifecycleOwner = LocalLifecycleOwner.current

    val notifPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
        onResult = { granted ->
            notifPermissionGranted = granted && NotificationPollingWorker.hasNotificationPermission(context)
        }
    )

    suspend fun syncNotifications(notifyLatestOnFirstRun: Boolean = true) {
        repository.fetchNotifications().onSuccess { list ->
            notifications = list
            NotificationPollingWorker.processIncomingNotifications(
                context = context,
                list = list,
                notifyLatestOnFirstRun = notifyLatestOnFirstRun
            )
            unreadCount = NotificationPollingWorker.getUnreadCount(context, list)
        }
    }

    LaunchedEffect(activeExamId) {
        onStatusBarDarkIconsChange(activeExamId != null)
    }

    DisposableEffect(lifecycleOwner, session.isLoggedIn) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && session.isLoggedIn) {
                notifPermissionGranted = NotificationPollingWorker.hasNotificationPermission(context)
                NotificationPollingWorker.pollNow(context)
                scope.launch { syncNotifications(notifyLatestOnFirstRun = true) }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(session.baseUrl, session.isLoggedIn, session.user?.id) {
        repository.pingHealth()
        if (session.isLoggedIn) {
            NotificationPollingWorker.schedule(context)
            NotificationPollingWorker.pollNow(context)
            TarahMessagingService.syncCurrentToken(context, repository, session.user?.id.orEmpty())
            notifPermissionGranted = NotificationPollingWorker.hasNotificationPermission(context)
            syncNotifications(notifyLatestOnFirstRun = true)
            while (true) {
                delay(30_000L)
                syncNotifications(notifyLatestOnFirstRun = true)
            }
        }
    }

    fun navigateTo(target: AppSection) {
        activeExamId = null
        if (target != activeSection) {
            backStack.add(activeSection)
            if (backStack.size > 20) backStack.removeAt(0)
            activeSection = target
        }
        scope.launch { drawerState.close() }
    }

    fun openNotificationTarget(target: String) {
        when (target.trim().lowercase()) {
            "app://notifications" -> {
                showNotificationsDialog = true
                scope.launch {
                    syncNotifications(notifyLatestOnFirstRun = false)
                    NotificationPollingWorker.markAllRead(context, notifications)
                    unreadCount = 0
                }
            }
            "app://exams", "app://builder" -> navigateTo(AppSection.BUILDER)
            "app://bank" -> navigateTo(AppSection.PUBLIC_BANK)
            "app://colleagues" -> navigateTo(AppSection.COLLEAGUES)
            "app://plans" -> navigateTo(AppSection.PLANS)
            "app://settings", "app://profile" -> navigateTo(AppSection.SETTINGS)
            else -> navigateTo(AppSection.DASHBOARD)
        }
    }

    LaunchedEffect(pendingOpenTarget) {
        val tgt = pendingOpenTarget ?: return@LaunchedEffect
        openNotificationTarget(tgt)
        onConsumeOpenTarget()
    }

    fun openExam(examId: String) {
        activeExamId = examId
    }

    // Unified Hierarchical BackHandler: Close editor -> Close drawer -> Pop stack -> Dashboard -> Double-back exit
    BackHandler {
        when {
            activeExamId != null -> activeExamId = null
            drawerState.isOpen -> scope.launch { drawerState.close() }
            backStack.isNotEmpty() -> activeSection = backStack.removeAt(backStack.lastIndex)
            activeSection != AppSection.DASHBOARD -> activeSection = AppSection.DASHBOARD
            else -> {
                val now = System.currentTimeMillis()
                if (now - lastBackPressMs < 2000L) {
                    (context as? ComponentActivity)?.finish()
                } else {
                    lastBackPressMs = now
                    Toast.makeText(context, s.pressBackAgainToExit, Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    val isAdmin = session.user?.isSuperAdmin == true

    val mainEntries = listOf(
        DrawerEntry(AppSection.DASHBOARD, s.sideDashboard, Icons.Rounded.Dashboard),
        DrawerEntry(AppSection.BUILDER, s.sideBuilder, Icons.Rounded.EditNote),
        DrawerEntry(AppSection.PUBLIC_BANK, s.sidePublicBank, Icons.Rounded.LibraryBooks),
        DrawerEntry(AppSection.MEDIA, s.sideMedia, Icons.Rounded.Image),
        DrawerEntry(AppSection.COLLEAGUES, s.sideColleagues, Icons.Rounded.Group),
        DrawerEntry(AppSection.PLANS, s.sidePlans, Icons.Rounded.WorkspacePremium)
    )
    val adminEntries = if (isAdmin) listOf(
        DrawerEntry(AppSection.ADMIN, s.sideAdmin, Icons.Rounded.AdminPanelSettings),
        DrawerEntry(AppSection.LANDING_THEMES, s.sideLandingThemes, Icons.Rounded.Palette),
        DrawerEntry(AppSection.LANDING_CONTENT, s.sideLandingContent, Icons.Rounded.Web),
        DrawerEntry(AppSection.LANDING_FOOTER, s.sideLandingFooter, Icons.Rounded.Web),
        DrawerEntry(AppSection.BACKUPS, s.sideBackups, Icons.Rounded.Backup)
    ) else emptyList()
    val appEntries = listOf(
        DrawerEntry(AppSection.PROFILE, s.sideProfile, Icons.Rounded.Person),
        DrawerEntry(AppSection.SETTINGS, s.navSettings, Icons.Rounded.Settings),
        DrawerEntry(AppSection.CHANGELOG, s.changelogLabel, Icons.Rounded.History)
    )

    // Full-screen Exam Editor when an exam is open
    val currentExamId = activeExamId
    if (currentExamId != null) {
        ExamEditorScreen(
            examId = currentExamId,
            session = session,
            repository = repository,
            onBack = { activeExamId = null }
        )
        return
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerShape = RoundedCornerShape(topEnd = 24.dp, bottomEnd = 24.dp),
                windowInsets = WindowInsets(0, 0, 0, 0),
                modifier = Modifier.width(300.dp)
            ) {
                Column(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).navigationBarsPadding()) {
                    AnimatedGradientSurface(
                        shape = RoundedCornerShape(topEnd = 24.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .statusBarsPadding()
                                .padding(horizontal = 20.dp, vertical = 20.dp)
                        ) {
                            Row(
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
                                        .border(1.5.dp, Color.White.copy(alpha = 0.6f), CircleShape)
                                )
                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = s.appName,
                                            style = MaterialTheme.typography.titleLarge,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White
                                        )
                                        PulsingStatusDot(color = EduColors.MintAccent, size = 7.dp)
                                    }
                                    Text(
                                        text = session.user?.displayName.orEmpty().ifBlank { s.roleTeacher },
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = Color.White.copy(alpha = 0.94f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${if (isAdmin) s.roleAdmin else s.roleTeacher} • v${ApiConfig.APP_VERSION}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White.copy(alpha = 0.78f)
                                    )
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(8.dp))
                    Text(
                        s.sideGroupMain,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp)
                    )
                    mainEntries.forEach { entry ->
                        NavigationDrawerItem(
                            icon = { Icon(entry.icon, null) },
                            label = { Text(entry.label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            selected = activeSection == entry.section,
                            onClick = { navigateTo(entry.section) },
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                        )
                    }

                    if (adminEntries.isNotEmpty()) {
                        HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp, horizontal = 16.dp))
                        Text(
                            s.sideGroupAdmin,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp)
                        )
                        adminEntries.forEach { entry ->
                            NavigationDrawerItem(
                                icon = { Icon(entry.icon, null) },
                                label = { Text(entry.label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                                selected = activeSection == entry.section,
                                onClick = { navigateTo(entry.section) },
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                            )
                        }
                    }

                    HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp, horizontal = 16.dp))
                    Text(
                        s.sideGroupApp,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp)
                    )
                    appEntries.forEach { entry ->
                        NavigationDrawerItem(
                            icon = { Icon(entry.icon, null) },
                            label = { Text(entry.label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            selected = activeSection == entry.section,
                            onClick = { navigateTo(entry.section) },
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                        )
                    }

                    NavigationDrawerItem(
                        icon = { Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = EduColors.Terracotta) },
                        label = { Text(s.logout, color = EduColors.Terracotta) },
                        selected = false,
                        onClick = {
                            scope.launch {
                                drawerState.close()
                                repository.logout()
                            }
                        },
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                    Spacer(Modifier.height(16.dp))
                }
            }
        }
    ) {
        Scaffold(
            topBar = {
                AnimatedGradientSurface(shape = RoundedCornerShape(0.dp), modifier = Modifier.fillMaxWidth()) {
                    TopAppBar(
                        expandedHeight = 52.dp,
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = Color.Transparent,
                            navigationIconContentColor = Color.White,
                            titleContentColor = Color.White
                        ),
                        navigationIcon = {
                            IconButton(onClick = { scope.launch { drawerState.open() } }) {
                                Icon(Icons.Rounded.Menu, contentDescription = "Menu", tint = Color.White)
                            }
                        },
                        title = {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                if (activeSection == AppSection.DASHBOARD) {
                                    Image(
                                        painter = painterResource(id = R.drawable.ic_app_logo),
                                        contentDescription = null,
                                        modifier = Modifier.size(26.dp).clip(CircleShape)
                                    )
                                }
                                Text(
                                    text = when (activeSection) {
                                        AppSection.DASHBOARD -> s.appName
                                        AppSection.BUILDER -> s.sideBuilder
                                        AppSection.PUBLIC_BANK -> s.sidePublicBank
                                        AppSection.MEDIA -> s.sideMedia
                                        AppSection.COLLEAGUES -> s.sideColleagues
                                        AppSection.PLANS -> s.sidePlans
                                        AppSection.ADMIN -> s.sideAdmin
                                        AppSection.LANDING_THEMES -> s.sideLandingThemes
                                        AppSection.LANDING_CONTENT -> s.sideLandingContent
                                        AppSection.LANDING_FOOTER -> s.sideLandingFooter
                                        AppSection.BACKUPS -> s.sideBackups
                                        AppSection.PROFILE -> s.sideProfile
                                        AppSection.SETTINGS -> s.navSettings
                                        AppSection.CHANGELOG -> s.changelogTitle
                                    },
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        },
                        actions = {
                            IconButton(
                                onClick = {
                                    showNotificationsDialog = true
                                    scope.launch {
                                        syncNotifications(notifyLatestOnFirstRun = false)
                                        NotificationPollingWorker.markAllRead(context, notifications)
                                        unreadCount = 0
                                    }
                                }
                            ) {
                                Box {
                                    Icon(Icons.Rounded.Notifications, contentDescription = "اعلان‌ها", tint = Color.White)
                                    if (unreadCount > 0) {
                                        Box(
                                            modifier = Modifier
                                                .size(9.dp)
                                                .align(Alignment.TopEnd)
                                                .clip(CircleShape)
                                                .background(Color(0xFFFACC15))
                                        )
                                    }
                                }
                            }
                        }
                    )
                }
            },
            bottomBar = {
                Column {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)
                    NavigationBar(
                        containerColor = MaterialTheme.colorScheme.surface,
                        tonalElevation = 0.dp
                    ) {
                        val bottomItems = listOf(
                            Triple(AppSection.DASHBOARD, s.sideDashboard, Icons.Rounded.Dashboard),
                            Triple(AppSection.BUILDER, s.navExams, Icons.Rounded.EditNote),
                            Triple(AppSection.PUBLIC_BANK, s.navBank, Icons.Rounded.LibraryBooks),
                            Triple(AppSection.MEDIA, s.navFiles, Icons.Rounded.Image),
                            Triple(AppSection.SETTINGS, s.navSettings, Icons.Rounded.Settings)
                        )
                        bottomItems.forEach { (sec, label, icon) ->
                            NavigationBarItem(
                                selected = activeSection == sec || (sec == AppSection.SETTINGS && activeSection == AppSection.PROFILE),
                                onClick = { navigateTo(sec) },
                                icon = { Icon(icon, contentDescription = label, modifier = Modifier.size(22.dp)) },
                                label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelSmall) }
                            )
                        }
                    }
                }
            }
        ) { padding ->
            Box(modifier = Modifier.fillMaxSize().padding(padding)) {
                AnimatedContent(
                    targetState = activeSection,
                    transitionSpec = {
                        (fadeIn(tween(240)) + slideInHorizontally(spring(dampingRatio = 0.85f, stiffness = Spring.StiffnessMediumLow)) { it / 14 })
                            .togetherWith(fadeOut(tween(160)) + slideOutHorizontally(tween(160)) { -it / 16 })
                    },
                    label = "native_screen_transition"
                ) { section ->
                    when (section) {
                        AppSection.DASHBOARD, AppSection.BUILDER -> DashboardScreen(
                            session = session,
                            repository = repository,
                            onOpenExam = { openExam(it) },
                            onNavigateSection = { navigateTo(it) }
                        )
                        AppSection.PUBLIC_BANK -> PublicBankScreen(
                            repository = repository,
                            baseUrl = session.baseUrl,
                            onClonedExam = { openExam(it) }
                        )
                        AppSection.MEDIA -> MediaLibraryScreen(
                            session = session,
                            repository = repository
                        )
                        AppSection.COLLEAGUES -> ColleaguesScreen(
                            repository = repository,
                            onOpenExam = { openExam(it) }
                        )
                        AppSection.PLANS -> PlansScreen(
                            session = session,
                            repository = repository
                        )
                        AppSection.ADMIN -> AdminScreen(
                            session = session,
                            repository = repository,
                            onOpenLandingCms = { tabIdx ->
                                val target = when (tabIdx) {
                                    0 -> AppSection.LANDING_THEMES
                                    1 -> AppSection.LANDING_CONTENT
                                    else -> AppSection.LANDING_FOOTER
                                }
                                navigateTo(target)
                            },
                            onOpenBackups = { navigateTo(AppSection.BACKUPS) }
                        )
                        AppSection.LANDING_THEMES -> LandingCmsScreen(initialTab = 0, repository = repository)
                        AppSection.LANDING_CONTENT -> LandingCmsScreen(initialTab = 1, repository = repository)
                        AppSection.LANDING_FOOTER -> LandingCmsScreen(initialTab = 2, repository = repository)
                        AppSection.BACKUPS -> BackupsScreen(session = session, repository = repository)
                        AppSection.PROFILE, AppSection.SETTINGS -> SettingsScreen(
                            session = session,
                            sessionManager = sessionManager,
                            repository = repository,
                            onOpenChangelog = { navigateTo(AppSection.CHANGELOG) },
                            onBackToSite = { navigateTo(AppSection.DASHBOARD) },
                            onLoggedOut = {}
                        )
                        AppSection.CHANGELOG -> ChangelogScreen(
                            language = session.language,
                            repository = repository,
                            onBack = {
                                if (backStack.isNotEmpty()) activeSection = backStack.removeAt(backStack.lastIndex)
                                else activeSection = AppSection.DASHBOARD
                            }
                        )
                    }
                }
            }
        }
    }

    if (showNotificationsDialog) {
        AlertDialog(
            onDismissRequest = { showNotificationsDialog = false },
            icon = { Icon(Icons.Rounded.Notifications, null, tint = MaterialTheme.colorScheme.primary) },
            title = { Text("اعلان‌های طراح سوال", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (!notifPermissionGranted) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = EduColors.Terracotta.copy(alpha = 0.12f),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    "اجازه نمایش اعلان در تنظیمات گوشی غیرفعال است.",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = EduColors.Terracotta,
                                    fontWeight = FontWeight.Bold
                                )
                                TextButton(
                                    onClick = {
                                        runCatching {
                                            val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                                putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                                            }
                                            context.startActivity(intent)
                                        }
                                    }
                                ) { Text("فعال‌سازی اعلان در تنظیمات گوشی") }
                            }
                        }
                    }
                    if (notifications.isEmpty()) {
                        Text("در حال حاضر اعلان جدیدی وجود ندارد.", style = MaterialTheme.typography.bodyMedium)
                    } else {
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(notifications) { item ->
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text(item.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                        Text(item.body, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        if (NotificationPollingWorker.isExternalWebUrl(item.linkUrl)) {
                                            TextButton(
                                                onClick = {
                                                    runCatching {
                                                        context.startActivity(
                                                            Intent(Intent.ACTION_VIEW, Uri.parse(item.linkUrl.trim())).apply {
                                                                addCategory(Intent.CATEGORY_BROWSABLE)
                                                            }
                                                        )
                                                    }
                                                }
                                            ) { Text("مشاهده لینک در مرورگر") }
                                        } else if (NotificationPollingWorker.isInAppTarget(item.linkUrl)) {
                                            TextButton(
                                                onClick = {
                                                    showNotificationsDialog = false
                                                    openNotificationTarget(item.linkUrl)
                                                }
                                            ) { Text("باز کردن در اپ: ${NotificationPollingWorker.inAppTargetLabel(item.linkUrl)}") }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        scope.launch {
                            syncNotifications(notifyLatestOnFirstRun = false)
                            NotificationPollingWorker.markAllRead(context, notifications)
                            unreadCount = 0
                        }
                    }
                ) { Text("بروزرسانی") }
            },
            confirmButton = {
                TextButton(onClick = { showNotificationsDialog = false }) { Text("بستن") }
            }
        )
    }

    forceUpdatePolicy?.let { pol ->
        AlertDialog(
            onDismissRequest = { /* Blocking force update dialog */ },
            icon = { Icon(Icons.Rounded.SystemUpdate, null, tint = EduColors.Terracotta) },
            title = { Text("به‌روزرسانی اجباری اپلیکیشن", fontWeight = FontWeight.Bold) },
            text = {
                Text(
                    pol.androidUpdateMessage.ifBlank {
                        "نسخه فعلی اپلیکیشن قدیمی است. لطفاً برای ادامه کار جدیدترین نسخه را نصب کنید."
                    },
                    style = MaterialTheme.typography.bodyMedium
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val url = pol.androidUpdateUrl.trim()
                        if (url.startsWith("http://") || url.startsWith("https://")) {
                            runCatching {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                            }
                        }
                    }
                ) { Text("دانلود نسخه جدید") }
            }
        )
    }
}
