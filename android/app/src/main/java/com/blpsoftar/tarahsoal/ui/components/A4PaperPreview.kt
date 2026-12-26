package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material.icons.rounded.ZoomOut
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.annotation.SuppressLint
import android.view.ViewGroup
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.viewinterop.AndroidView
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.data.ExamDetail
import com.blpsoftar.tarahsoal.data.ExamHeader
import com.blpsoftar.tarahsoal.data.MatchingBlockData
import com.blpsoftar.tarahsoal.data.MatchingPair
import com.blpsoftar.tarahsoal.data.QuestionItem
import com.blpsoftar.tarahsoal.data.QuestionTable
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.google.gson.Gson

private val PaperInk = Color(0xFF111827)
private val PaperMuted = Color(0xFF475569)
private val PaperBorder = Color(0xFF0F172A)
private val PaperSoftBg = Color(0xFFF3F4F6)
private val PaperLightBorder = Color(0xFF9CA3AF)
private val ModernHeaderBg = Color(0xFFF8FAFC)

@Composable
fun A4PaperPreview(
    exam: ExamDetail,
    baseUrl: String,
    repository: TarrahRepository? = null,
    hasUnsavedChanges: Boolean = false,
    previewRevision: Int = 0,
    modifier: Modifier = Modifier
) {
    var previewMode by remember { mutableIntStateOf(0) } // 0=exam, 1=answer key, 2=student sheet
    var keyStyle by remember { mutableStateOf("grid") }
    var sheetStyle by remember { mutableStateOf("descriptive") }
    var useServerView by remember(repository) { mutableStateOf(repository != null) }
    var serverHtml by remember { mutableStateOf<String?>(null) }
    var serverLoading by remember { mutableStateOf(false) }
    var serverError by remember { mutableStateOf<String?>(null) }
    var serverReloadTick by remember { mutableIntStateOf(0) }
    var userScale by remember { mutableFloatStateOf(1f) }
    var panX by remember { mutableFloatStateOf(0f) }
    var panY by remember { mutableFloatStateOf(0f) }
    var paperHeightPx by remember { mutableFloatStateOf(1400f) }

    val effectiveDigitMode = if (exam.header.digitMode == "auto") "persian" else exam.header.digitMode
    val templateKey = exam.header.headerTemplate.ifBlank { "classic" }
    val showLiveDraft = hasUnsavedChanges || !useServerView || repository == null

    LaunchedEffect(exam.id, previewMode, useServerView, serverReloadTick, hasUnsavedChanges, previewRevision, templateKey) {
        if (repository != null && useServerView && !hasUnsavedChanges) {
            serverLoading = true
            serverError = null
            val res = repository.fetchExamPreviewHtml(exam.id, previewMode)
            serverLoading = false
            res.onSuccess { html ->
                serverHtml = html
            }.onFailure { err ->
                serverHtml = null
                serverError = err.message
            }
        }
    }

    Column(modifier = modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        // Preview Mode & Zoom Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            listOf(
                0 to "برگه آزمون",
                1 to "پاسخ‌نامه کلید",
                2 to "برگ پاسخ دانش‌آموز"
            ).forEach { (idx, label) ->
                FilterChip(
                    selected = previewMode == idx,
                    onClick = { previewMode = idx; panY = 0f; panX = 0f },
                    label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                )
            }
            if (repository != null) {
                FilterChip(
                    selected = useServerView,
                    onClick = { useServerView = !useServerView },
                    label = { Text(if (useServerView) "نسخه دقیق سرور" else "نسخه آفلاین", style = MaterialTheme.typography.labelSmall) }
                )
                if (useServerView) {
                    IconButton(
                        onClick = { serverReloadTick++ },
                        modifier = Modifier.size(32.dp)
                    ) { Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(18.dp)) }
                }
            }
            if (!useServerView || serverHtml == null) {
                Spacer(Modifier.width(4.dp))
                IconButton(
                    onClick = {
                        userScale = (userScale - 0.25f).coerceAtLeast(0.6f)
                        if (userScale <= 1.02f) panX = 0f
                    },
                    modifier = Modifier.size(32.dp)
                ) { Icon(Icons.Rounded.ZoomOut, null, modifier = Modifier.size(18.dp)) }
                Text(toPersianDigits("${(userScale * 100).toInt()}%"), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                IconButton(
                    onClick = { userScale = (userScale + 0.3f).coerceAtMost(4.0f) },
                    modifier = Modifier.size(32.dp)
                ) { Icon(Icons.Rounded.ZoomIn, null, modifier = Modifier.size(18.dp)) }
                IconButton(
                    onClick = { userScale = 1f; panX = 0f; panY = 0f },
                    modifier = Modifier.size(32.dp)
                ) { Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(18.dp)) }
            }
        }

        if (previewMode == 1 && (!useServerView || serverHtml == null)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("grid" to "جدولی", "bubble" to "حبابی", "list" to "لیست تشریحی").forEach { (k, label) ->
                    FilterChip(
                        selected = keyStyle == k,
                        onClick = { keyStyle = k },
                        label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                    )
                }
            }
        } else if (previewMode == 2 && (!useServerView || serverHtml == null)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("descriptive" to "پاسخ‌برگ تشریحی", "optical_mcq" to "پاسخ‌برگ تستی (OMR)").forEach { (k, label) ->
                    FilterChip(
                        selected = sheetStyle == k,
                        onClick = { sheetStyle = k },
                        label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                    )
                }
            }
        }

        if (hasUnsavedChanges) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.72f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "پیش‌نمایش زنده تغییرات ذخیره‌نشده سربرگ — برای ثبت نهایی در سرور، دکمه «ذخیره سربرگ» را بزنید.",
                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                )
            }
        }

        // Exact Server-Rendered A4 Preview when saved and server mode is enabled
        if (!showLiveDraft) {
            if (serverLoading) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color(0xFF475569)),
                    contentAlignment = Alignment.Center
                ) {
                    BuildingCubeLoader(
                        label = "در حال آماده‌سازی برگه دقیق A4 از سرور...",
                        cubeSize = 86.dp,
                        textColor = Color.White,
                        onDarkBackdrop = true
                    )
                }
                return@Column
            }
            val html = serverHtml
            if (html != null) {
                ServerExamHtmlZoomView(
                    html = html,
                    baseUrl = ApiConfig.webRootUrl(baseUrl),
                    revision = previewRevision + serverReloadTick,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .border(1.dp, Color(0xFF475569), RoundedCornerShape(14.dp))
                )
                return@Column
            } else if (serverError != null) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = EduColors.Terracotta.copy(alpha = 0.12f),
                    border = BorderStroke(1.dp, EduColors.Terracotta.copy(alpha = 0.35f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "${serverError!!} — نمایش نسخه زنده آفلاین",
                        color = EduColors.Terracotta,
                        fontSize = 10.5.sp,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }
        }

        // Single Unified Multi-Touch Canvas (NO competing verticalScroll so 2-finger pinch-to-zoom works silky-smooth!)
        val density = LocalDensity.current
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xFF64748B))
                .clipToBounds()
                .pointerInput(Unit) {
                    detectTapGestures(
                        onDoubleTap = {
                            if (userScale > 1.35f) {
                                userScale = 1f
                                panX = 0f
                                panY = 0f
                            } else {
                                userScale = 2.0f
                            }
                        }
                    )
                }
                .pointerInput(Unit) {
                    detectTransformGestures { _, pan, gestureZoom, _ ->
                        val nextScale = (userScale * gestureZoom).coerceIn(0.6f, 4.0f)
                        val vw = size.width.toFloat().coerceAtLeast(1f)
                        val vh = size.height.toFloat().coerceAtLeast(1f)
                        val baseA4Px = with(density) { 640.dp.toPx() }
                        val fitScale = ((vw - with(density) { 20.dp.toPx() }) / baseA4Px).coerceIn(0.4f, 1.0f)
                        val effectiveScale = fitScale * nextScale

                        val maxPanX = ((baseA4Px * effectiveScale - vw) * 0.5f + with(density) { 40.dp.toPx() }).coerceAtLeast(0f)
                        val scaledH = paperHeightPx * effectiveScale
                        val minPanY = -(scaledH - vh + with(density) { 64.dp.toPx() }).coerceAtLeast(0f)

                        userScale = nextScale
                        panX = if (nextScale <= 1.02f) 0f else (panX + pan.x).coerceIn(-maxPanX, maxPanX)
                        panY = (panY + pan.y).coerceIn(minPanY, with(density) { 16.dp.toPx() })
                    }
                },
            contentAlignment = Alignment.TopCenter
        ) {
            val baseA4Width = 640.dp
            val fitScale = ((maxWidth - 16.dp).value / baseA4Width.value).coerceIn(0.4f, 1.0f)
            val finalScale = fitScale * userScale

            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Surface(
                    color = Color.White,
                    shadowElevation = 10.dp,
                    shape = RoundedCornerShape(2.dp),
                    modifier = Modifier
                        .padding(top = 10.dp)
                        .requiredWidth(baseA4Width)
                        .wrapContentHeight(align = Alignment.Top, unbounded = true)
                        .onSizeChanged { paperHeightPx = it.height.toFloat() }
                        .graphicsLayer {
                            transformOrigin = TransformOrigin(0.5f, 0f)
                            scaleX = finalScale
                            scaleY = finalScale
                            translationX = panX
                            translationY = panY
                        }
                ) {
                    val totalScore = exam.questions.sumOf { it.score.replace(",", ".").toDoubleOrNull() ?: 0.0 }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp, vertical = 22.dp),
                        verticalArrangement = Arrangement.spacedBy(if (templateKey == "classic") 0.dp else 12.dp)
                    ) {
                        if (exam.header.showHeader && templateKey != "none") {
                            OfficialHeaderPreview(exam.title, exam.header, baseUrl, effectiveDigitMode, totalScore)
                        }

                        when (previewMode) {
                            0 -> ExamQuestionsSheet(exam, templateKey, baseUrl, effectiveDigitMode)
                            1 -> AnswerKeySheet(exam, keyStyle, effectiveDigitMode, baseUrl)
                            2 -> StudentAnswerSheet(exam, sheetStyle, effectiveDigitMode)
                        }

                        Spacer(Modifier.height(14.dp))
                        HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = applyDigitMode(exam.header.footerMessage.ifBlank { "موفق و پیروز باشید" }, effectiveDigitMode),
                            color = PaperMuted,
                            fontSize = 10.5.sp,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            // Subtle pinch hint chip at bottom
            Surface(
                color = Color.Black.copy(alpha = 0.45f),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 8.dp)
            ) {
                Text(
                    text = "بزرگ‌نمایی با دو انگشت • جابجایی با یک انگشت • دوبار ضربه برای زوم",
                    color = Color.White,
                    fontSize = 10.sp,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                )
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun ServerExamHtmlZoomView(
    html: String,
    baseUrl: String,
    revision: Int = 0,
    modifier: Modifier = Modifier
) {
    val styledHtml = remember(html) {
        val meta = """<meta name="viewport" content="width=840, initial-scale=0.45, minimum-scale=0.25, maximum-scale=4.0, user-scalable=yes">"""
        val extraCss = """<style>html,body{background:#64748b !important;padding:12px !important;margin:0 !important;}</style>"""
        when {
            html.contains("</head>", ignoreCase = true) ->
                html.replaceFirst(Regex("</head>", RegexOption.IGNORE_CASE), "$meta$extraCss</head>")
            else -> "$meta$extraCss$html"
        }
    }
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                setBackgroundColor(android.graphics.Color.parseColor("#64748B"))
                webViewClient = WebViewClient()
                settings.apply {
                    javaScriptEnabled = true // Needed solely for KaTeX formula rendering
                    domStorageEnabled = false
                    allowFileAccess = false
                    allowContentAccess = false
                    builtInZoomControls = true
                    displayZoomControls = false
                    useWideViewPort = true
                    loadWithOverviewMode = true
                    setSupportZoom(true)
                    mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                    cacheMode = WebSettings.LOAD_NO_CACHE
                }
            }
        },
        update = { wv ->
            val renderKey = "${revision}_${styledHtml.hashCode()}"
            if (wv.tag != renderKey) {
                wv.tag = renderKey
                wv.clearCache(false)
                wv.loadDataWithBaseURL(baseUrl, styledHtml, "text/html", "UTF-8", null)
            }
        }
    )
}

private fun formatScoreStr(score: Double): String {
    return if (score % 1.0 == 0.0) score.toInt().toString() else String.format("%.2f", score).trimEnd('0').trimEnd('.')
}

@Composable
private fun OfficialHeaderPreview(title: String, h: ExamHeader, baseUrl: String, d: String, totalScore: Double) {
    val mainTitle = h.examTitleAndYear.ifBlank { title.ifBlank { "آزمون پایانی" } }
    val officeLine = listOf(h.provinceOffice, h.districtOffice, h.schoolAndShift).filter { it.isNotBlank() }.joinToString(" — ")
    val gradeText = h.gradeLevel.ifBlank { h.examGrade.ifBlank { "........" } }
    val trackText = h.fieldOfStudy.ifBlank { h.examTrack }
    val gradeAndTrack = listOf(gradeText, trackText).filter { it.isNotBlank() }.joinToString(" – ")
    val tpl = h.headerTemplate.ifBlank { "classic" }

    when (tpl) {
        "none" -> Unit

        // Exact match to reference screenshot `image_7910e4d5.png` (timeline_modern)!
        "timeline_modern" -> {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min)
                    .background(ModernHeaderBg)
            ) {
                // Thick solid dark accent bar on the RIGHT edge (start in RTL)
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .fillMaxHeight()
                        .background(PaperBorder)
                )
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    val topLine = listOf(
                        "به نام خدا",
                        h.schoolAndShift.ifBlank { h.provinceOffice },
                        h.examTitleAndYear
                    ).filter { it.isNotBlank() }.joinToString(" • ")
                    Text(applyDigitMode(topLine, d), fontSize = 9.5.sp, color = PaperMuted)
                    Text(
                        applyDigitMode(title.ifBlank { mainTitle }, d),
                        fontSize = 15.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = PaperBorder
                    )
                    val metaLine = buildList {
                        add("درس: ${h.courseName.ifBlank { "........" }}")
                        add("مدرس: ${h.teacherName.ifBlank { "........" }}")
                        add("تاریخ: ${h.examDate.ifBlank { "..../../.." }}")
                        add("مدت: ${h.duration.ifBlank { "90 دقیقه" }}")
                        add("بارم کل: ${formatScoreStr(totalScore)}")
                    }.joinToString(" • ")
                    Text(applyDigitMode(metaLine, d), fontSize = 10.sp, color = Color(0xFF1E293B))
                    Text(
                        text = "نام و نام خانوادگی: ..........................    کد: ............    کلاس: ${h.className.ifBlank { "........" }}",
                        fontSize = 9.5.sp,
                        color = Color(0xFF334155)
                    )
                    Text(
                        text = applyDigitMode(h.examInstruction.ifBlank { "پاسخ‌ها را خوانا و با خودکار آبی یا مشکی بنویسید." }, d),
                        fontSize = 9.sp,
                        color = Color(0xFF64748B)
                    )
                }
            }
        }

        // Exact match to reference screenshot `image_65edee56.png` (classic Iranian Ministry of Education grid)!
        "classic" -> {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.4.dp, PaperBorder)
            ) {
                // Top 4-row official table: Labels | Values | Merged Center Office/School/Title | Seat/Date | Merged Stamp
                Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
                    // Right Block (Col 1 + Col 2 + Col 3 + Col 4)
                    Column(modifier = Modifier.weight(4.65f)) {
                        Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
                            // Col 1 & Col 2: Student Info (4 rows)
                            Column(modifier = Modifier.weight(1.9f)) {
                                ClassicPairCell("نام :", "", d)
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                ClassicPairCell("نام خانوادگی:", "", d)
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                ClassicPairCell("پایه و رشته :", gradeAndTrack, d)
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                ClassicPairCell("نام درس:", h.courseName, d, boldVal = true)
                            }
                            VerticalCellRule()
                            // Col 3: Center Office / District / School / Exam Title & Year
                            Column(modifier = Modifier.weight(1.85f).fillMaxHeight()) {
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(1.45f).padding(horizontal = 4.dp, vertical = 3.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = applyDigitMode(h.provinceOffice.ifBlank { "اداره کل آموزش و پرورش" }, d),
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = PaperInk,
                                        textAlign = TextAlign.Center,
                                        lineHeight = 13.sp
                                    )
                                }
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(0.95f).padding(horizontal = 4.dp, vertical = 2.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = applyDigitMode(h.districtOffice.ifBlank { "مدیریت آموزش و پرورش" }, d),
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = PaperInk,
                                        textAlign = TextAlign.Center
                                    )
                                }
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(0.95f).padding(horizontal = 4.dp, vertical = 2.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = applyDigitMode(h.schoolAndShift.ifBlank { "نام دبیرستان / هنرستان" }, d),
                                        fontSize = 9.sp,
                                        color = PaperInk,
                                        textAlign = TextAlign.Center
                                    )
                                }
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(0.95f).padding(horizontal = 4.dp, vertical = 2.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = applyDigitMode(mainTitle, d),
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = PaperInk,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                            VerticalCellRule()
                            // Col 4: Seat Number + Date
                            Column(modifier = Modifier.weight(0.95f).fillMaxHeight()) {
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(1.45f).padding(horizontal = 3.dp, vertical = 3.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("شماره صندلی", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center)
                                }
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                Box(modifier = Modifier.fillMaxWidth().weight(1.9f))
                                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(0.95f).padding(horizontal = 3.dp, vertical = 2.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        applyDigitMode("تاریخ : ${h.examDate.ifBlank { "..../../.." }}", d),
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = PaperInk,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        }
                    }
                    VerticalCellRule()
                    // Col 5: Merged Stamp Cell ("مهر دبیرستان")
                    Box(
                        modifier = Modifier.weight(1.0f).fillMaxHeight().padding(4.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = h.stampText.ifBlank { "مهر دبیرستان" },
                            fontSize = 10.sp,
                            color = Color(0xFF6B7280),
                            textAlign = TextAlign.Center
                        )
                    }
                }

                HorizontalDivider(color = PaperBorder, thickness = 0.9.dp)

                // Row 5: Teacher | Start time | Duration | Page count | Page: 1
                Row(
                    modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ClassicMetaCell("نام دبیر:", weight = 0.72f, bold = true)
                    VerticalCellRule()
                    ClassicMetaCell(h.teacherName.ifBlank { "........" }, weight = 1.0f, align = TextAlign.Center)
                    VerticalCellRule()
                    ClassicMetaCell(applyDigitMode("ساعت شروع : ${h.startTime}", d), weight = 1.0f, bold = true)
                    VerticalCellRule()
                    ClassicMetaCell(applyDigitMode("مدت امتحان: ${h.duration.ifBlank { "90 دقیقه" }}", d), weight = 1.0f, bold = true, align = TextAlign.Center)
                    VerticalCellRule()
                    ClassicMetaCell(applyDigitMode("تعداد صفحه : ۱", d), weight = 0.95f, bold = true, align = TextAlign.Center)
                    VerticalCellRule()
                    ClassicMetaCell(applyDigitMode("صفحه: ۱", d), weight = 0.65f, bold = true, align = TextAlign.Center)
                }

                // Row 6: Official Grader Row (Double or Single)
                if (h.graderRowMode != "none") {
                    HorizontalDivider(color = PaperBorder, thickness = 0.9.dp)
                    Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
                        ClassicGraderBox(Modifier.weight(1f))
                        if (h.graderRowMode != "single") {
                            VerticalCellRule()
                            ClassicGraderBox(Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        "formal_double_frame" -> {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(2.2.dp, PaperBorder)
                    .padding(3.dp)
                    .border(0.9.dp, PaperBorder)
                    .padding(10.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("باسمه تعالی", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    if (officeLine.isNotBlank()) Text(applyDigitMode(officeLine, d), fontSize = 10.sp, color = PaperMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    Text(applyDigitMode(mainTitle, d), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    HorizontalDivider(color = PaperBorder, thickness = 0.9.dp)
                    HeaderMetaRow("نام و نام خانوادگی: ................................", "شماره صندلی: ..........")
                    HeaderMetaRow(applyDigitMode("نام درس: ${h.courseName.ifBlank { "........" }} | پایه: $gradeText", d), applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration.ifBlank { "90 دقیقه" }}", d))
                    HeaderMetaRow("نام دبیر: ${h.teacherName.ifBlank { "........" }} | کلاس: ${h.className.ifBlank { "...." }}", "نمره: ..................")
                }
            }
        }

        "modern_rounded_card" -> {
            Surface(
                color = ModernHeaderBg,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.2.dp, Color(0xFF1E293B)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(applyDigitMode(mainTitle, d), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = PaperBorder)
                            Text(applyDigitMode("${h.courseName.ifBlank { "نام درس" }} • پایه $gradeText", d), fontSize = 11.sp, color = Color(0xFF334155))
                        }
                        if (h.examBadgeText.isNotBlank()) {
                            Surface(color = Color(0xFF1E293B), shape = RoundedCornerShape(6.dp)) {
                                Text(h.examBadgeText, color = Color.White, fontSize = 10.sp, modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp))
                            }
                        }
                    }
                    HorizontalDivider(color = Color(0xFFCBD5E1), thickness = 0.8.dp)
                    HeaderMetaRow("نام دانش‌آموز: ..........................", applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration}", d))
                    HeaderMetaRow("دبیر: ${h.teacherName.ifBlank { "........" }} | کلاس: ${h.className.ifBlank { "...." }}", "رشته: ${trackText.ifBlank { "...." }}")
                }
            }
        }

        "logo_exam" -> {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.4.dp, PaperBorder, RoundedCornerShape(6.dp))
                    .padding(10.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (h.logoDataUrl.isNotBlank()) {
                        NetworkImageBox(
                            src = ApiConfig.resolveMediaUrl(baseUrl, h.logoDataUrl),
                            contentScale = ContentScale.Fit,
                            placeholderColor = PaperSoftBg,
                            modifier = Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)).border(0.8.dp, PaperLightBorder, RoundedCornerShape(8.dp))
                        )
                    } else {
                        Box(modifier = Modifier.size(56.dp).border(1.dp, PaperLightBorder, CircleShape), contentAlignment = Alignment.Center) {
                            Text("لوگو", fontSize = 10.sp, color = PaperMuted)
                        }
                    }
                    Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(h.logoBrandTitle.ifBlank { mainTitle }, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        if (h.logoBrandSubtitle.isNotBlank()) Text(h.logoBrandSubtitle, fontSize = 10.sp, color = PaperMuted)
                        Text(applyDigitMode("${h.courseName.ifBlank { "نام درس" }} — پایه $gradeText", d), fontSize = 11.sp, color = PaperInk)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(applyDigitMode("تاریخ: ${h.examDate.ifBlank { "...." }}", d), fontSize = 10.sp, color = PaperInk)
                        Text(applyDigitMode("مدت: ${h.duration.ifBlank { "90 دقیقه" }}", d), fontSize = 10.sp, color = PaperInk)
                        Text("نمره: ........", fontSize = 10.sp, color = PaperInk)
                    }
                }
            }
        }

        "academic_double_rule" -> {
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                HorizontalDivider(thickness = 2.2.dp, color = PaperBorder)
                HorizontalDivider(thickness = 0.8.dp, color = PaperBorder)
                Text(applyDigitMode(mainTitle, d), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                if (officeLine.isNotBlank()) Text(applyDigitMode(officeLine, d), fontSize = 10.sp, color = PaperMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                HeaderMetaRow(applyDigitMode("درس: ${h.courseName.ifBlank { "........" }} | پایه: $gradeText", d), applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration}", d))
                HeaderMetaRow("نام و نام خانوادگی: ..........................", "دبیر: ${h.teacherName.ifBlank { "........" }}")
                HorizontalDivider(thickness = 0.8.dp, color = PaperBorder)
                HorizontalDivider(thickness = 2.2.dp, color = PaperBorder)
            }
        }

        "formal_side_student" -> {
            Row(modifier = Modifier.fillMaxWidth().border(1.4.dp, PaperBorder).height(IntrinsicSize.Min)) {
                Column(modifier = Modifier.weight(1.5f).padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("باسمه تعالی", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Text(applyDigitMode(mainTitle, d), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Text(applyDigitMode("درس: ${h.courseName.ifBlank { "........" }} | پایه: $gradeText", d), fontSize = 10.5.sp, color = PaperMuted)
                    Text(applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration}", d), fontSize = 10.sp, color = PaperInk)
                }
                VerticalCellRule()
                Column(modifier = Modifier.weight(1f).background(PaperSoftBg).padding(10.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("نام: ....................", fontSize = 10.sp, color = PaperInk)
                    Text("نام خانوادگی: ............", fontSize = 10.sp, color = PaperInk)
                    Text("کلاس: ....  نمره: .......", fontSize = 10.sp, color = PaperInk)
                }
            }
        }

        "minimal_dashed_box" -> {
            val stroke = Stroke(width = 1.4f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 7f)))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .drawBehind { drawRoundRect(color = PaperBorder, cornerRadius = CornerRadius(12f, 12f), style = stroke) }
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                HeaderMetaRow(applyDigitMode(mainTitle, d), applyDigitMode(h.examDate.ifBlank { "..../../.." }, d))
                HeaderMetaRow(applyDigitMode("درس: ${h.courseName.ifBlank { "...." }} | پایه: $gradeText", d), "نام: ..........................")
                HeaderMetaRow("دبیر: ${h.teacherName.ifBlank { "...." }}", applyDigitMode("مدت: ${h.duration}", d))
            }
        }

        "classic_circle_num" -> {
            Column(
                modifier = Modifier.fillMaxWidth().border(1.4.dp, PaperBorder, RoundedCornerShape(4.dp)).padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("باسمه تعالی", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Surface(shape = CircleShape, border = BorderStroke(1.dp, PaperBorder), color = PaperSoftBg) {
                        Text(applyDigitMode(h.duration.ifBlank { "90 دقیقه" }, d), fontSize = 9.5.sp, color = PaperInk, modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp))
                    }
                }
                Text(applyDigitMode(mainTitle, d), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                HorizontalDivider(color = PaperLightBorder, thickness = 0.8.dp)
                HeaderMetaRow("نام و نام خانوادگی: ..........................", applyDigitMode("درس: ${h.courseName} | پایه: $gradeText", d))
                HeaderMetaRow("دبیر: ${h.teacherName.ifBlank { "...." }}", applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }}", d))
            }
        }

        else -> { // highschool
            Column(modifier = Modifier.fillMaxWidth().border(1.5.dp, PaperBorder)) {
                Box(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 5.dp, horizontal = 10.dp)) {
                    Text(applyDigitMode("باسمه تعالی  |  $mainTitle", d), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                }
                HorizontalDivider(color = PaperBorder, thickness = 0.9.dp)
                Column(modifier = Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    HeaderMetaRow("نام و نام خانوادگی: ..........................", "رشته: ${trackText.ifBlank { "........" }}")
                    HeaderMetaRow(applyDigitMode("نام درس: ${h.courseName.ifBlank { "........" }} | پایه: $gradeText", d), "نوبت: ${h.examShift.ifBlank { h.examTerm.ifBlank { "...." } }}")
                    HeaderMetaRow("نام دبیر: ${h.teacherName.ifBlank { "........" }}", applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration}", d))
                }
            }
        }
    }

    if (tpl != "timeline_modern" && h.headerNoticeText.isNotBlank()) {
        Text(
            text = "تذکر: ${applyDigitMode(h.headerNoticeText, d)}",
            fontSize = 9.5.sp,
            color = PaperMuted,
            modifier = Modifier.fillMaxWidth().background(PaperSoftBg, RoundedCornerShape(3.dp)).padding(horizontal = 8.dp, vertical = 4.dp)
        )
    }
}

@Composable
private fun VerticalCellRule() {
    Box(modifier = Modifier.width(0.85.dp).fillMaxHeight().background(PaperBorder))
}

@Composable
private fun ClassicPairCell(label: String, value: String, d: String, boldVal: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth().height(25.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(modifier = Modifier.weight(0.95f).padding(horizontal = 4.dp), contentAlignment = Alignment.CenterStart) {
            Text(label, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = PaperInk)
        }
        Box(modifier = Modifier.width(0.85.dp).fillMaxHeight().background(PaperBorder))
        Box(modifier = Modifier.weight(1.2f).padding(horizontal = 4.dp), contentAlignment = Alignment.Center) {
            if (value.isNotBlank()) {
                Text(
                    applyDigitMode(value, d),
                    fontSize = 9.sp,
                    fontWeight = if (boldVal) FontWeight.Bold else FontWeight.Medium,
                    color = PaperInk,
                    textAlign = TextAlign.Center,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
private fun androidx.compose.foundation.layout.RowScope.ClassicMetaCell(
    text: String,
    weight: Float,
    bold: Boolean = false,
    align: TextAlign = TextAlign.Start
) {
    Text(
        text = text,
        fontSize = 9.sp,
        fontWeight = if (bold) FontWeight.Bold else FontWeight.Medium,
        color = PaperInk,
        textAlign = align,
        modifier = Modifier.weight(weight).padding(horizontal = 5.dp, vertical = 5.dp)
    )
}

@Composable
private fun ClassicGraderBox(modifier: Modifier = Modifier) {
    Row(modifier = modifier.padding(horizontal = 6.dp, vertical = 5.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text("نام مصحح :", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = PaperInk)
            Text("تاریخ و امضاء:", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = PaperInk)
        }
        Column(verticalArrangement = Arrangement.spacedBy(3.dp), horizontalAlignment = Alignment.Start) {
            Text("نمره با عدد:", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = PaperInk)
            Text("نمره با حروف:", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = PaperInk)
        }
    }
}

@Composable
private fun HeaderMetaRow(rightText: String, leftText: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(rightText, fontSize = 10.sp, color = PaperInk, modifier = Modifier.weight(1f))
        Spacer(Modifier.width(8.dp))
        Text(leftText, fontSize = 10.sp, color = PaperInk, textAlign = TextAlign.End)
    }
}

@Composable
private fun ExamQuestionsSheet(exam: ExamDetail, templateKey: String, baseUrl: String, d: String) {
    val isCompact = exam.header.examDensity == "compact"
    val vPad = if (isCompact) 6.dp else 10.dp
    val totalScore = exam.questions.sumOf { it.score.replace(",", ".").toDoubleOrNull() ?: 0.0 }

    if (exam.questions.isEmpty()) {
        Text(
            "هنوز سوالی اضافه نشده است.",
            fontSize = 13.sp,
            color = PaperMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(vertical = 48.dp)
        )
        return
    }

    // Modern Timeline Question Layout (exact match to `image_7910e4d5.png` — NO outer table border!)
    if (templateKey == "timeline_modern") {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            exam.questions.forEachIndexed { idx, q ->
                Row(
                    modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)
                ) {
                    // Right vertical timeline accent bar (start in RTL)
                    Box(
                        modifier = Modifier
                            .width(2.5.dp)
                            .fillMaxHeight()
                            .background(PaperBorder)
                    )
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(start = 12.dp, end = 4.dp, top = 2.dp, bottom = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                color = PaperBorder,
                                shape = RoundedCornerShape(999.dp)
                            ) {
                                Text(
                                    text = applyDigitMode("سؤال ${idx + 1}", d),
                                    color = Color.White,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 2.dp)
                                )
                            }
                            Text(
                                text = applyDigitMode("(بارم: ${q.score.ifBlank { "1" }})", d),
                                color = PaperInk,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                        QuestionInnerContent(q, baseUrl, d, isCompact)
                    }
                }
            }
        }
        return
    }

    // Classic / Standard Official Bordered Exam Table (attached flush under classic header!)
    Column(modifier = Modifier.fillMaxWidth().border(1.4.dp, PaperBorder)) {
        Row(
            modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min).background(PaperSoftBg),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("ردیف", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(36.dp).padding(vertical = 5.dp), textAlign = TextAlign.Center)
            VerticalCellRule()
            Text(exam.header.questionsColumnTitle.ifBlank { "سوالات" }, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f).padding(horizontal = 8.dp, vertical = 5.dp), textAlign = TextAlign.Center)
            VerticalCellRule()
            Text("نمره", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(44.dp).padding(vertical = 5.dp), textAlign = TextAlign.Center)
        }
        HorizontalDivider(color = PaperBorder, thickness = 1.dp)

        exam.questions.forEachIndexed { idx, q ->
            Row(
                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min),
                verticalAlignment = Alignment.Top
            ) {
                Box(modifier = Modifier.width(36.dp).padding(vertical = vPad), contentAlignment = Alignment.TopCenter) {
                    Text(
                        text = applyDigitMode("${idx + 1}", d),
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = PaperInk
                    )
                }
                VerticalCellRule()
                Column(
                    modifier = Modifier.weight(1f).padding(horizontal = 8.dp, vertical = vPad),
                    verticalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    QuestionInnerContent(q, baseUrl, d, isCompact)
                }
                VerticalCellRule()
                Box(modifier = Modifier.width(44.dp).padding(vertical = vPad), contentAlignment = Alignment.TopCenter) {
                    Text(
                        text = applyDigitMode(q.score.ifBlank { "1" }, d),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = PaperInk
                    )
                }
            }
            if (idx < exam.questions.lastIndex) {
                HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp)
            }
        }

        HorizontalDivider(color = PaperBorder, thickness = 1.dp)
        Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(horizontal = 10.dp, vertical = 5.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("جمع کل نمرات", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
            Text(applyDigitMode(formatScoreStr(totalScore), d), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
        }
    }
}

@Composable
private fun QuestionInnerContent(q: QuestionItem, baseUrl: String, d: String, isCompact: Boolean) {
    val matchingData = remember(q.matching) { parseMatchingData(q) }
    val hasInlineMatching = remember(q.prompt, q.codeBlock, q.afterImagesText) {
        q.prompt.contains("[[MATCHING]]") ||
            q.codeBlock.contains("[[MATCHING]]") ||
            q.afterImagesText.contains("[[MATCHING]]")
    }
    if (q.prompt.contains("[[MATCHING]]")) {
        val parts = q.prompt.split("[[MATCHING]]")
        parts.forEachIndexed { pi, seg ->
            if (seg.isNotBlank()) {
                RichFormattedText(
                    text = seg.trim('\n'),
                    color = PaperInk,
                    fontSize = if (isCompact) 11.sp else 11.5.sp,
                    lineHeight = if (isCompact) 16.sp else 18.sp,
                    digitMode = d,
                    baseUrl = baseUrl
                )
            }
            if (pi < parts.lastIndex && matchingData != null && matchingData.pairs.isNotEmpty()) {
                PreviewMatchingBlock(matchingData, d)
            }
        }
    } else {
        RichFormattedText(
            text = q.prompt,
            color = PaperInk,
            fontSize = if (isCompact) 11.sp else 11.5.sp,
            lineHeight = if (isCompact) 16.sp else 18.sp,
            digitMode = d,
            baseUrl = baseUrl
        )
    }
    if (q.codeBlock.isNotBlank()) {
        if (q.codeBlock.contains("[[MATCHING]]")) {
            val cParts = q.codeBlock.split("[[MATCHING]]")
            cParts.forEachIndexed { ci, seg ->
                if (seg.isNotBlank()) LtrCodeBlockView(seg.trim('\n'), compact = false, baseUrl = baseUrl)
                if (ci < cParts.lastIndex && matchingData != null && matchingData.pairs.isNotEmpty()) {
                    PreviewMatchingBlock(matchingData, d)
                }
            }
        } else {
            LtrCodeBlockView(q.codeBlock, compact = false, baseUrl = baseUrl)
        }
    }
    val qImgs = q.images.filter { it.slot == "question" || it.slot.isBlank() }
    if (qImgs.isNotEmpty()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)
        ) {
            qImgs.forEach { img ->
                val resolved = ApiConfig.resolveMediaUrl(baseUrl, img.effectiveSrc)
                val wDp = if (img.width > 40) (img.width * 0.85f).dp else (img.widthPercent.coerceIn(20, 95) * 3).dp
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f, fill = false)) {
                    NetworkImageBox(
                        src = resolved,
                        contentScale = ContentScale.Fit,
                        placeholderColor = PaperSoftBg,
                        modifier = Modifier.width(wDp.coerceIn(72.dp, 280.dp)).height((wDp.value * 0.65f).dp.coerceIn(58.dp, 200.dp))
                    )
                    if (img.caption.isNotBlank()) {
                        Text(applyDigitMode(img.caption, d), fontSize = 9.sp, color = PaperMuted)
                    }
                }
            }
        }
    }
    if (q.afterImagesText.isNotBlank()) {
        if (q.afterImagesText.contains("[[MATCHING]]")) {
            val aParts = q.afterImagesText.split("[[MATCHING]]")
            aParts.forEachIndexed { ai, seg ->
                if (seg.isNotBlank()) RichFormattedText(seg.trim('\n'), color = PaperInk, fontSize = 11.sp, digitMode = d, baseUrl = baseUrl)
                if (ai < aParts.lastIndex && matchingData != null && matchingData.pairs.isNotEmpty()) {
                    PreviewMatchingBlock(matchingData, d)
                }
            }
        } else {
            RichFormattedText(q.afterImagesText, color = PaperInk, fontSize = 11.sp, digitMode = d, baseUrl = baseUrl)
        }
    }
    q.tables.forEach { tbl ->
        PreviewQuestionTable(tbl, d, baseUrl)
    }
    if (!hasInlineMatching && matchingData != null && matchingData.pairs.isNotEmpty()) {
        PreviewMatchingBlock(matchingData, d)
    }
    if (q.optionStyle != "none") {
        PreviewQuestionOptions(q, d)
    }
    repeat(q.blankLines.coerceIn(0, 8)) {
        HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp, modifier = Modifier.padding(top = 14.dp))
    }
}

@Composable
private fun PreviewQuestionTable(tbl: QuestionTable, digitMode: String, baseUrl: String) {
    val rows = remember(tbl) { tbl.matrix() }
    if (rows.isEmpty()) return
    val parsed = remember(tbl, rows) {
        ParsedInlineTable(
            widthPercent = tbl.widthPercent.coerceIn(35, 100),
            align = tbl.align,
            headerRow = tbl.headerRow,
            isLtr = tbl.direction.equals("ltr", ignoreCase = true),
            outerBorder = tbl.outerBorder,
            innerBorder = tbl.innerBorder,
            rows = rows
        )
    }
    NativeInlineTableView(
        table = parsed,
        baseUrl = baseUrl,
        textColor = PaperInk,
        borderColor = PaperBorder,
        headerBg = PaperSoftBg,
        fontSize = 10.sp,
        digitMode = digitMode
    )
}

@Composable
private fun PreviewMatchingBlock(data: MatchingBlockData, digitMode: String) {
    Column(modifier = Modifier.fillMaxWidth().border(0.8.dp, PaperBorder)) {
        Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 4.dp, horizontal = 8.dp)) {
            Text(data.leftTitle, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f))
            Text(data.rightTitle, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f))
        }
        data.pairs.forEachIndexed { i, p ->
            Row(modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp, horizontal = 8.dp)) {
                Text(applyDigitMode("${i + 1}) ${p.left}", digitMode), fontSize = 10.sp, color = PaperInk, modifier = Modifier.weight(1f))
                Text("${('آ' + i).toString()}) ${p.right}", fontSize = 10.sp, color = PaperInk, modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun PreviewQuestionOptions(q: QuestionItem, digitMode: String) {
    val labels = when (q.optionStyle) {
        "abcd_fa" -> listOf("الف", "ب", "ج", "د")
        "abcd_en" -> listOf("a", "b", "c", "d")
        "tf_fa" -> listOf("صحیح", "غلط")
        "tf_en" -> listOf("True", "False")
        else -> emptyList()
    }
    val opts = if (q.optionStyle.startsWith("tf")) labels else q.options.take(4).mapIndexedNotNull { i, v ->
        if (v.isBlank()) null else "${labels.getOrElse(i) { "" }}) $v"
    }
    if (opts.isEmpty()) return
    when (q.optionLayout) {
        "stack" -> Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            opts.forEach { Text(applyDigitMode(it, digitMode), fontSize = 10.5.sp, color = PaperInk) }
        }
        "row" -> Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            opts.forEach { Text(applyDigitMode(it, digitMode), fontSize = 10.sp, color = PaperInk, modifier = Modifier.weight(1f)) }
        }
        else -> Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            opts.chunked(2).forEach { pair ->
                Row(modifier = Modifier.fillMaxWidth()) {
                    pair.forEach { Text(applyDigitMode(it, digitMode), fontSize = 10.5.sp, color = PaperInk, modifier = Modifier.weight(1f)) }
                }
            }
        }
    }
}

@Composable
private fun AnswerKeySheet(exam: ExamDetail, style: String, d: String, baseUrl: String) {
    Text("پاسخ‌نامه کلید و راهنمای تصحیح", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = EduColors.DeepIndigo, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
    when (style) {
        "bubble" -> Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            exam.questions.forEachIndexed { idx, q ->
                val ans = q.parsedAnswer()
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(applyDigitMode("${idx + 1}.", d), fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(28.dp))
                    listOf("الف", "ب", "ج", "د").forEachIndexed { oi, lbl ->
                        val isCorrect = ans.correctOption == oi
                        Surface(
                            shape = CircleShape,
                            color = if (isCorrect) PaperBorder else Color.White,
                            border = BorderStroke(1.dp, PaperBorder),
                            modifier = Modifier.size(24.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(lbl.take(1), fontSize = 9.sp, color = if (isCorrect) Color.White else PaperInk)
                            }
                        }
                    }
                    if (ans.answerText.isNotBlank()) Text(ans.answerText, fontSize = 9.5.sp, color = PaperMuted)
                }
            }
        }
        "list" -> Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            exam.questions.forEachIndexed { idx, q ->
                val ans = q.parsedAnswer()
                Surface(color = PaperSoftBg, shape = RoundedCornerShape(4.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(8.dp)) {
                        Text(applyDigitMode("سوال ${idx + 1} (${q.score} نمره)", d), fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        val ansStr = when {
                            ans.correctOption != null -> "گزینه ${listOf("الف", "ب", "ج", "د").getOrElse(ans.correctOption) { (ans.correctOption + 1).toString() }}"
                            ans.answerText.isNotBlank() -> ans.answerText
                            else -> "ثبت نشده"
                        }
                        RichFormattedText(ansStr, color = PaperInk, fontSize = 10.5.sp, digitMode = d, baseUrl = baseUrl)
                    }
                }
            }
        }
        else -> Column(modifier = Modifier.fillMaxWidth().border(1.dp, PaperBorder)) {
            exam.questions.chunked(4).forEach { chunk ->
                Row(modifier = Modifier.fillMaxWidth()) {
                    chunk.forEach { q ->
                        val ans = q.parsedAnswer()
                        val qNum = exam.questions.indexOf(q) + 1
                        val opt = ans.correctOption?.let { listOf("الف", "ب", "ج", "د").getOrElse(it) { (it + 1).toString() } }
                            ?: ans.answerText.take(12).ifBlank { "—" }
                        Row(modifier = Modifier.weight(1f).border(0.5.dp, PaperLightBorder).padding(6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(applyDigitMode("$qNum", d), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                            Text(opt, fontSize = 10.sp, color = EduColors.DeepIndigo)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentAnswerSheet(exam: ExamDetail, style: String, d: String) {
    Text("برگ پاسخ دانش‌آموز", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
    if (style == "optical_mcq") {
        Column(modifier = Modifier.fillMaxWidth().border(1.2.dp, PaperBorder).padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            exam.questions.forEachIndexed { idx, _ ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(applyDigitMode("${idx + 1}", d), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(26.dp))
                    listOf("۱", "۲", "۳", "۴").forEach { num ->
                        Box(modifier = Modifier.size(22.dp).border(1.dp, PaperBorder, CircleShape), contentAlignment = Alignment.Center) {
                            Text(num, fontSize = 8.5.sp, color = PaperMuted)
                        }
                    }
                }
            }
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            exam.questions.forEachIndexed { idx, q ->
                Column(modifier = Modifier.fillMaxWidth().border(0.8.dp, PaperLightBorder).padding(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(applyDigitMode("پاسخ سوال ${idx + 1}", d), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        Text(applyDigitMode("بارم: ${q.score}", d), fontSize = 9.5.sp, color = PaperMuted)
                    }
                    repeat(q.blankLines.coerceIn(2, 5)) {
                        HorizontalDivider(color = PaperLightBorder, thickness = 0.6.dp, modifier = Modifier.padding(top = 15.dp))
                    }
                }
            }
        }
    }
}

fun parseMatchingData(q: QuestionItem): MatchingBlockData? {
    val el = q.matching ?: return null
    if (!el.isJsonObject) return null
    val obj = el.asJsonObject
    if (obj.has("enabled") && !obj.get("enabled").isJsonNull && obj.get("enabled").asBoolean == false) {
        return null
    }
    return runCatching {
        if (obj.has("rightItems") || obj.has("leftItems")) {
            val rArr = if (obj.has("rightItems") && obj.get("rightItems").isJsonArray) obj.getAsJsonArray("rightItems") else null
            val lArr = if (obj.has("leftItems") && obj.get("leftItems").isJsonArray) obj.getAsJsonArray("leftItems") else null
            val rList = rArr?.map { if (it.isJsonNull) "" else it.asString } ?: emptyList()
            val lList = lArr?.map { if (it.isJsonNull) "" else it.asString } ?: emptyList()
            val maxN = maxOf(rList.size, lList.size)
            if (maxN == 0) return@runCatching null
            val pairs = (0 until maxN).map { i ->
                MatchingPair(
                    left = rList.getOrElse(i) { "" },
                    right = lList.getOrElse(i) { "" }
                )
            }
            MatchingBlockData(
                leftTitle = obj.get("rightTitle")?.takeIf { !it.isJsonNull }?.asString ?: "ستون الف",
                rightTitle = obj.get("leftTitle")?.takeIf { !it.isJsonNull }?.asString ?: "ستون ب",
                pairs = pairs,
                showAnswerBox = obj.get("showAnswerBox")?.takeIf { !it.isJsonNull }?.asBoolean ?: true
            )
        } else {
            val parsed = Gson().fromJson(el, MatchingBlockData::class.java)
            if (parsed?.pairs.isNullOrEmpty()) null else parsed
        }
    }.getOrNull()
}
