package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.TransformOrigin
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
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.google.gson.Gson

private val PaperInk = Color(0xFF111827)
private val PaperMuted = Color(0xFF4B5563)
private val PaperBorder = Color(0xFF111827)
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
    var userScale by remember { mutableFloatStateOf(1f) }
    var panX by remember { mutableFloatStateOf(0f) }
    var panY by remember { mutableFloatStateOf(0f) }

    val effectiveDigitMode = remember(exam.header.digitMode) {
        if (exam.header.digitMode == "auto") "persian" else exam.header.digitMode
    }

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
            IconButton(onClick = { userScale = (userScale - 0.2f).coerceAtLeast(0.7f) }, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.ZoomOut, null, modifier = Modifier.size(18.dp))
            }
            Text(toPersianDigits("${(userScale * 100).toInt()}%"), style = MaterialTheme.typography.labelSmall)
            IconButton(onClick = { userScale = (userScale + 0.25f).coerceAtMost(3.5f) }, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.ZoomIn, null, modifier = Modifier.size(18.dp))
            }
            IconButton(
                onClick = { userScale = 1f; panX = 0f; panY = 0f },
                modifier = Modifier.size(32.dp)
            ) {
                Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(18.dp))
            }
        }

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

        // True Scaled A4 Paper Canvas with Pinch-to-Zoom & Free Pan!
        // Virtual A4 width is 640.dp; initially scaled down smoothly so the full A4 sheet fits on phone screen!
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xFF94A3B8))
                .pointerInput(Unit) {
                    detectTransformGestures { _, pan, gestureZoom, _ ->
                        val nextScale = (userScale * gestureZoom).coerceIn(0.65f, 3.8f)
                        userScale = nextScale
                        if (nextScale > 1.02f) {
                            panX = (panX + pan.x).coerceIn(-1200f, 1200f)
                        } else {
                            panX = 0f
                        }
                        panY = (panY + pan.y).coerceIn(-2800f, 2800f)
                    }
                }
        ) {
            val baseA4Width = 640.dp
            val fitScale = ((maxWidth - 16.dp).value / baseA4Width.value).coerceIn(0.45f, 1.0f)
            val finalScale = fitScale * userScale

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState()),
                contentAlignment = Alignment.TopCenter
            ) {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    Surface(
                        color = Color.White,
                        shadowElevation = 10.dp,
                        shape = RoundedCornerShape(2.dp),
                        modifier = Modifier
                            .padding(vertical = 10.dp)
                            .requiredWidth(baseA4Width)
                            .graphicsLayer {
                                transformOrigin = TransformOrigin(0.5f, 0f)
                                scaleX = finalScale
                                scaleY = finalScale
                                translationX = panX
                                translationY = panY
                            }
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp, vertical = 24.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (exam.header.showHeader && exam.header.headerTemplate != "none") {
                                OfficialHeaderPreview(exam.title, exam.header, baseUrl, effectiveDigitMode)
                            }

                            when (previewMode) {
                                0 -> ExamQuestionsSheet(exam, baseUrl, effectiveDigitMode)
                                1 -> AnswerKeySheet(exam, keyStyle, effectiveDigitMode, baseUrl)
                                2 -> StudentAnswerSheet(exam, sheetStyle, effectiveDigitMode)
                            }

                            Spacer(Modifier.height(10.dp))
                            HorizontalDivider(color = PaperBorder, thickness = 0.8.dp)
                            Text(
                                text = applyDigitMode(exam.header.footerMessage.ifBlank { "موفق و پیروز باشید" }, effectiveDigitMode),
                                color = PaperMuted,
                                fontSize = 11.sp,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun OfficialHeaderPreview(title: String, h: ExamHeader, baseUrl: String, d: String) {
    val mainTitle = h.examTitleAndYear.ifBlank { title.ifBlank { "آزمون پایانی" } }
    val officeLine = listOf(h.provinceOffice, h.districtOffice, h.schoolAndShift).filter { it.isNotBlank() }.joinToString(" — ")
    val gradeText = h.gradeLevel.ifBlank { h.examGrade.ifBlank { "........" } }

    when (h.headerTemplate) {
        "none" -> Unit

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
                color = Color(0xFFF8FAFC),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.2.dp, Color(0xFF1E293B)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(applyDigitMode(mainTitle, d), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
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
                    HeaderMetaRow("دبیر: ${h.teacherName.ifBlank { "........" }} | کلاس: ${h.className.ifBlank { "...." }}", "رشته: ${h.fieldOfStudy.ifBlank { h.examTrack.ifBlank { "...." } }}")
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
            Row(modifier = Modifier.fillMaxWidth().border(1.4.dp, PaperBorder)) {
                Column(modifier = Modifier.weight(1.5f).padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("باسمه تعالی", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Text(applyDigitMode(mainTitle, d), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                    Text(applyDigitMode("درس: ${h.courseName.ifBlank { "........" }} | پایه: $gradeText", d), fontSize = 10.5.sp, color = PaperMuted)
                    Text(applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration}", d), fontSize = 10.sp, color = PaperInk)
                }
                Box(modifier = Modifier.width(1.dp).height(88.dp).background(PaperBorder))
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

        "timeline_modern" -> {
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Box(modifier = Modifier.width(5.dp).height(42.dp).background(Color(0xFF1E293B), RoundedCornerShape(2.dp)))
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(applyDigitMode(mainTitle, d), fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        Text(applyDigitMode("${h.courseName.ifBlank { "نام درس" }} — پایه $gradeText", d), fontSize = 10.5.sp, color = PaperMuted)
                    }
                    Text(applyDigitMode(h.examDate.ifBlank { "..../../.." }, d), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF1E293B))
                }
                Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg, RoundedCornerShape(4.dp)).padding(horizontal = 10.dp, vertical = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("نام و نام خانوادگی: ................", fontSize = 10.sp, color = PaperInk)
                    Text("کلاس: ${h.className.ifBlank { "...." }}", fontSize = 10.sp, color = PaperInk)
                    Text("مدت: ${applyDigitMode(h.duration, d)}", fontSize = 10.sp, color = PaperInk)
                }
            }
        }

        "highschool" -> {
            Column(modifier = Modifier.fillMaxWidth().border(1.5.dp, PaperBorder)) {
                Box(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 5.dp, horizontal = 10.dp)) {
                    Text(applyDigitMode("باسمه تعالی  |  $mainTitle", d), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                }
                HorizontalDivider(color = PaperBorder, thickness = 0.9.dp)
                Column(modifier = Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    HeaderMetaRow("نام و نام خانوادگی: ..........................", "رشته: ${h.fieldOfStudy.ifBlank { h.examTrack.ifBlank { "........" } }}")
                    HeaderMetaRow(applyDigitMode("نام درس: ${h.courseName.ifBlank { "........" }} | پایه: $gradeText", d), "نوبت: ${h.examShift.ifBlank { h.examTerm.ifBlank { "...." } }}")
                    HeaderMetaRow("نام دبیر: ${h.teacherName.ifBlank { "........" }}", applyDigitMode("تاریخ: ${h.examDate.ifBlank { "..../../.." }} | مدت: ${h.duration}", d))
                }
            }
        }

        else -> { // classic — Authentic Iranian Ministry of Education Official School Grid!
            Column(modifier = Modifier.fillMaxWidth().border(1.5.dp, PaperBorder)) {
                // Top Row: Bismillah + Office / School + Date/Time/Duration
                Row(
                    modifier = Modifier.fillMaxWidth().background(Color(0xFFFAFAFA)).padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.Start) {
                        Text(applyDigitMode(h.provinceOffice.ifBlank { "اداره کل آموزش و پرورش" }, d), fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        if (h.districtOffice.isNotBlank()) Text(applyDigitMode(h.districtOffice, d), fontSize = 9.sp, color = PaperMuted)
                        if (h.schoolAndShift.isNotBlank()) Text(applyDigitMode(h.schoolAndShift, d), fontSize = 9.5.sp, fontWeight = FontWeight.Medium, color = PaperInk)
                    }
                    Column(modifier = Modifier.weight(1.2f), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("« باسمه تعالی »", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                        Text(applyDigitMode(mainTitle, d), fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, textAlign = TextAlign.Center)
                    }
                    Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                        Text(applyDigitMode("تاریخ آزمون: ${h.examDate.ifBlank { "..../../.." }}", d), fontSize = 9.5.sp, color = PaperInk)
                        if (h.startTime.isNotBlank()) Text(applyDigitMode("ساعت شروع: ${h.startTime}", d), fontSize = 9.5.sp, color = PaperInk)
                        Text(applyDigitMode("مدت آزمون: ${h.duration.ifBlank { "90 دقیقه" }}", d), fontSize = 9.5.sp, color = PaperInk)
                    }
                }
                HorizontalDivider(color = PaperBorder, thickness = 1.dp)
                // Row 2: Student Info + Course + Grade + Teacher
                Row(modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 5.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("نام و نام خانوادگی: ..............................", fontSize = 10.sp, color = PaperInk, modifier = Modifier.weight(1.3f))
                    Text(applyDigitMode("نام درس: ${h.courseName.ifBlank { "............" }}", d), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f))
                    Text(applyDigitMode("پایه: $gradeText", d), fontSize = 10.sp, color = PaperInk)
                }
                HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp)
                Row(modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 5.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("کلاس: ${h.className.ifBlank { "......" }}  |  رشته: ${h.fieldOfStudy.ifBlank { h.examTrack.ifBlank { "........" } }}", fontSize = 9.5.sp, color = PaperInk, modifier = Modifier.weight(1.2f))
                    Text("نام دبیر: ${h.teacherName.ifBlank { "............" }}", fontSize = 9.5.sp, color = PaperInk, modifier = Modifier.weight(1f))
                    Text("نمره: ..............", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
                }
            }
        }
    }

    if (h.headerNoticeText.isNotBlank() || h.examInstruction.isNotBlank()) {
        val note = h.headerNoticeText.ifBlank { h.examInstruction }
        Text(
            text = "تذکر: ${applyDigitMode(note, d)}",
            fontSize = 9.5.sp,
            color = PaperMuted,
            modifier = Modifier.fillMaxWidth().background(PaperSoftBg, RoundedCornerShape(3.dp)).padding(horizontal = 8.dp, vertical = 4.dp)
        )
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
private fun ExamQuestionsSheet(exam: ExamDetail, baseUrl: String, d: String) {
    val isCompact = exam.header.examDensity == "compact"
    val vPad = if (isCompact) 6.dp else 10.dp
    val totalScore = remember(exam.questions) {
        exam.questions.sumOf { it.score.replace(",", ".").toDoubleOrNull() ?: 0.0 }
    }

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

    // Authentic Official Exam Table
    Column(modifier = Modifier.fillMaxWidth().border(1.3.dp, PaperBorder)) {
        // Table Header
        Row(
            modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(vertical = 6.dp, horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("ردیف", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(34.dp), textAlign = TextAlign.Center)
            Box(modifier = Modifier.width(1.dp).height(18.dp).background(PaperBorder))
            Text(exam.header.questionsColumnTitle.ifBlank { "سوالات" }, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.weight(1f).padding(horizontal = 8.dp))
            Box(modifier = Modifier.width(1.dp).height(18.dp).background(PaperBorder))
            Text("بارم", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk, modifier = Modifier.width(44.dp), textAlign = TextAlign.Center)
        }
        HorizontalDivider(color = PaperBorder, thickness = 1.dp)

        exam.questions.forEachIndexed { idx, q ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = vPad, horizontal = 6.dp),
                verticalAlignment = Alignment.Top
            ) {
                Text(
                    text = applyDigitMode("${idx + 1}", d),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = PaperInk,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.width(34.dp)
                )
                Column(
                    modifier = Modifier.weight(1f).padding(horizontal = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    RichFormattedText(
                        text = q.prompt,
                        color = PaperInk,
                        fontSize = if (isCompact) 11.sp else 12.sp,
                        lineHeight = if (isCompact) 17.sp else 19.sp,
                        digitMode = d,
                        baseUrl = baseUrl
                    )
                    if (q.codeBlock.isNotBlank()) {
                        LtrCodeBlockView(q.codeBlock, compact = false, baseUrl = baseUrl)
                    }
                    // Structured Images (supports BOTH dataUrl & url!)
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
                                        modifier = Modifier.width(wDp.coerceIn(72.dp, 260.dp)).height((wDp.value * 0.65f).dp.coerceIn(58.dp, 180.dp))
                                    )
                                    if (img.caption.isNotBlank()) {
                                        Text(applyDigitMode(img.caption, d), fontSize = 9.sp, color = PaperMuted)
                                    }
                                }
                            }
                        }
                    }
                    if (q.afterImagesText.isNotBlank()) {
                        RichFormattedText(q.afterImagesText, color = PaperInk, fontSize = 11.sp, digitMode = d, baseUrl = baseUrl)
                    }
                    // Structured Tables (uses matrix() so BOTH PHP rows[][] & cells[][] render!)
                    q.tables.forEach { tbl ->
                        PreviewQuestionTable(tbl, d, baseUrl)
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
                    // Blank lines
                    repeat(q.blankLines.coerceIn(0, 8)) {
                        HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp, modifier = Modifier.padding(top = 14.dp))
                    }
                }
                Text(
                    text = applyDigitMode(q.score.ifBlank { "1" }, d),
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = PaperInk,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.width(44.dp)
                )
            }
            if (idx < exam.questions.lastIndex) {
                HorizontalDivider(color = PaperLightBorder, thickness = 0.7.dp)
            }
        }

        // Total Score Row
        HorizontalDivider(color = PaperBorder, thickness = 1.dp)
        Row(modifier = Modifier.fillMaxWidth().background(PaperSoftBg).padding(horizontal = 10.dp, vertical = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("جمع کل نمرات", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
            val fmtScore = if (totalScore % 1.0 == 0.0) totalScore.toInt().toString() else String.format("%.2f", totalScore)
            Text(applyDigitMode(fmtScore, d), fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = PaperInk)
        }
    }

    if (exam.header.graderRowMode != "none") {
        Spacer(Modifier.height(8.dp))
        Row(modifier = Modifier.fillMaxWidth().border(0.9.dp, PaperBorder).padding(8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("نام مصحح و امضا: ........................", fontSize = 10.sp, color = PaperInk)
            if (exam.header.graderRowMode == "double") {
                Text("تجدید نظر و امضا: ........................", fontSize = 10.sp, color = PaperInk)
            }
        }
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
        "abcd_en" -> listOf("A", "B", "C", "D")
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
                            color = if (isCorrect) Color(0xFF111827) else Color.White,
                            border = BorderStroke(1.dp, Color(0xFF111827)),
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
                    listOf("1", "2", "3", "4").forEach { num ->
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
    return runCatching { Gson().fromJson(el, MatchingBlockData::class.java) }.getOrNull()
}
