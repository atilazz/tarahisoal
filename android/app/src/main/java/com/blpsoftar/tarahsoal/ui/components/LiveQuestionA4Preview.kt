package com.blpsoftar.tarahsoal.ui.components

import android.annotation.SuppressLint
import android.view.MotionEvent
import android.view.ViewGroup
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.OpenInFull
import androidx.compose.material.icons.rounded.CloseFullscreen
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.MatchingBlockData
import com.blpsoftar.tarahsoal.data.QuestionItem
import com.blpsoftar.tarahsoal.data.toPersianDigits
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.delay

/**
 * Live real-time A4 preview of ONLY the single question currently being edited.
 * Updates instantaneously without saving, honors the exam's selected Persian & English fonts,
 * renders KaTeX math, tables with cell images, inline/attached images, matching blocks,
 * MCQ layouts, and dotted answer lines, and supports smooth two-finger pinch-to-zoom.
 */
@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
@Composable
fun LiveQuestionA4Preview(
    question: QuestionItem,
    matchingData: MatchingBlockData?,
    questionNumber: Int,
    persianFont: String,
    englishFont: String,
    digitMode: String,
    baseUrl: String,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }
    var resetZoomTick by remember { mutableIntStateOf(0) }
    var debouncedHtml by remember { mutableStateOf("") }

    val effectiveDigitMode = if (digitMode == "auto" || digitMode.isBlank()) "persian" else digitMode
    val webBaseUrl = remember(baseUrl) { ApiConfig.webRootUrl(baseUrl) }

    val rawHtml = remember(question, matchingData, questionNumber, persianFont, englishFont, effectiveDigitMode, webBaseUrl) {
        buildSingleQuestionA4Html(
            q = question,
            matching = matchingData,
            qNum = questionNumber,
            persianFont = persianFont,
            englishFont = englishFont,
            digitMode = effectiveDigitMode,
            baseUrl = webBaseUrl
        )
    }

    LaunchedEffect(rawHtml) {
        if (debouncedHtml.isEmpty()) {
            debouncedHtml = rawHtml
        } else {
            delay(120)
            debouncedHtml = rawHtml
        }
    }

    Surface(
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.2.dp, EduColors.PrimaryBlue.copy(alpha = 0.4f)),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(Icons.Rounded.Visibility, null, tint = EduColors.PrimaryBlue, modifier = Modifier.size(18.dp))
                    Column {
                        Text(
                            "پیش‌نمایش زنده برگه A4 (فقط این سوال)",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "فونت: ${persianFont.ifBlank { "B Mitra" }} • زوم با دو انگشت • بدون نیاز به ذخیره",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { resetZoomTick++ }, modifier = Modifier.size(32.dp)) {
                        Icon(Icons.Rounded.Refresh, "بازنشانی زوم", modifier = Modifier.size(18.dp))
                    }
                    Spacer(Modifier.width(2.dp))
                    IconButton(onClick = { expanded = !expanded }, modifier = Modifier.size(32.dp)) {
                        Icon(
                            if (expanded) Icons.Rounded.CloseFullscreen else Icons.Rounded.OpenInFull,
                            if (expanded) "کوچک‌نمایی کادر" else "بزرگ‌نمایی کادر",
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            val htmlToLoad = if (debouncedHtml.isNotEmpty()) debouncedHtml else rawHtml
            AndroidView(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(if (expanded) 470.dp else 280.dp)
                    .clip(RoundedCornerShape(12.dp)),
                factory = { ctx ->
                    WebView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                        setBackgroundColor(android.graphics.Color.parseColor("#CBD5E1"))
                        webViewClient = WebViewClient()
                        // Allow two-finger pinch-to-zoom & pan inside the nested WebView without parent ScrollView hijacking
                        setOnTouchListener { v, event ->
                            when (event.actionMasked) {
                                MotionEvent.ACTION_DOWN,
                                MotionEvent.ACTION_POINTER_DOWN,
                                MotionEvent.ACTION_MOVE -> {
                                    if (event.pointerCount >= 2 || v.canScrollVertically(-1) || v.canScrollVertically(1)) {
                                        v.parent?.requestDisallowInterceptTouchEvent(true)
                                    }
                                }
                                MotionEvent.ACTION_UP,
                                MotionEvent.ACTION_CANCEL -> {
                                    v.parent?.requestDisallowInterceptTouchEvent(false)
                                }
                            }
                            false
                        }
                        settings.apply {
                            javaScriptEnabled = true // Solely for KaTeX math rendering
                            domStorageEnabled = false
                            allowFileAccess = false
                            allowContentAccess = false
                            builtInZoomControls = true
                            displayZoomControls = false
                            useWideViewPort = true
                            loadWithOverviewMode = true
                            setSupportZoom(true)
                            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                            cacheMode = WebSettings.LOAD_DEFAULT
                        }
                    }
                },
                update = { wv ->
                    val stateKey = "${htmlToLoad.hashCode()}_$resetZoomTick"
                    if (wv.tag != stateKey) {
                        wv.tag = stateKey
                        wv.loadDataWithBaseURL(webBaseUrl, htmlToLoad, "text/html", "UTF-8", null)
                    }
                }
            )
        }
    }
}

private fun escapeHtmlAttr(raw: String): String {
    return raw
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
        .replace("'", "&#39;")
}

private fun resolvePersianFontCss(name: String): String = when (name) {
    "B Nazanin" -> "'B Nazanin', 'B Mitra', 'Vazirmatn', Tahoma, sans-serif"
    "B Zar" -> "'B Zar', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif"
    "B Lotus" -> "'B Lotus', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif"
    "B Yekan" -> "'B Yekan', 'Vazirmatn', Tahoma, sans-serif"
    "B Roya" -> "'B Roya', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif"
    "Vazirmatn" -> "'Vazirmatn', 'Vazir', Tahoma, sans-serif"
    "Tahoma" -> "Tahoma, 'Vazirmatn', sans-serif"
    else -> "'B Mitra', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif"
}

private fun resolveEnglishFontCss(name: String): String = when (name) {
    "Times New Roman" -> "'Times New Roman', Times, serif"
    "Arial" -> "Arial, Helvetica, sans-serif"
    "Calibri" -> "Calibri, 'Segoe UI', Arial, sans-serif"
    "Cambria" -> "Cambria, Georgia, serif"
    "Consolas" -> "Consolas, 'Courier New', monospace"
    "Georgia" -> "Georgia, 'Times New Roman', serif"
    "Segoe UI" -> "'Segoe UI', Arial, sans-serif"
    else -> "'Courier New', Courier, monospace"
}

private fun resolveSrcForWebView(baseUrl: String, src: String): String {
    val t = src.trim()
    if (t.isEmpty()) return ""
    if (t.startsWith("http://") || t.startsWith("https://") || t.startsWith("data:")) return t
    return baseUrl.trimEnd('/') + "/" + t.trimStart('/')
}

private fun renderRichInlineHtml(
    raw: String,
    baseUrl: String,
    digitMode: String,
    matching: MatchingBlockData? = null
): String {
    if (raw.isEmpty()) return ""
    val tokenRx = Regex("(\\[\\[MATCHING\\]\\]|\\[\\[TABLE[\\s\\S]*?\\]\\]|\\{\\{IMG:(\\d+):([^}]+)\\}\\}|\\\$\\$[\\s\\S]+?\\\$\\$|\\\$[^\\$\\n]+?\\\$)")
    val sb = StringBuilder()
    var last = 0
    for (m in tokenRx.findAll(raw)) {
        if (m.range.first > last) {
            var pre = raw.substring(last, m.range.first)
            if (m.value.startsWith("[[TABLE") || m.value == "[[MATCHING]]" || m.value.startsWith("\$\$")) {
                pre = pre.trimEnd('\n')
            }
            if (pre.isNotEmpty()) sb.append(renderPlainRichSegment(pre, digitMode))
        }
        val tok = m.value
        val isBlockTok = tok.startsWith("[[TABLE") || tok == "[[MATCHING]]" || (tok.startsWith("\$\$") && tok.endsWith("\$\$"))
        when {
            tok == "[[MATCHING]]" -> {
                if (matching != null && matching.pairs.isNotEmpty()) {
                    sb.append(renderMatchingHtml(matching, baseUrl, digitMode))
                }
            }
            tok.startsWith("[[TABLE") -> {
                val parsed = findInlineTableTokens(tok).firstOrNull()?.parsed
                if (parsed != null) {
                    sb.append(renderTableHtml(parsed, baseUrl, digitMode))
                } else {
                    sb.append(escapeHtmlAttr(tok))
                }
            }
            tok.startsWith("{{IMG:") -> {
                val w = m.groupValues.getOrNull(2)?.toIntOrNull()?.coerceIn(40, 520) ?: 140
                val src = resolveSrcForWebView(baseUrl, m.groupValues.getOrNull(3).orEmpty())
                sb.append("<img src=\"${escapeHtmlAttr(src)}\" style=\"max-width:${w}px;width:auto;height:auto;vertical-align:middle;margin:2px 4px;border:none;\" />")
            }
            tok.startsWith("\$\$") && tok.endsWith("\$\$") && tok.length > 4 -> {
                val tex = tok.substring(2, tok.length - 2).trim()
                sb.append("<span class=\"math-tex math-block\" dir=\"ltr\" data-display=\"1\" data-latex=\"${escapeHtmlAttr(tex)}\">${escapeHtmlAttr(tok)}</span>")
            }
            tok.startsWith("\$") && tok.endsWith("\$") && tok.length > 2 -> {
                val tex = tok.substring(1, tok.length - 1).trim()
                sb.append("<span class=\"math-tex math-inline\" dir=\"ltr\" data-display=\"0\" data-latex=\"${escapeHtmlAttr(tex)}\">${escapeHtmlAttr(tok)}</span>")
            }
        }
        last = m.range.last + 1
        if (isBlockTok) {
            while (last < raw.length && raw[last] == '\n') last++
        }
    }
    if (last < raw.length) {
        val tail = raw.substring(last)
        if (tail.isNotEmpty()) sb.append(renderPlainRichSegment(tail, digitMode))
    }
    return sb.toString()
}

private fun renderPlainRichSegment(seg: String, digitMode: String): String {
    var html = escapeHtmlAttr(applyDigitMode(seg, digitMode))
    html = Regex("\\*\\*(.+?)\\*\\*").replace(html) { m -> "<strong>${m.groupValues[1]}</strong>" }
    html = Regex("__(.+?)__").replace(html) { m -> "<u>${m.groupValues[1]}</u>" }
    html = html.replace("\n", "<br/>")
    return html
}

private fun renderTableHtml(tbl: ParsedInlineTable, baseUrl: String, digitMode: String): String {
    if (tbl.rows.isEmpty()) return ""
    val dir = if (tbl.isLtr) "ltr" else "rtl"
    val wCss = if (tbl.widthPercent in 35..100) "${tbl.widthPercent}%" else "100%"
    val marginCss = when (tbl.align) {
        "left" -> "6px auto 6px 0"
        "right" -> "6px 0 6px auto"
        else -> "6px auto"
    }
    val outerCss = if (tbl.outerBorder) "border:1.5px solid #000;" else "border:none;"
    val cellBdr = if (tbl.innerBorder) "border:1px solid #000;" else "border:none;"
    val sb = StringBuilder()
    sb.append("<table dir=\"$dir\" class=\"q-embedded-tbl\" style=\"width:$wCss;margin:$marginCss;border-collapse:collapse;$outerCss\"><tbody>")
    tbl.rows.forEachIndexed { rIdx, row ->
        val isHdr = tbl.headerRow && rIdx == 0
        sb.append("<tr>")
        row.forEach { cell ->
            val bg = if (isHdr) "background:#f1f5f9;font-weight:bold;" else ""
            val trimmed = cell.trim()
            val innerHtml = if (trimmed.startsWith("data:image/")) {
                "<img src=\"${escapeHtmlAttr(trimmed)}\" style=\"max-width:120px;max-height:90px;display:inline-block;vertical-align:middle;\" />"
            } else {
                renderRichInlineHtml(cell, baseUrl, digitMode)
            }
            sb.append("<td style=\"$cellBdr${bg}padding:4px 6px;text-align:center;vertical-align:middle;\">$innerHtml</td>")
        }
        sb.append("</tr>")
    }
    sb.append("</tbody></table>")
    return sb.toString()
}

private fun renderMatchingHtml(md: MatchingBlockData, baseUrl: String, digitMode: String): String {
    if (md.pairs.isEmpty()) return ""
    val sb = StringBuilder()
    sb.append("<table dir=\"rtl\" class=\"q-matching-tbl\" style=\"width:100%;margin:6px 0;border-collapse:collapse;border:1.2px solid #000;\">")
    sb.append("<thead><tr>")
    sb.append("<th colspan=\"2\" style=\"border:1px solid #000;background:#f8fafc;padding:4px 6px;text-align:center;\">${escapeHtmlAttr(md.leftTitle.ifBlank { "ستون الف" })}</th>")
    sb.append("<th style=\"width:14%;border:none;\"></th>")
    sb.append("<th colspan=\"2\" style=\"border:1px solid #000;background:#f8fafc;padding:4px 6px;text-align:center;\">${escapeHtmlAttr(md.rightTitle.ifBlank { "ستون ب" })}</th>")
    sb.append("</tr></thead><tbody>")
    md.pairs.forEachIndexed { idx, p ->
        sb.append("<tr>")
        sb.append("<td style=\"border:1px solid #000;padding:4px 6px;text-align:right;\">${renderRichInlineHtml(p.left, baseUrl, digitMode)}</td>")
        sb.append("<td style=\"width:18px;border:1px solid #000;text-align:center;\">●</td>")
        sb.append("<td style=\"width:14%;border:none;\"></td>")
        sb.append("<td style=\"width:18px;border:1px solid #000;text-align:center;\">●</td>")
        sb.append("<td style=\"border:1px solid #000;padding:4px 6px;text-align:right;\">${renderRichInlineHtml(p.right, baseUrl, digitMode)}</td>")
        sb.append("</tr>")
    }
    sb.append("</tbody></table>")
    return sb.toString()
}

private fun buildSingleQuestionA4Html(
    q: QuestionItem,
    matching: MatchingBlockData?,
    qNum: Int,
    persianFont: String,
    englishFont: String,
    digitMode: String,
    baseUrl: String
): String {
    val faCss = resolvePersianFontCss(persianFont)
    val enCss = resolveEnglishFontCss(englishFont)
    val bodySb = StringBuilder()

    val hasInlineMatching = q.prompt.contains("[[MATCHING]]") ||
        q.codeBlock.contains("[[MATCHING]]") ||
        q.afterImagesText.contains("[[MATCHING]]")

    // Prompt
    if (q.prompt.isNotBlank()) {
        bodySb.append("<div class=\"q-prompt-fa\">${renderRichInlineHtml(q.prompt, baseUrl, digitMode, matching)}</div>")
    } else {
        bodySb.append("<div style=\"color:#94a3b8;font-size:11pt;\">متن سوال را وارد کنید تا پیش‌نمایش زنده نمایش داده شود...</div>")
    }

    // Code / English block
    if (q.codeBlock.isNotBlank()) {
        val codeHasBlocks = q.codeBlock.contains("[[TABLE") || q.codeBlock.contains("[[MATCHING]]")
        val codeStyle = if (codeHasBlocks) "white-space:normal;" else "white-space:pre-wrap;"
        bodySb.append("<div class=\"q-code\" dir=\"ltr\" style=\"$codeStyle\">${renderRichInlineHtml(q.codeBlock, baseUrl, "en", matching)}</div>")
    }

    // Structured images
    if (q.images.isNotEmpty()) {
        bodySb.append("<div class=\"q-images\">")
        q.images.forEach { img ->
            val src = resolveSrcForWebView(baseUrl, img.effectiveSrc)
            val w = img.width.coerceIn(40, 520)
            bodySb.append("<div style=\"text-align:center;margin:4px 0;\"><img src=\"${escapeHtmlAttr(src)}\" style=\"max-width:${w}px;max-height:260px;height:auto;border:none;\" />")
            if (img.caption.isNotBlank()) {
                bodySb.append("<div style=\"font-size:9.5pt;color:#475569;margin-top:2px;\">${escapeHtmlAttr(applyDigitMode(img.caption, digitMode))}</div>")
            }
            bodySb.append("</div>")
        }
        bodySb.append("</div>")
    }

    if (q.afterImagesText.isNotBlank()) {
        bodySb.append("<div class=\"q-prompt-fa\" style=\"margin-top:4px;\">${renderRichInlineHtml(q.afterImagesText, baseUrl, digitMode, matching)}</div>")
    }

    // Structured tables
    q.tables.forEach { t ->
        val mat = t.matrix()
        if (mat.isNotEmpty()) {
            val parsed = ParsedInlineTable(
                widthPercent = t.widthPercent.coerceIn(35, 100),
                align = t.align,
                headerRow = t.headerRow,
                isLtr = t.direction.equals("ltr", ignoreCase = true),
                outerBorder = t.outerBorder,
                innerBorder = t.innerBorder,
                rows = mat
            )
            bodySb.append(renderTableHtml(parsed, baseUrl, digitMode))
        }
    }

    // Matching block (only at bottom if no inline [[MATCHING]] token exists in text)
    if (!hasInlineMatching && matching != null && matching.pairs.isNotEmpty()) {
        bodySb.append(renderMatchingHtml(matching, baseUrl, digitMode))
    }

    // Options
    when (q.optionStyle) {
        "abcd_fa", "abcd_en" -> {
            val isEn = q.optionStyle == "abcd_en"
            val labels = if (isEn) listOf("a)", "b)", "c)", "d)") else listOf("الف)", "ب)", "ج)", "د)")
            val vis = q.options.mapIndexedNotNull { idx, txt -> if (txt.isNotBlank()) idx to txt else null }
            if (vis.isNotEmpty()) {
                val layout = if (q.optionLayout == "auto") {
                    val maxLen = vis.maxOf { it.second.length }
                    when {
                        maxLen <= 20 -> "row"
                        maxLen <= 55 -> "grid"
                        else -> "stack"
                    }
                } else q.optionLayout
                val cols = when (layout) {
                    "row" -> 4
                    "grid" -> 2
                    else -> 1
                }
                val dir = if (isEn) "ltr" else "rtl"
                val optCls = if (isEn) "opts-en" else "opts-fa"
                bodySb.append("<table dir=\"$dir\" class=\"opts-tbl $optCls\" style=\"width:100%;margin-top:6px;border-collapse:collapse;\"><tbody>")
                vis.chunked(cols).forEach { chunk ->
                    bodySb.append("<tr>")
                    val wPct = 100 / cols
                    chunk.forEach { (idx, txt) ->
                        bodySb.append("<td style=\"width:${wPct}%;padding:2px 5px;vertical-align:top;\"><b>${labels.getOrElse(idx) { "" }}</b> ${renderRichInlineHtml(txt, baseUrl, if (isEn) "en" else digitMode)}</td>")
                    }
                    repeat(cols - chunk.size) { bodySb.append("<td style=\"width:${wPct}%;\"></td>") }
                    bodySb.append("</tr>")
                }
                bodySb.append("</tbody></table>")
            }
        }
    }

    // Blank lines
    repeat(q.blankLines.coerceIn(0, 12)) {
        bodySb.append("<div style=\"height:22px;border-bottom:1px dotted #94a3b8;\"></div>")
    }

    val numText = applyDigitMode("$qNum", digitMode)
    val scoreText = applyDigitMode(q.score.ifBlank { "1" }, digitMode)

    return """
<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=794, initial-scale=0.45, minimum-scale=0.25, maximum-scale=4.0, user-scalable=yes">
  <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/persianfonts@1.0.2/dist/persianfont.min.css" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.js"></script>
  <style>
    :root { --exam-fa-font: $faCss; --exam-en-font: $enCss; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 10px; background: #cbd5e1; direction: rtl; font-family: var(--exam-fa-font); }
    .a4-single-sheet {
      width: 210mm;
      max-width: 794px;
      margin: 0 auto;
      background: #fff;
      color: #000;
      padding: 12mm;
      box-shadow: 0 4px 18px rgba(15,23,42,0.18);
      border-radius: 2px;
      font-family: var(--exam-fa-font);
    }
    .q-table { width: 100%; border-collapse: collapse; table-layout: fixed; border: 1.2px solid #000; }
    .q-table th { background: #f8fafc; border-bottom: 1px solid #000; border-left: 1px solid #000; padding: 4px 6px; font-size: 11pt; }
    .q-table td { border-left: 1px solid #000; vertical-align: top; }
    .q-table th:last-child, .q-table td:last-child { border-left: none; }
    .c-num { width: 5.5%; min-width: 34px; text-align: center; vertical-align: middle !important; font-weight: bold; font-size: 10.5pt; padding: 5px 3px; white-space: nowrap; }
    .c-body { width: 88.5%; padding: 6px 9px; font-size: 11.5pt; line-height: 1.4; overflow-wrap: anywhere; word-break: break-word; }
    .c-score { width: 6%; min-width: 38px; text-align: center; vertical-align: middle !important; font-weight: bold; font-size: 10.5pt; padding: 5px 3px; white-space: nowrap; }
    .q-prompt-fa { text-align: right; }
    .q-code { font-family: var(--exam-en-font); font-size: 10pt; line-height: 1.35; text-align: left; margin: 4px 0; }
    .opts-en { font-family: var(--exam-en-font); font-size: 10pt; text-align: left; }
    .opts-fa { font-family: var(--exam-fa-font); font-size: 11.5pt; text-align: right; }
    .opts-tbl td { border: none !important; }
    .q-embedded-tbl td { border: 1px solid #000; }
    .math-tex.math-inline { display: inline-block; direction: ltr; unicode-bidi: isolate; vertical-align: middle; margin: 0 2px; }
    .math-tex.math-block { display: block; direction: ltr; text-align: center; margin: 4px 0; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <div class="a4-single-sheet">
    <table class="q-table">
      <thead>
        <tr>
          <th class="c-num">ردیف</th>
          <th>متن سوال</th>
          <th class="c-score">بارم</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="c-num">$numText</td>
          <td class="c-body">${bodySb.toString()}</td>
          <td class="c-score">$scoreText</td>
        </tr>
      </tbody>
    </table>
  </div>
  <script>
    function renderAllMath() {
      if (!window.katex) return false;
      document.querySelectorAll('.math-tex[data-latex]').forEach(function(el) {
        try {
          window.katex.render(el.getAttribute('data-latex') || '', el, {
            displayMode: el.getAttribute('data-display') === '1',
            throwOnError: false
          });
        } catch (e) {}
      });
      return true;
    }
    window.addEventListener('load', function() {
      if (!renderAllMath()) {
        var tries = 0;
        var iv = setInterval(function() {
          tries++;
          if (renderAllMath() || tries > 20) clearInterval(iv);
        }, 180);
      }
    });
  </script>
</body>
</html>
""".trimIndent()
}
