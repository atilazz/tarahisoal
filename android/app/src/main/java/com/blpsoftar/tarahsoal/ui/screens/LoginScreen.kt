package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.focus.onFocusEvent
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Sms
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.R
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.AppLanguage
import com.blpsoftar.tarahsoal.data.RegisterRequest
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.BuildingCubeLoader
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.LocalAppPalette
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun LoginScreen(
    session: SessionState,
    sessionManager: SessionManager,
    repository: TarrahRepository,
    onLoggedIn: () -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()

    var tabIndex by remember { mutableIntStateOf(0) } // 0=password, 1=otp, 2=register
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var otpTarget by remember { mutableStateOf("") }
    var otpCode by remember { mutableStateOf("") }
    var otpSentMsg by remember { mutableStateOf<String?>(null) }

    var regUsername by remember { mutableStateOf("") }
    var regPassword by remember { mutableStateOf("") }
    var regFirstName by remember { mutableStateOf("") }
    var regLastName by remember { mutableStateOf("") }
    var regMobile by remember { mutableStateOf("") }
    var regEmail by remember { mutableStateOf("") }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var showServerDialog by remember { mutableStateOf(false) }

    val palette = LocalAppPalette.current
    val otpBringIntoView = remember { BringIntoViewRequester() }
    val pwdBringIntoView = remember { BringIntoViewRequester() }
    val regBringIntoView = remember { BringIntoViewRequester() }
    val scrollState = rememberScrollState()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .imePadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(scrollState)
                .padding(horizontal = 20.dp, vertical = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top quick bar: theme, language, server URL
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    TextButton(
                        onClick = { showServerDialog = true },
                        modifier = Modifier.height(38.dp)
                    ) {
                        Icon(Icons.Rounded.Dns, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("API", style = MaterialTheme.typography.labelMedium)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        IconButton(
                            onClick = {
                                scope.launch {
                                    val next = if (session.language == AppLanguage.FA) AppLanguage.EN else AppLanguage.FA
                                    sessionManager.setLanguage(next)
                                }
                            },
                            modifier = Modifier.size(38.dp)
                        ) {
                            Icon(Icons.Rounded.Language, contentDescription = s.languageLabel, modifier = Modifier.size(18.dp))
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        IconButton(
                            onClick = { scope.launch { sessionManager.setDarkMode(!session.darkMode) } },
                            modifier = Modifier.size(38.dp)
                        ) {
                            Icon(
                                if (session.darkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                contentDescription = s.darkModeLabel,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(18.dp))

            // Education App UI Hero Header
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(28.dp))
                    .background(Brush.linearGradient(palette.gradientColors))
                    .padding(24.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(120.dp)
                        .align(Alignment.TopEnd)
                        .clip(CircleShape)
                        .background(palette.orbPrimary)
                )
                Column {
                    Image(
                        painter = painterResource(id = R.drawable.ic_app_logo_square),
                        contentDescription = s.appName,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(64.dp)
                            .clip(RoundedCornerShape(16.dp))
                    )
                    Spacer(Modifier.height(14.dp))
                    Text(
                        text = s.appName,
                        style = MaterialTheme.typography.headlineLarge,
                        color = Color.White
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = s.appSubtitle,
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color.White.copy(alpha = 0.9f)
                    )
                    Spacer(Modifier.height(10.dp))
                    Surface(
                        color = Color.White.copy(alpha = 0.18f),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text(
                            text = "v${ApiConfig.APP_VERSION}",
                            color = Color.White,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                }
            }

            Spacer(Modifier.height(18.dp))

            // Main Auth Card
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(26.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = s.welcomeTitle,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = s.welcomeSubtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(14.dp))

                    // Mode Selector Chips
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(
                            0 to s.loginTabPassword,
                            1 to s.loginTabOtp,
                            2 to s.loginTabRegister
                        ).forEach { (idx, label) ->
                            FilterChip(
                                selected = tabIndex == idx,
                                onClick = {
                                    tabIndex = idx
                                    errorMsg = null
                                },
                                label = { Text(label, style = MaterialTheme.typography.labelMedium) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    Spacer(Modifier.height(14.dp))

                    when (tabIndex) {
                        0 -> {
                            OutlinedTextField(
                                value = identifier,
                                onValueChange = { identifier = it },
                                label = { Text(s.usernameOrMobile) },
                                leadingIcon = { Icon(Icons.Rounded.Person, null) },
                                singleLine = true,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(10.dp))
                            OutlinedTextField(
                                value = password,
                                onValueChange = { password = it },
                                label = { Text(s.password) },
                                leadingIcon = { Icon(Icons.Rounded.Lock, null) },
                                visualTransformation = PasswordVisualTransformation(),
                                singleLine = true,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .bringIntoViewRequester(pwdBringIntoView)
                                    .onFocusEvent { st ->
                                        if (st.isFocused) scope.launch {
                                            delay(260L)
                                            pwdBringIntoView.bringIntoView()
                                        }
                                    }
                            )
                            Spacer(Modifier.height(16.dp))
                            Button(
                                onClick = {
                                    loading = true
                                    errorMsg = null
                                    scope.launch {
                                        val res = repository.login(identifier, password)
                                        loading = false
                                        res.onSuccess { onLoggedIn() }
                                            .onFailure { errorMsg = it.message }
                                    }
                                },
                                enabled = !loading && identifier.isNotBlank() && password.isNotBlank(),
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                            ) {
                                if (loading) BuildingCubeLoader(cubeSize = 24.dp, onDarkBackdrop = true)
                                else Text(s.signIn)
                            }
                        }

                        1 -> {
                            OutlinedTextField(
                                value = otpTarget,
                                onValueChange = { otpTarget = it },
                                label = { Text(s.mobileOrEmail) },
                                leadingIcon = { Icon(Icons.Rounded.Sms, null) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                singleLine = true,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = {
                                    loading = true
                                    errorMsg = null
                                    otpSentMsg = null
                                    scope.launch {
                                        val res = repository.requestOtp(otpTarget)
                                        loading = false
                                        res.onSuccess { r ->
                                            otpSentMsg = r.message ?: s.demoOtpHint
                                        }.onFailure { errorMsg = it.message }
                                    }
                                },
                                enabled = !loading && otpTarget.isNotBlank(),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(s.sendOtp)
                            }
                            if (!otpSentMsg.isNullOrBlank()) {
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = otpSentMsg!!,
                                    color = EduColors.MintAccent,
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            OutlinedTextField(
                                value = otpCode,
                                onValueChange = { otpCode = it },
                                label = { Text("${s.otpCode} (${s.demoOtpHint})") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .bringIntoViewRequester(otpBringIntoView)
                                    .onFocusEvent { st ->
                                        if (st.isFocused) scope.launch {
                                            delay(260L)
                                            otpBringIntoView.bringIntoView()
                                        }
                                    }
                            )
                            Spacer(Modifier.height(16.dp))
                            Button(
                                onClick = {
                                    loading = true
                                    errorMsg = null
                                    scope.launch {
                                        val res = repository.verifyOtp(otpTarget, otpCode)
                                        loading = false
                                        res.onSuccess { onLoggedIn() }
                                            .onFailure { errorMsg = it.message }
                                    }
                                },
                                enabled = !loading && otpTarget.isNotBlank() && otpCode.isNotBlank(),
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                            ) {
                                if (loading) BuildingCubeLoader(cubeSize = 24.dp, onDarkBackdrop = true)
                                else Text(s.verifyAndSignIn)
                            }
                        }

                        2 -> {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = regFirstName,
                                    onValueChange = { regFirstName = it },
                                    label = { Text(s.firstName) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = regLastName,
                                    onValueChange = { regLastName = it },
                                    label = { Text(s.lastName) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = regUsername,
                                onValueChange = { regUsername = it },
                                label = { Text(s.username) },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = regPassword,
                                onValueChange = { regPassword = it },
                                label = { Text(s.password) },
                                visualTransformation = PasswordVisualTransformation(),
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = regMobile,
                                onValueChange = { regMobile = it },
                                label = { Text(s.mobileOrEmail) },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = regEmail,
                                onValueChange = { regEmail = it },
                                label = { Text(s.email) },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .bringIntoViewRequester(regBringIntoView)
                                    .onFocusEvent { st ->
                                        if (st.isFocused) scope.launch {
                                            delay(260L)
                                            regBringIntoView.bringIntoView()
                                        }
                                    }
                            )
                            Spacer(Modifier.height(14.dp))
                            Button(
                                onClick = {
                                    loading = true
                                    errorMsg = null
                                    scope.launch {
                                        val res = repository.register(
                                            RegisterRequest(
                                                username = regUsername,
                                                password = regPassword,
                                                firstName = regFirstName.ifBlank { "دبیر" },
                                                lastName = regLastName,
                                                mobile = regMobile,
                                                email = regEmail
                                            )
                                        )
                                        loading = false
                                        res.onSuccess { onLoggedIn() }
                                            .onFailure { errorMsg = it.message }
                                    }
                                },
                                enabled = !loading && regUsername.length >= 3 && regPassword.length >= 6,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                            ) {
                                if (loading) BuildingCubeLoader(cubeSize = 24.dp, onDarkBackdrop = true)
                                else Text(s.createAccount)
                            }
                        }
                    }

                    if (!errorMsg.isNullOrBlank()) {
                        Spacer(Modifier.height(12.dp))
                        Surface(
                            color = EduColors.Terracotta.copy(alpha = 0.12f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = errorMsg!!,
                                color = EduColors.Terracotta,
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                    Spacer(Modifier.height(28.dp))
                }
            }
            Spacer(Modifier.height(36.dp))
        }
    }

    if (showServerDialog) {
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

@Composable
fun ServerUrlDialog(
    currentUrl: String,
    repository: TarrahRepository,
    onApplyUrl: suspend (String) -> Unit,
    onSave: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    var urlInput by remember { mutableStateOf(currentUrl) }
    var testStatus by remember { mutableStateOf<String?>(null) }
    var testOk by remember { mutableStateOf<Boolean?>(null) }
    var testing by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(s.serverSettings) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = urlInput,
                    onValueChange = {
                        urlInput = it
                        testStatus = null
                        testOk = null
                    },
                    label = { Text(s.serverUrl) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Text(
                    text = "Preset:",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                ApiConfig.PRESET_URLS.forEach { preset ->
                    TextButton(
                        onClick = {
                            urlInput = preset
                            testStatus = null
                            testOk = null
                        },
                        modifier = Modifier.height(34.dp)
                    ) {
                        Text(preset, style = MaterialTheme.typography.labelSmall)
                    }
                }
                OutlinedButton(
                    onClick = {
                        testing = true
                        testStatus = null
                        testOk = null
                        scope.launch {
                            val normalized = ApiConfig.normalizeBaseUrl(urlInput)
                            urlInput = normalized
                            onApplyUrl(normalized)
                            val res = repository.pingHealth()
                            testing = false
                            res.onSuccess {
                                testOk = true
                                testStatus = "${s.connectionOk} (${it.appVersion ?: "ok"})\n${normalized}health"
                            }.onFailure {
                                testOk = false
                                testStatus = "${it.message ?: "Error"}\n${normalized}health"
                            }
                        }
                    },
                    enabled = !testing,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (testing) s.loading else s.testConnection)
                }
                if (!testStatus.isNullOrBlank()) {
                    Text(
                        text = testStatus!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = when (testOk) {
                            true -> EduColors.MintAccent
                            false -> EduColors.Terracotta
                            null -> MaterialTheme.colorScheme.onSurfaceVariant
                        }
                    )
                }
            }
        },
        confirmButton = {
            Button(onClick = { onSave(ApiConfig.normalizeBaseUrl(urlInput)) }) {
                Text(s.save)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(s.cancel)
            }
        }
    )
}
