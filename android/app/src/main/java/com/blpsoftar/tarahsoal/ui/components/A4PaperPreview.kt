package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.ExamDetail
import com.blpsoftar.tarahsoal.data.ExamHeader
import com.blpsoftar.tarahsoal.data.MatchingBlockData
import com.blpsoftar.tarahsoal.data.QuestionItem
import com.blpsoftar.tarahsoal.data.QuestionTable
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.google.gson.Gson

private val PaperInk = Color(0xFF111827)
private val PaperMuted = Color(0xFF4B5563)
private val PaperBorder = Color(0xFF1F2937)
private val PaperSoftBg = Color(0xFFF3F4F6)
private val PaperLightBorder = Color(0xFF9CA3AF)

@Composable
fun A4PaperPreview(
    exam: ExamDetail,
    baseUrl: String,
    modifier: Modifier = Modifier
) {
    var previewMode by remember { mutableIntStateOf(0) } // 0=exam, 1=answer key, 2=student sheet
    var keyStyle by remember { mutableStateOf("grid") } // grid, bubble, list
    var sheetStyle by remember { mutableStateOf("descriptive") } // descriptive, optical_mcq
    var zoom by remember { mutableFloatStateOf(1f) }
    var panX by remember { mutableFloatStateOf(0f) }
    var panY by remember { mutableFloatStateOf(0f) }

    Column(modifier = modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        // Preview Mode Bar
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
                    onClick = { previewMode = idx },
                    label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                )
            }
            Spacer(Modifier.width(4.dp))
            IconButton(onClick = { zoom = (zoom - 0.15f).coerceAtLeast(0.75f) }, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.ZoomOut, null, modifier = Modifier.size(18.dp))
            }
            Text("${(zoom * 100).toInt()}%", style = MaterialTheme.typography.labelSmall)
            IconButton(onClick = { zoom = (zoom + 0.15f).coerceAtMost(2.5f) }, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.ZoomIn, null, modifier = Modifier.size(18.dp))
            }
            IconButton(
                onClick = { zoom = 1f; panX = 0f; panY = 0f },
                modifier = Modifier.size(32.dp)
            ) {
                Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(18.dp))
            }
        }

        // Sub-mode options for Answer Key & Student Sheet
        if (previewMode == 1) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("grid" to "جدولی", "bubble" to "حبابی", "list" to "لیست تشریحی").forEach { (k, label) ->
                    FilterChip(
                        selected = keyStyle == k,
                        onClick = { keyStyle = k },
                        label = { Text(label, style = MaterialTheme.typography.labelSmall) }
                    )
                }
            }
        } else if (previewMode == 2) {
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

        // Printable White A4 Surface Container
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(16.dp))
                .background(Color(0xFFCBD5E1))
                .pointerInput(Unit) {
                    detectTransformGestures { _, pan, gestureZoom, _ ->
                        zoom = (zoom * gestureZoom).coerceIn(0.75f, 2.5f)
                        if (zoom > 1.01f) {
                            panX += pan.x
                            panY += pan.y
                        } else {
                            panX = 0f
                            panY = 0f
                        }
                    }
                }
                .verticalScroll(rememberScrollState())
                .padding(10.dp),
            contentAlignment = Alignment.TopCenter
        ) {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Surface(
                    color = Color.White,
                    shadowElevation = 6.dp,
                    shape = RoundedCornerShape(4.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .graphicsLayer {
                            scaleX = zoom
                            scaleY = zoom
                            translationX = panX
                            translationY = panY
                        }
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        // Official Header (all 11 templates)
                        if (exam.header.showHeader && exam.header.headerTemplate != "none") {
                            OfficialHeaderPreview(exam.title, exam.header, baseUrl)
                        }

                        when (previewMode) {
                            0 -> ExamQuestionsSheet(exam, baseUrl)
                            1 -> AnswerKeySheet(exam, keyStyle)
                            2 -> StudentAnswerSheet(exam, sheetStyle)
                        }

                        Spacer(Modifier.height(6.dp))
                        HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp)
                        Text(
                            text = applyDigitMode(exam.header.footerMessage.ifBlank { "موفق و پیروز باشید" }, exam.header.digitMode),
                            color = PaperMuted,
                            fontSize = 9.5.sp,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun OfficialHeaderPreview(title: String, h: ExamHeader, baseUrl: String) {
    val d = h.digitMode
    val mainTitle = h.examTitleAndYear.ifBlank { title.ifBlank { "آزمون پایانی" } }
    val subLine = listOf(h.provinceOffice, h.districtOffice, h.schoolAndShift).filter { it.isNotBlank() }.joinToString(" — ")
    val courseLine = "${h.courseName.ifBlank { "نام درس" }} | ${h.gradeLevel.ifBlank { h.examGrade.ifBlank { "پایه" } }}"
    val metaRight = "دبیر: ${h.teacherName.ifBlank { "........" }} | کلاس: ${h.className.ifBlank { "...." }}"
    val metaLeft = "تاریخ: ${applyDigitMode(h.examDate.ifBlank { "..../../.." }, d)} | مدت: ${applyDigitMode(h.duration.ifBlank { "60 دقیقه" }, d)}"

    when (h.headerTemplate) {
        "none" -> Unit

        "formal_double_frame" -> {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(2.dp, PaperBorder)
                    .padding(2.dp)
                    .border(0.8.dp, PaperBorder)
                    .padding(8.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("باسمه تعالی", fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    if (subLine.isNotBlank()) Text(subLine, fontSize = 8.sp, color = PaperMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    Text(applyDigitMode(mainTitle, d), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                    HeaderMetaRow("نام و نام خانوادگی: ........................", "شماره صندلی: ........")
                    HeaderMetaRow(applyDigitMode(courseLine, d), metaLeft)
                    HeaderMetaRow(metaRight, "نمره: ...............")
                }
            }
        }

        "modern_rounded_card" -> {
            Surface(
                color = Color(0xFFF8FAFC),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.2.dp, Color(0xFF334155)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(9.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(applyDigitMode(mainTitle, d), fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
                            Text(applyDigitMode(courseLine, d), fontSize = 9.sp, color = Color(0xFF334155))
                        }
                        if (h.examBadgeText.isNotBlank()) {
                            Surface(color = Color(0xFF1E293B), shape = RoundedCornerShape(6.dp)) {
                                Text(h.examBadgeText, color = Color.White, fontSize = 8.sp, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp))
                            }
                        }
                    }
                    HorizontalDivider(color = Color(0xFFCBD5E1), thickness = 0.8.dp)
                    HeaderMetaRow("نام دانش‌آموز: .....................", metaLeft)
                    HeaderMetaRow(metaRight, "کلاس / رشته: ${h.fieldOfStudy.ifBlank { "...." }}")
                }
            }
        }

        "logo_exam" -> {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.2.dp, PaperBorder, RoundedCornerShape(6.dp))
                    .padding(8.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (h.logoDataUrl.isNotBlank()) {
                        NetworkImageBox(
                            src = ApiConfig.resolveMediaUrl(baseUrl, h.logoDataUrl),
                            contentScale = ContentScale.Fit,
                            placeholderColor = PaperSoftBg,
                            modifier = Modifier.size(44.dp).clip(RoundedCornerShape(6.dp)).border(0.6.dp, PaperLightBorder, RoundedCornerShape(6.dp))
                        )
                    } else {
                        Box(
                            modifier = Modifier.size(40.dp).border(1.dp, PaperLightBorder, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("لوگو", fontSize = 8.sp, color = PaperMuted)
                        }
                    }
                    Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(h.logoBrandTitle.ifBlank { mainTitle }, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        if (h.logoBrandSubtitle.isNotBlank()) Text(h.logoBrandSubtitle, fontSize = 8.sp, color = PaperMuted)
                        Text(applyDigitMode(courseLine, d), fontSize = 8.8.sp, color = PaperInk)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(applyDigitMode("تاریخ: ${h.examDate.ifBlank { "...." }}", d), fontSize = 7.8.sp, color = PaperInk)
                        Text(applyDigitMode("مدت: ${h.duration.ifBlank { "60د" }}", d), fontSize = 7.8.sp, color = PaperInk)
                        Text("نمره: ....", fontSize = 7.8.sp, color = PaperInk)
                    }
                }
            }
        }

        "academic_double_rule" -> {
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                HorizontalDivider(thickness = 2.dp, color = PaperBorder)
                HorizontalDivider(thickness = 0.7.dp, color = PaperBorder)
                Text(applyDigitMode(mainTitle, d), fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                if (subLine.isNotBlank()) Text(subLine, fontSize = 8.sp, color = PaperMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                HeaderMetaRow(applyDigitMode(courseLine, d), metaLeft)
                HeaderMetaRow("نام و نام خانوادگی: ........................", metaRight)
                HorizontalDivider(thickness = 0.7.dp, color = PaperBorder)
                HorizontalDivider(thickness = 2.dp, color = PaperBorder)
            }
        }

        "formal_side_student" -> {
            Row(modifier = Modifier.fillMaxWidth().border(1.2.dp, PaperBorder)) {
                Column(modifier = Modifier.weight(1.4f).padding(7.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("باسمه تعالی", fontSize = 8.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Text(applyDigitMode(mainTitle, d), fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Text(applyDigitMode(courseLine, d), fontSize = 8.5.sp, color = PaperMuted)
                    Text(metaLeft, fontSize = 8.sp, color = PaperInk)
                }
                Box(modifier = Modifier.width(1.dp).height(62.dp).background(PaperBorder))
                Column(modifier = Modifier.weight(1f).background(PaperSoftBg).padding(7.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("نام: ................", fontSize = 8.sp, color = PaperInk)
                    Text("نام خانوادگی: ........", fontSize = 8.sp, color = PaperInk)
                    Text("کلاس: ....  نمره: ....", fontSize = 8.sp, color = PaperInk)
                }
            }
        }

        "minimal_dashed_box" -> {
            val stroke = Stroke(width = 1.2f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 6f)))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .drawBehind {
                        drawRoundRect(color = PaperBorder, cornerRadius = CornerRadius(12f, 12f), style = stroke)
                    }
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                HeaderMetaRow(applyDigitMode(mainTitle, d), applyDigitMode(h.examDate.ifBlank { "..../../.." }, d))
                HeaderMetaRow(applyDigitMode(courseLine, d), "نام: ......................")
                HeaderMetaRow(metaRight, "مدت: ${applyDigitMode(h.duration, d)}")
            }
        }

        "classic_circle_num" -> {
            Column(
                modifier = Modifier.fillMaxWidth().border(1.2.dp, PaperBorder, RoundedCornerShape(4.dp)).padding(7.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("باسمه تعالی", fontSize = 8.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Surface(shape = CircleShape, border = BorderStroke(1.dp, PaperBorder), color = PaperSoftBg) {
                        Text(applyDigitMode(h.duration.ifBlank { "60'" }, d), fontSize = 7.5.sp, color = PaperInk, modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp))
                    }
                }
                Text(applyDigitMode(mainTitle, d), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp)
                HeaderMetaRow("نام و نام خانوادگی: ...................", applyDigitMode(courseLine, d))
                HeaderMetaRow(metaRight, metaLeft)
            }
        }

        "timeline_modern" -> {
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Box(modifier = Modifier.width(4.dp).height(34.dp).background(Color(0xFF334155), RoundedCornerShape(2.dp)))
                    Spacer(Modifier.width(7.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(applyDigitMode(mainTitle, d), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        Text(applyDigitMode(courseLine, d), fontSize = 8.5.sp, color = PaperMuted)
                    }
                    Text(applyDigitMode(h.examDate.ifBlank { "..../../.." }, d), fontSize = 8.sp, fontWeight = FontWeight.Bold, color = Color(0xFF334155))
                }
                Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg, RoundedCornerShape(4.dp)).padding(horizontal = 7.dp, vertical = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("نام: ................", fontSize = 8.sp, color = PaperInk)
                    Text("کلاس: ${h.className.ifBlank { "...." }}", fontSize = 8.sp, color = PaperInk)
                    Text("مدت: ${applyDigitMode(h.duration, d)}", fontSize = 8.sp, color = PaperInk)
                }
            }
        }

        "highschool" -> {
            Column(modifier = Modifier.fillMaxWidth().border(1.4.dp, PaperBorder)) {
                Box(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 4.dp, horizontal = 8.dp)) {
                    Text(
                        applyDigitMode("باسمه تعالی  |  $mainTitle", d),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = PaperInk,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                Column(modifier = Modifier.padding(6.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    HeaderMetaRow("نام و نام خانوادگی: ...................", "رشته: ${h.fieldOfStudy.ifBlank { h.examTrack.ifBlank { "........" } }}")
                    HeaderMetaRow(applyDigitMode(courseLine, d), "نوبت: ${h.examShift.ifBlank { h.examTerm.ifBlank { "...." } }}")
                    HeaderMetaRow(metaRight, metaLeft)
                }
            }
        }

        else -> { // classic official standard
            Column(modifier = Modifier.fillMaxWidth().border(1.2.dp, PaperBorder)) {
                Text("باسمه تعالی", fontSize = 8.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 3.dp))
                Text(applyDigitMode(mainTitle, d), fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(bottom = 3.dp))
                HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                Column(modifier = Modifier.padding(6.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    HeaderMetaRow("نام و نام خانوادگی: ....................", applyDigitMode("درس: ${h.courseName.ifBlank { "...." }}", d))
                    HeaderMetaRow("کلاس: ${h.className.ifBlank { "...." }}  پایه: ${h.gradeLevel.ifBlank { "...." }}", metaLeft)
                    HeaderMetaRow(metaRight, "نمره: ............")
                }
            }
        }
    }

    if (h.headerNoticeText.isNotBlank() || h.examInstruction.isNotBlank()) {
        val note = h.headerNoticeText.ifBlank { h.examInstruction }
        Text(
            text = "تذکر: ${applyDigitMode(note, d)}",
            fontSize = 7.8.sp,
            color = PaperMuted,
            modifier = Modifier.fillMaxWidth().background(PaperSoftBg, RoundedCornerShape(3.dp)).padding(horizontal = 6.dp, vertical = 3.dp)
        )
    }
}

@Composable
private fun HeaderMetaRow(rightText: String, leftText: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(rightText, fontSize = 8.sp, color = PaperInk, modifier = Modifier.weight(1f))
        Spacer(Modifier.width(6.dp))
        Text(leftText, fontSize = 8.sp, color = PaperInk, textAlign = TextAlign.End)
    }
}

@Composable
private fun ExamQuestionsSheet(exam: ExamDetail, baseUrl: String) {
    val d = exam.header.digitMode
    val isCompact = exam.header.examDensity == "compact"
    val vPad = if (isCompact) 4.dp else 7.dp
    val totalScore = remember(exam.questions) {
        exam.questions.sumOf { it.score.replace(",", ".").toDoubleOrNull() ?: 0.0 }
    }

    if (exam.questions.isEmpty()) {
        Text(
            "هنوز سوالی اضافه نشده است.",
            fontSize = 11.sp,
            color = PaperMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(vertical = 36.dp)
        )
        return
    }

    // Main Exam Table
    Column(modifier = Modifier.fillMaxWidth().border(1.dp, PaperBorder)) {
        // Table Header
        Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 4.dp, horizontal = 6.dp)) {
            Text("ردیف", fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(26.dp), textAlign = TextAlign.Center)
            Box(modifier = Modifier.width(0.8.dp).height(14.dp).background(PaperBorder))
            Text(exam.header.questionsColumnTitle.ifBlank { "سوالات" }, fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f).padding(horizontal = 6.dp))
            Box(modifier = Modifier.width(0.8.dp).height(14.dp).background(PaperBorder))
            Text("بارم", fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(34.dp), textAlign = TextAlign.Center)
        }
        HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)

        exam.questions.forEachIndexed { idx, q ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = vPad, horizontal = 6.dp),
                verticalAlignment = Alignment.Top
            ) {
                Text(
                    text = applyDigitMode("${idx + 1}", d),
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    color = PaperInk,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.width(26.dp)
                )
                Column(modifier = Modifier.weight(1f).padding(horizontal = 6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    RichFormattedText(
                        text = q.prompt,
                        color = PaperInk,
                        fontSize = if (isCompact) 9.5.sp else 10.5.sp,
                        lineHeight = if (isCompact) 14.sp else 16.sp,
                        digitMode = d
                    )
                    if (q.codeBlock.isNotBlank()) {
                        LtrCodeBlockView(q.codeBlock, compact = true)
                    }
                    // Images
                    if (q.images.isNotEmpty()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally)
                        ) {
                            q.images.take(3).forEach { img ->
                                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f, fill = false)) {
                                    NetworkImageBox(
                                        src = ApiConfig.resolveMediaUrl(baseUrl, img.dataUrl),
                                        contentScale = ContentScale.Fit,
                                        placeholderColor = PaperSoftBg,
                                        modifier = Modifier.height(74.dp).width(105.dp)
                                    )
                                    if (img.caption.isNotBlank()) {
                                        Text(img.caption, fontSize = 7.5.sp, color = PaperMuted)
                                    }
                                }
                            }
                        }
                    }
                    if (q.afterImagesText.isNotBlank()) {
                        RichFormattedText(q.afterImagesText, color = PaperInk, fontSize = 9.5.sp, digitMode = d)
                    }
                    // Tables
                    q.tables.forEach { tbl ->
                        PreviewQuestionTable(tbl, d)
                    }
                    // Matching block
                    val matchingData = remember(q.matching) { parseMatchingData(q) }
                    if (matchingData != null && matchingData.pairs.isNotEmpty()) {
                        PreviewMatchingBlock(matchingData, d)
                    }
                    // Options
                    if (q.optionStyle != "none") {
                        PreviewQuestionOptions(q, d)
                    }
                    // Blank answer lines
                    repeat(q.blankLines.coerceIn(0, 8)) {
                        HorizontalDivider(color = PaperLightBorder, thickness = 0.6.dp, modifier = Modifier.padding(top = 10.dp))
                    }
                }
                Text(
                    text = applyDigitMode(q.score.ifBlank { "1" }, d),
                    fontSize = 8.8.sp,
                    fontWeight = FontWeight.Bold,
                    color = PaperInk,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.width(34.dp)
                )
            }
            if (idx < exam.questions.lastIndex) {
                HorizontalDivider(color = PaperLightBorder, thickness = 0.6.dp)
            }
        }

        // Total Score Row
        HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
        Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(horizontal = 8.dp, vertical = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("جمع نمرات", fontSize = 8.8.sp, fontWeight = FontWeight.Bold, color = PaperInk)
            val fmtScore = if (totalScore % 1.0 == 0.0) totalScore.toInt().toString() else String.format("%.2f", totalScore)
            Text(applyDigitMode(fmtScore, d), fontSize = 8.8.sp, fontWeight = FontWeight.Bold, color = PaperInk)
        }
    }

    // Grader signature row
    if (exam.header.graderRowMode != "none") {
        Spacer(Modifier.height(6.dp))
        Row(modifier = Modifier.fillMaxWidth().border(0.8.dp, PaperBorder).padding(6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("نام مصحح و امضا: ..................", fontSize = 8.sp, color = PaperInk)
            if (exam.header.graderRowMode == "double") {
                Text("تجدید نظر و امضا: ..................", fontSize = 8.sp, color = PaperInk)
            }
        }
    }
}

@Composable
private fun PreviewQuestionTable(tbl: QuestionTable, digitMode: String) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (tbl.outerBorder) Modifier.border(0.8.dp, PaperBorder) else Modifier)
    ) {
        tbl.cells.forEachIndexed { rIdx, row ->
            val isHdr = tbl.headerRow && rIdx == 0
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(if (isHdr) PaperSoftBg else Color.White)
            ) {
                row.forEachIndexed { cIdx, cell ->
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .then(if (tbl.innerBorder) Modifier.border(0.4.dp, PaperLightBorder) else Modifier)
                            .padding(horizontal = 4.dp, vertical = 3.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = applyDigitMode(cell, digitMode),
                            fontSize = 8.2.sp,
                            fontWeight = if (isHdr) FontWeight.Bold else FontWeight.Normal,
                            color = PaperInk,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PreviewMatchingBlock(data: MatchingBlockData, digitMode: String) {
    Column(modifier = Modifier.fillMaxWidth().border(0.7.dp, PaperLightBorder)) {
        Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 3.dp, horizontal = 6.dp)) {
            Text(data.leftTitle, fontSize = 8.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f))
            Text(data.rightTitle, fontSize = 8.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f))
        }
        data.pairs.forEachIndexed { i, p ->
            Row(modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp, horizontal = 6.dp)) {
                Text(applyDigitMode("${i + 1}) ${p.left}", digitMode), fontSize = 8.2.sp, color = PaperInk, modifier = Modifier.weight(1f))
                Text("${('آ' + i).toString()}) ${p.right}", fontSize = 8.2.sp, color = PaperInk, modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun PreviewQuestionOptions(q: QuestionItem, digitMode: String) {
    val labels = when (q.optionStyle) {
        "abcd_fa" -> listOf("الف", "ب", "ج", "د")
        "abcd_en" -> listOf("A", "B", "C", "D")
        "tf_fa" -> listOf("صحیح", "غلط")
        "tf_en" -> listOf("True", "False")
        else -> emptyList()
    }
    val opts = if (q.optionStyle.startsWith("tf")) labels else q.options.take(4).mapIndexed { i, v -> "${labels.getOrElse(i) { "" }}) $v" }
    when (q.optionLayout) {
        "stack" -> Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            opts.forEach { Text(applyDigitMode(it, digitMode), fontSize = 9.sp, color = PaperInk) }
        }
        "row" -> Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            opts.forEach { Text(applyDigitMode(it, digitMode), fontSize = 8.6.sp, color = PaperInk, modifier = Modifier.weight(1f)) }
        }
        else -> { // 2x2 grid
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                opts.chunked(2).forEach { pair ->
                    Row(modifier = Modifier.fillMaxWidth()) {
                        pair.forEach { Text(applyDigitMode(it, digitMode), fontSize = 8.8.sp, color = PaperInk, modifier = Modifier.weight(1f)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun AnswerKeySheet(exam: ExamDetail, style: String) {
    val d = exam.header.digitMode
    Text("پاسخ‌نامه کلید و راهنمای تصحیح", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = EduColors.DeepIndigo, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
    when (style) {
        "bubble" -> {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                exam.questions.forEachIndexed { idx, q ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(applyDigitMode("${idx + 1}.", d), fontSize = 9.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(24.dp))
                        listOf("الف", "ب", "ج", "د").forEachIndexed { oi, lbl ->
                            val isCorrect = q.answer?.correctOption == oi
                            Surface(
                                shape = CircleShape,
                                color = if (isCorrect) Color(0xFF111827) else Color.White,
                                border = BorderStroke(1.dp, Color(0xFF111827)),
                                modifier = Modifier.size(20.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(lbl.take(1), fontSize = 7.5.sp, color = if (isCorrect) Color.White else PaperInk)
                                }
                            }
                        }
                        if (!q.answer?.answerText.isNullOrBlank()) {
                            Text(q.answer?.answerText.orEmpty(), fontSize = 8.sp, color = PaperMuted)
                        }
                    }
                }
            }
        }
        "list" -> {
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                exam.questions.forEachIndexed { idx, q ->
                    Surface(color = PaperSoftBg, shape = RoundedCornerShape(4.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(6.dp)) {
                            Text(applyDigitMode("سوال ${idx + 1} (${q.score} نمره)", d), fontSize = 8.8.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                            val ansStr = when {
                                q.answer?.correctOption != null -> "گزینه ${listOf("الف", "ب", "ج", "د").getOrElse(q.answer.correctOption) { (q.answer.correctOption + 1).toString() }}"
                                !q.answer?.answerText.isNullOrBlank() -> q.answer!!.answerText
                                else -> "ثبت نشده"
                            }
                            RichFormattedText(ansStr, color = PaperInk, fontSize = 8.8.sp, digitMode = d)
                        }
                    }
                }
            }
        }
        else -> { // grid
            Column(modifier = Modifier.fillMaxWidth().border(0.8.dp, PaperBorder)) {
                exam.questions.chunked(4).forEach { chunk ->
                    Row(modifier = Modifier.fillMaxWidth()) {
                        chunk.forEachIndexed { localIdx, q ->
                            val qNum = exam.questions.indexOf(q) + 1
                            val opt = q.answer?.correctOption?.let { listOf("الف", "ب", "ج", "د").getOrElse(it) { (it + 1).toString() } }
                                ?: q.answer?.answerText?.take(10).orEmpty().ifBlank { "—" }
                            Row(modifier = Modifier.weight(1f).border(0.4.dp, PaperLightBorder).padding(4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(applyDigitMode("$qNum", d), fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                                Text(opt, fontSize = 8.5.sp, color = EduColors.DeepIndigo)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentAnswerSheet(exam: ExamDetail, style: String) {
    val d = exam.header.digitMode
    Text("برگ پاسخ دانش‌آموز", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
    if (style == "optical_mcq") {
        Column(modifier = Modifier.fillMaxWidth().border(1.dp, PaperBorder).padding(8.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            exam.questions.forEachIndexed { idx, _ ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(applyDigitMode("${idx + 1}", d), fontSize = 8.8.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(22.dp))
                    listOf("1", "2", "3", "4").forEach { num ->
                        Box(
                            modifier = Modifier.size(18.dp).border(1.dp, PaperBorder, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(num, fontSize = 7.sp, color = PaperMuted)
                        }
                    }
                }
            }
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            exam.questions.forEachIndexed { idx, q ->
                Column(modifier = Modifier.fillMaxWidth().border(0.7.dp, PaperLightBorder).padding(6.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(applyDigitMode("پاسخ سوال ${idx + 1}", d), fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        Text(applyDigitMode("بارم: ${q.score}", d), fontSize = 8.sp, color = PaperMuted)
                    }
                    repeat(q.blankLines.coerceIn(2, 5)) {
                        HorizontalDivider(color = PaperLightBorder, thickness = 0.6.dp, modifier = Modifier.padding(top = 12.dp))
                    }
                }
            }
        }
    }
}

fun parseMatchingData(q: QuestionItem): MatchingBlockData? {
    val el = q.matching ?: return null
    return runCatching { Gson().fromJson(el, MatchingBlockData::class.java) }.getOrNull()
}
