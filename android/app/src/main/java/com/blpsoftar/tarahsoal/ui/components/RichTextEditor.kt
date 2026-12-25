package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.FormatListBulleted
import androidx.compose.material.icons.automirrored.rounded.Redo
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.FormatBold
import androidx.compose.material.icons.rounded.FormatListNumbered
import androidx.compose.material.icons.rounded.FormatUnderlined
import androidx.compose.material.icons.rounded.Functions
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.ui.theme.EduColors

private val DUNDER_REGEX = Regex("(?<!\\*)__([A-Za-z][A-Za-z0-9_]*)__(?!\\*)")
private val RICH_BOLD_UNDER_REGEX = Regex("\\*\\*__([\\s\\S]+?)__\\*\\*|__\\*\\*([\\s\\S]+?)\\*\\*|\\*\\*([\\s\\S]+?)\\*\\*|__([^\\n]+?)__")
private val LATEX_SPLIT_REGEX = Regex("(\\$\\$[\\s\\S]+?\\$\\$|\\$[^\\n$]+?\\$)")
private val INLINE_TABLE_REGEX = Regex("\\[\\[TABLE(?:\\s+([^\\]|]*))?\\|([\\s\\S]*?)\\]\\]")
private val INLINE_IMG_REGEX = Regex("\\{\\{IMG:(\\d+):([^}]+)\\}\\}")

private fun isPythonDunder(word: String): Boolean {
    return setOf(
        "init", "name", "main", "str", "repr", "len", "add", "sub", "mul", "eq",
        "lt", "gt", "iter", "next", "call", "enter", "exit", "dict", "doc", "class", "file"
    ).contains(word.lowercase())
}

data class ParsedInlineTable(
    val widthPercent: Int = 100,
    val align: String = "center",
    val headerRow: Boolean = true,
    val isLtr: Boolean = false,
    val outerBorder: Boolean = true,
    val innerBorder: Boolean = true,
    val rows: List<List<String>> = emptyList()
)

fun parseInlineTableToken(metaStr: String, bodyStr: String): ParsedInlineTable {
    var width = 100
    var align = "center"
    var hdr = true
    var isLtr = false
    var ob = true
    var ib = true
    metaStr.trim().split(Regex("\\s+")).forEach { part ->
        val kv = part.split("=", limit = 2)
        if (kv.size == 2) {
            when (kv[0].lowercase()) {
                "w" -> width = kv[1].toIntOrNull()?.coerceIn(30, 100) ?: 100
                "align" -> align = kv[1].lowercase()
                "hdr" -> hdr = kv[1] != "0" && kv[1].lowercase() != "false"
                "dir" -> isLtr = kv[1].equals("ltr", ignoreCase = true)
                "ob" -> ob = kv[1] != "0" && kv[1].lowercase() != "false"
                "ib" -> ib = kv[1] != "0" && kv[1].lowercase() != "false"
            }
        }
    }
    val rawRows = bodyStr.split("||").map { r ->
        r.split("|").map { it.trim() }
    }.filter { row -> row.any { it.isNotEmpty() } }
    return ParsedInlineTable(width, align, hdr, isLtr, ob, ib, rawRows)
}

/**
 * Parses **bold**, __underline__, **__both__** while protecting Python dunder identifiers like __init__.
 */
fun parseRichAnnotatedString(raw: String, baseColor: Color = Color.Unspecified): AnnotatedString {
    if (raw.isEmpty()) return AnnotatedString("")
    val protected = DUNDER_REGEX.replace(raw) { m ->
        val inner = m.groupValues[1]
        if (isPythonDunder(inner)) "\uE000${inner}\uE001" else m.value
    }
    return buildAnnotatedString {
        var cursor = 0
        for (m in RICH_BOLD_UNDER_REGEX.findAll(protected)) {
            if (m.range.first > cursor) {
                append(protected.substring(cursor, m.range.first).replace("\uE000", "__").replace("\uE001", "__"))
            }
            val bothA = m.groupValues[1]
            val bothB = m.groupValues[2]
            val bold = m.groupValues[3]
            val under = m.groupValues[4]
            when {
                bothA.isNotEmpty() || bothB.isNotEmpty() -> {
                    val t = (bothA.ifEmpty { bothB }).replace("\uE000", "__").replace("\uE001", "__")
                    pushStyle(SpanStyle(fontWeight = FontWeight.Bold, textDecoration = TextDecoration.Underline, color = baseColor))
                    append(t)
                    pop()
                }
                bold.isNotEmpty() -> {
                    val t = bold.replace("\uE000", "__").replace("\uE001", "__")
                    pushStyle(SpanStyle(fontWeight = FontWeight.Bold, color = baseColor))
                    append(t)
                    pop()
                }
                under.isNotEmpty() -> {
                    val t = under.replace("\uE000", "__").replace("\uE001", "__")
                    pushStyle(SpanStyle(textDecoration = TextDecoration.Underline, color = baseColor))
                    append(t)
                    pop()
                }
            }
            cursor = m.range.last + 1
        }
        if (cursor < protected.length) {
            append(protected.substring(cursor).replace("\uE000", "__").replace("\uE001", "__"))
        }
    }
}

/**
 * Native renderer for inline [[TABLE ...]] blocks matching the exact website styling.
 */
@Composable
fun NativeInlineTableView(
    table: ParsedInlineTable,
    baseUrl: String = "",
    textColor: Color = Color(0xFF111827),
    borderColor: Color = Color(0xFF1F2937),
    headerBg: Color = Color(0xFFF3F4F6),
    fontSize: TextUnit = 9.sp,
    digitMode: String = "auto",
    modifier: Modifier = Modifier
) {
    if (table.rows.isEmpty()) return
    val colCount = table.rows.maxOfOrNull { it.size } ?: 1
    val dir = if (table.isLtr) LayoutDirection.Ltr else LayoutDirection.Rtl
    val alignObj = when (table.align) {
        "right" -> Alignment.CenterStart
        "left" -> Alignment.CenterEnd
        else -> Alignment.Center
    }

    Box(modifier = modifier.fillMaxWidth(), contentAlignment = alignObj) {
        CompositionLocalProvider(LocalLayoutDirection provides dir) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(table.widthPercent / 100f)
                    .then(if (table.outerBorder) Modifier.border(0.8.dp, borderColor) else Modifier)
            ) {
                table.rows.forEachIndexed { rIdx, rawRow ->
                    val isHdr = table.headerRow && rIdx == 0
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(if (isHdr) headerBg else Color.White)
                    ) {
                        for (cIdx in 0 until colCount) {
                            val cellVal = rawRow.getOrElse(cIdx) { "" }
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .then(if (table.innerBorder) Modifier.border(0.45.dp, Color(0xFF6B7280)) else Modifier)
                                    .padding(horizontal = 4.dp, vertical = 3.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                if (INLINE_IMG_REGEX.containsMatchIn(cellVal) || cellVal.trim().startsWith("data:image/")) {
                                    val m = INLINE_IMG_REGEX.find(cellVal)
                                    val imgSrc = m?.groupValues?.getOrNull(2) ?: cellVal.trim()
                                    NetworkImageBox(
                                        src = ApiConfig.resolveMediaUrl(baseUrl, imgSrc),
                                        contentScale = ContentScale.Fit,
                                        placeholderColor = Color(0xFFF3F4F6),
                                        modifier = Modifier.height(34.dp).fillMaxWidth()
                                    )
                                } else {
                                    Text(
                                        text = parseRichAnnotatedString(applyDigitMode(cellVal, digitMode), textColor),
                                        fontSize = fontSize,
                                        lineHeight = (fontSize.value * 1.35f).sp,
                                        fontWeight = if (isHdr) FontWeight.Bold else FontWeight.Normal,
                                        color = textColor,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Full native rich text renderer supporting:
 * - [[TABLE ...]] inline tables
 * - {{IMG:width:src}} inline images
 * - $$...$$ and $...$ LaTeX math formulas
 * - **bold**, __underline__, **__both__** with Python dunder guard
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RichFormattedText(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = MaterialTheme.colorScheme.onSurface,
    fontSize: TextUnit = 14.sp,
    lineHeight: TextUnit = 21.sp,
    digitMode: String = "auto",
    baseUrl: String = ""
) {
    if (text.isBlank()) return

    // Step 1: Split out [[TABLE ...]] blocks first so they render as real native tables!
    val blocks = remember(text) {
        val out = mutableListOf<Pair<Int, Any>>() // 0=text chunk, 1=ParsedInlineTable
        var cur = 0
        for (m in INLINE_TABLE_REGEX.findAll(text)) {
            if (m.range.first > cur) {
                val before = text.substring(cur, m.range.first).trim('\n')
                if (before.isNotBlank()) out.add(0 to before)
            }
            val parsed = parseInlineTableToken(m.groupValues[1], m.groupValues[2])
            if (parsed.rows.isNotEmpty()) out.add(1 to parsed)
            cur = m.range.last + 1
        }
        if (cur < text.length) {
            val rest = text.substring(cur).trim('\n')
            if (rest.isNotBlank()) out.add(0 to rest)
        }
        out
    }

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        blocks.forEach { (kind, payload) ->
            if (kind == 1) {
                NativeInlineTableView(
                    table = payload as ParsedInlineTable,
                    baseUrl = baseUrl,
                    textColor = color,
                    fontSize = (fontSize.value * 0.88f).coerceAtLeast(7.5f).sp,
                    digitMode = digitMode
                )
            } else {
                val chunk = payload as String
                val lines = chunk.split("\n")
                lines.forEach { rawLine ->
                    val normalized = applyDigitMode(rawLine, digitMode)
                    val trimmed = normalized.trim()
                    when {
                        trimmed.isEmpty() -> Spacer(Modifier.height(2.dp))
                        // Pure display LaTeX
                        trimmed.startsWith("$$") && trimmed.endsWith("$$") && trimmed.length > 4 -> {
                            LatexFormulaView(
                                latex = trimmed.removePrefix("$$").removeSuffix("$$"),
                                color = color,
                                fontSize = (fontSize.value + 1f).sp,
                                displayMode = true
                            )
                        }
                        // Contains inline {{IMG:w:src}}
                        INLINE_IMG_REGEX.containsMatchIn(rawLine) -> {
                            val parts = mutableListOf<Pair<Int, Any>>() // 0=text, 1=Pair(w, src)
                            var cur = 0
                            for (im in INLINE_IMG_REGEX.findAll(rawLine)) {
                                if (im.range.first > cur) parts.add(0 to rawLine.substring(cur, im.range.first))
                                val w = im.groupValues[1].toIntOrNull()?.coerceIn(40, 320) ?: 140
                                parts.add(1 to (w to im.groupValues[2]))
                                cur = im.range.last + 1
                            }
                            if (cur < rawLine.length) parts.add(0 to rawLine.substring(cur))
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                parts.forEach { (pk, pv) ->
                                    if (pk == 0) {
                                        val t = applyDigitMode(pv as String, digitMode)
                                        if (t.isNotBlank()) Text(parseRichAnnotatedString(t, color), color = color, fontSize = fontSize, lineHeight = lineHeight)
                                    } else {
                                        val imgPair = pv as Pair<*, *>
                                        val wPx = (imgPair.first as? Int) ?: 140
                                        val imgSrc = imgPair.second as? String ?: ""
                                        NetworkImageBox(
                                            src = ApiConfig.resolveMediaUrl(baseUrl, imgSrc),
                                            contentScale = ContentScale.Fit,
                                            placeholderColor = Color(0xFFF3F4F6),
                                            modifier = Modifier.width((wPx * 0.7f).dp.coerceIn(44.dp, 220.dp)).height((wPx * 0.45f).dp.coerceIn(36.dp, 150.dp))
                                        )
                                    }
                                }
                            }
                        }
                        // Plain rich line (no LaTeX)
                        !LATEX_SPLIT_REGEX.containsMatchIn(normalized) -> {
                            Text(
                                text = parseRichAnnotatedString(normalized, color),
                                color = color,
                                fontSize = fontSize,
                                lineHeight = lineHeight
                            )
                        }
                        // Mixed text + inline LaTeX
                        else -> {
                            val segments = mutableListOf<Pair<String, Int>>()
                            var cur = 0
                            for (m in LATEX_SPLIT_REGEX.findAll(normalized)) {
                                if (m.range.first > cur) segments.add(normalized.substring(cur, m.range.first) to 0)
                                val token = m.value
                                if (token.startsWith("$$") && token.endsWith("$$")) {
                                    segments.add(token.removePrefix("$$").removeSuffix("$$") to 2)
                                } else {
                                    segments.add(token.removePrefix("$").removeSuffix("$") to 1)
                                }
                                cur = m.range.last + 1
                            }
                            if (cur < normalized.length) segments.add(normalized.substring(cur) to 0)
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(2.dp),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                segments.forEach { (seg, sk) ->
                                    when (sk) {
                                        0 -> Text(parseRichAnnotatedString(seg, color), color = color, fontSize = fontSize, lineHeight = lineHeight)
                                        1 -> LatexFormulaView(latex = seg, color = color, fontSize = fontSize, displayMode = false, modifier = Modifier.padding(horizontal = 2.dp))
                                        2 -> LatexFormulaView(latex = seg, color = color, fontSize = (fontSize.value + 1f).sp, displayMode = true)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

fun applyDigitMode(input: String, mode: String): String {
    if (mode.equals("fa", ignoreCase = true) || mode.equals("persian", ignoreCase = true)) {
        val fa = charArrayOf('۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹')
        return buildString(input.length) {
            for (ch in input) {
                if (ch in '0'..'9') append(fa[ch - '0']) else append(ch)
            }
        }
    }
    if (mode.equals("en", ignoreCase = true) || mode.equals("english", ignoreCase = true) || mode.equals("latin", ignoreCase = true)) {
        return buildString(input.length) {
            for (ch in input) {
                when (ch) {
                    in '۰'..'۹' -> append(('0' + (ch - '۰')))
                    in '٠'..'٩' -> append(('0' + (ch - '٠')))
                    else -> append(ch)
                }
            }
        }
    }
    return input
}

@Composable
fun RichTextEditor(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    minLines: Int = 4,
    baseUrl: String = "",
    onOpenFormulaStudio: (() -> Unit)? = null,
    cursorTarget: Int? = null,
    onCursorConsumed: (() -> Unit)? = null,
    onSelectionChange: ((Int, Int) -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    var tfv by remember { mutableStateOf(TextFieldValue(value, TextRange(value.length))) }
    if (tfv.text != value) {
        val nextCursor = (cursorTarget ?: tfv.selection.end).coerceIn(0, value.length)
        tfv = TextFieldValue(value, TextRange(nextCursor))
        if (cursorTarget != null) {
            onCursorConsumed?.invoke()
        }
    } else if (cursorTarget != null && cursorTarget.coerceIn(0, value.length) != tfv.selection.end) {
        val nextCursor = cursorTarget.coerceIn(0, value.length)
        tfv = tfv.copy(selection = TextRange(nextCursor))
        onCursorConsumed?.invoke()
    }

    val undoStack = remember { mutableStateListOf<String>() }
    val redoStack = remember { mutableStateListOf<String>() }
    var showMathBar by remember { mutableStateOf(false) }
    var showPreview by remember { mutableStateOf(false) }

    fun pushUndoAndApply(next: String, cursorPos: Int = next.length) {
        if (next == value) return
        if (undoStack.size > 40) undoStack.removeAt(0)
        undoStack.add(value)
        redoStack.clear()
        val safeCursor = cursorPos.coerceIn(0, next.length)
        tfv = TextFieldValue(next, TextRange(safeCursor))
        onValueChange(next)
    }

    fun wrapSelection(prefix: String, suffix: String = prefix, placeholder: String = "متن") {
        val text = tfv.text
        val start = tfv.selection.min.coerceIn(0, text.length)
        val end = tfv.selection.max.coerceIn(0, text.length)
        val selected = text.substring(start, end)
        val replacement = if (selected.isEmpty()) "$prefix$placeholder$suffix" else "$prefix$selected$suffix"
        val next = text.replaceRange(start, end, replacement)
        pushUndoAndApply(next, start + replacement.length)
    }

    fun insertAtCursor(snippet: String) {
        val text = tfv.text
        val start = tfv.selection.min.coerceIn(0, text.length)
        val end = tfv.selection.max.coerceIn(0, text.length)
        val next = text.replaceRange(start, end, snippet)
        pushUndoAndApply(next, start + snippet.length)
    }

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        // Formatting Toolbar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            EditorToolBtn(Icons.Rounded.FormatBold, "Bold") { wrapSelection("**") }
            EditorToolBtn(Icons.Rounded.FormatUnderlined, "Underline") { wrapSelection("__") }
            EditorToolBtn(Icons.AutoMirrored.Rounded.FormatListBulleted, "Bullet List") {
                val block = if (value.isBlank() || value.endsWith("\n")) "• مورد ۱\n• مورد ۲\n• مورد ۳\n• مورد ۴"
                else "\n• مورد ۱\n• مورد ۲\n• مورد ۳\n• مورد ۴"
                insertAtCursor(block)
            }
            EditorToolBtn(Icons.Rounded.FormatListNumbered, "Numbered List") {
                val block = if (value.isBlank() || value.endsWith("\n")) "1. مورد اول\n2. مورد دوم\n3. مورد سوم\n4. مورد چهارم"
                else "\n1. مورد اول\n2. مورد دوم\n3. مورد سوم\n4. مورد چهارم"
                insertAtCursor(block)
            }
            EditorToolBtn(Icons.Rounded.Functions, "Math Formula", active = showMathBar) {
                if (onOpenFormulaStudio != null) {
                    onOpenFormulaStudio()
                } else {
                    showMathBar = !showMathBar
                }
            }
            EditorToolBtn(Icons.Rounded.Code, "Display Formula") {
                wrapSelection("\$\$\n", "\n\$\$", "\\frac{a}{b} = c")
            }
            EditorToolBtn(Icons.AutoMirrored.Rounded.Undo, "Undo", enabled = undoStack.isNotEmpty()) {
                if (undoStack.isNotEmpty()) {
                    val prev = undoStack.removeAt(undoStack.lastIndex)
                    redoStack.add(value)
                    tfv = TextFieldValue(prev, TextRange(prev.length))
                    onValueChange(prev)
                }
            }
            EditorToolBtn(Icons.AutoMirrored.Rounded.Redo, "Redo", enabled = redoStack.isNotEmpty()) {
                if (redoStack.isNotEmpty()) {
                    val nxt = redoStack.removeAt(redoStack.lastIndex)
                    undoStack.add(value)
                    tfv = TextFieldValue(nxt, TextRange(nxt.length))
                    onValueChange(nxt)
                }
            }
            EditorToolBtn(
                if (showPreview) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                "Preview",
                active = showPreview
            ) { showPreview = !showPreview }
        }

        AnimatedVisibility(visible = showMathBar) {
            MathSymbolToolbar(onInsert = { insertAtCursor(it) })
        }

        OutlinedTextField(
            value = tfv,
            onValueChange = { updated ->
                if (updated.text != tfv.text) {
                    if (undoStack.size > 40) undoStack.removeAt(0)
                    undoStack.add(tfv.text)
                    redoStack.clear()
                }
                tfv = updated
                onSelectionChange?.invoke(updated.selection.min, updated.selection.max)
                onValueChange(updated.text)
            },
            label = { Text(label) },
            minLines = minLines,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )

        AnimatedVisibility(visible = showPreview && value.isNotBlank()) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = Color.White,
                border = BorderStroke(1.dp, EduColors.SoftPeriwinkle),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(
                        "پیش‌نمایش زنده متن، جدول، تصویر و فرمول:",
                        style = MaterialTheme.typography.labelSmall,
                        color = EduColors.DeepIndigo
                    )
                    Spacer(Modifier.height(6.dp))
                    RichFormattedText(
                        text = value,
                        color = Color(0xFF111827),
                        fontSize = 13.5.sp,
                        baseUrl = baseUrl
                    )
                }
            }
        }
    }
}

@Composable
private fun EditorToolBtn(
    icon: ImageVector,
    contentDescription: String,
    active: Boolean = false,
    enabled: Boolean = true,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = if (active) EduColors.PrimaryBlue.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(
            1.dp,
            if (active) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outline.copy(alpha = 0.45f)
        ),
        modifier = Modifier.size(36.dp)
    ) {
        IconButton(onClick = onClick, enabled = enabled, modifier = Modifier.size(36.dp)) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = when {
                    !enabled -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.35f)
                    active -> EduColors.PrimaryBlue
                    else -> MaterialTheme.colorScheme.onSurface
                },
                modifier = Modifier.size(19.dp)
            )
        }
    }
}

@Composable
fun LtrCodeBlockView(
    code: String,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
    baseUrl: String = ""
) {
    if (code.isBlank()) return
    // If legacy exam stored [[TABLE ...]] inside codeBlock, render it as a real table!
    if (INLINE_TABLE_REGEX.containsMatchIn(code)) {
        RichFormattedText(
            text = code,
            color = Color(0xFF111827),
            fontSize = if (compact) 9.sp else 11.sp,
            baseUrl = baseUrl,
            modifier = modifier
        )
        return
    }
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Box(
            modifier = modifier
                .fillMaxWidth()
                .background(Color(0xFFF3F4F6), RoundedCornerShape(6.dp))
                .padding(horizontal = if (compact) 7.dp else 10.dp, vertical = if (compact) 4.dp else 8.dp)
        ) {
            Text(
                text = code.trimEnd(),
                fontFamily = FontFamily.Monospace,
                fontSize = if (compact) 8.5.sp else 12.sp,
                lineHeight = if (compact) 12.sp else 17.sp,
                color = Color(0xFF1F2937)
            )
        }
    }
}
