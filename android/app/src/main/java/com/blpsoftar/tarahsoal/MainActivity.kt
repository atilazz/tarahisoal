package com.blpsoftar.tarahsoal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.i18n.stringsFor
import com.blpsoftar.tarahsoal.ui.screens.AdminScreen
import com.blpsoftar.tarahsoal.ui.screens.ChangelogScreen
import com.blpsoftar.tarahsoal.ui.screens.DashboardScreen
import com.blpsoftar.tarahsoal.ui.screens.ExamEditorScreen
import com.blpsoftar.tarahsoal.ui.screens.LoginScreen
import com.blpsoftar.tarahsoal.ui.screens.PlansScreen
import com.blpsoftar.tarahsoal.ui.screens.PublicBankScreen
import com.blpsoftar.tarahsoal.ui.screens.SettingsScreen
import com.blpsoftar.tarahsoal.ui.theme.TarahSoalTheme

private enum class MainTab { EXAMS, BANK, PLANS, ADMIN, SETTINGS }

private data class NavItem(
    val tab: MainTab,
    val label: String,
    val icon: ImageVector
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
                    TarahSoalAppRoot(
                        session = session,
                        sessionManager = sessionManager,
                        repository = repository
                    )
                }
            }
        }
    }
}

@Composable
private fun TarahSoalAppRoot(
    session: SessionState,
    sessionManager: SessionManager,
    repository: TarrahRepository
) {
    val s = LocalAppStrings.current
    var currentTab by remember { mutableStateOf(MainTab.EXAMS) }
    var openExamId by remember { mutableStateOf<String?>(null) }
    var showChangelog by remember { mutableStateOf(false) }

    if (!session.isLoggedIn) {
        LoginScreen(
            session = session,
            sessionManager = sessionManager,
            repository = repository,
            onLoggedIn = {
                currentTab = MainTab.EXAMS
                openExamId = null
                showChangelog = false
            }
        )
        return
    }

    if (showChangelog) {
        ChangelogScreen(
            language = session.language,
            repository = repository,
            onBack = { showChangelog = false }
        )
        return
    }

    openExamId?.let { eid ->
        ExamEditorScreen(
            examId = eid,
            session = session,
            repository = repository,
            onBack = { openExamId = null }
        )
        return
    }

    val isAdmin = session.user?.isSuperAdmin == true
    val navItems = buildList {
        add(NavItem(MainTab.EXAMS, s.navExams, Icons.Rounded.Assignment))
        add(NavItem(MainTab.BANK, s.navBank, Icons.Rounded.LibraryBooks))
        add(NavItem(MainTab.PLANS, s.navPlans, Icons.Rounded.WorkspacePremium))
        if (isAdmin) {
            add(NavItem(MainTab.ADMIN, s.navAdmin, Icons.Rounded.AdminPanelSettings))
        }
        add(NavItem(MainTab.SETTINGS, s.navSettings, Icons.Rounded.Settings))
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                navItems.forEach { item ->
                    NavigationBarItem(
                        selected = currentTab == item.tab,
                        onClick = { currentTab = item.tab },
                        icon = { Icon(item.icon, contentDescription = item.label) },
                        label = { Text(item.label, maxLines = 1) }
                    )
                }
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            when (currentTab) {
                MainTab.EXAMS -> DashboardScreen(
                    session = session,
                    repository = repository,
                    onOpenExam = { openExamId = it }
                )
                MainTab.BANK -> PublicBankScreen(
                    repository = repository,
                    onClonedExam = { newId ->
                        currentTab = MainTab.EXAMS
                        openExamId = newId
                    }
                )
                MainTab.PLANS -> PlansScreen(
                    session = session,
                    repository = repository
                )
                MainTab.ADMIN -> if (isAdmin) {
                    AdminScreen(
                        session = session,
                        repository = repository
                    )
                } else {
                    DashboardScreen(
                        session = session,
                        repository = repository,
                        onOpenExam = { openExamId = it }
                    )
                }
                MainTab.SETTINGS -> SettingsScreen(
                    session = session,
                    sessionManager = sessionManager,
                    repository = repository,
                    onOpenChangelog = { showChangelog = true },
                    onLoggedOut = {
                        currentTab = MainTab.EXAMS
                        openExamId = null
                    }
                )
            }
        }
    }
}
