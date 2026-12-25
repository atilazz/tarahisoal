package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.ui.theme.EduColors

private val DUNDER_REGEX = Regex("(?<!\\*)__([A-Za-z][A-Za-z0-9_]*)__(?!\\*)")
private val RICH_BOLD_UNDER_REGEX = Regex("\\*\\*__([\\s\\S]+?)__\\*\\*|__\\*\\*([\\s\\S]+?)\\*\\*|\\*\\*([\\s\\S]+?)\\*\\*|__([^\\n]+?)__")
private val LATEX_SPLIT_REGEX = Regex("(\\$\\$[\\s\\S]+?\\$\\$|\\$[^\\n$]+?\\$)")

private fun isPythonDunder(word: String): Boolean {
    return setOf("init", "name", "main", "str", "repr", "len", "add", "sub", "mul", "eq", "lt", "gt", "iter", "next", "call", "enter", "exit", "dict", "doc", "class", "file").contains(word.lowercase())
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
 * Renders rich text with **bold**, __underline__, bullet/numbered lists, inline $...$ and display $$...$$ LaTeX math.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RichFormattedText(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = MaterialTheme.colorScheme.onSurface,
    fontSize: TextUnit = 14.sp,
    lineHeight: TextUnit = 21.sp,
    digitMode: String = "auto"
) {
    if (text.isBlank()) return
    val normalized = remember(text, digitMode) { applyDigitMode(text, digitMode) }
    val lines = remember(normalized) { normalized.split("\n") }

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(3.dp)) {
        lines.forEach { line ->
            val trimmed = line.trim()
            if (trimmed.startsWith("$$") && trimmed.endsWith("$$") && trimmed.length > 4) {
                LatexFormulaView(
                    latex = trimmed.removePrefix("$$").removeSuffix("$$"),
                    color = color,
                    fontSize = (fontSize.value + 1f).sp,
                    displayMode = true
                )
            } else if (!LATEX_SPLIT_REGEX.containsMatchIn(line)) {
                Text(
                    text = parseRichAnnotatedString(line, color),
                    color = color,
                    fontSize = fontSize,
                    lineHeight = lineHeight
                )
            } else {
                val segments = remember(line) {
                    val out = mutableListOf<Pair<String, Int>>() // 0=text, 1=inline math, 2=display math
                    var cur = 0
                    for (m in LATEX_SPLIT_REGEX.findAll(line)) {
                        if (m.range.first > cur) out.add(line.substring(cur, m.range.first) to 0)
                        val token = m.value
                        if (token.startsWith("$$") && token.endsWith("$$")) {
                            out.add(token.removePrefix("$$").removeSuffix("$$") to 2)
                        } else {
                            out.add(token.removePrefix("$").removeSuffix("$") to 1)
                        }
                        cur = m.range.last + 1
                    }
                    if (cur < line.length) out.add(line.substring(cur) to 0)
                    out
                }
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    segments.forEach { (seg, kind) ->
                        when (kind) {
                            0 -> Text(
                                text = parseRichAnnotatedString(seg, color),
                                color = color,
                                fontSize = fontSize,
                                lineHeight = lineHeight
                            )
                            1 -> LatexFormulaView(
                                latex = seg,
                                color = color,
                                fontSize = fontSize,
                                displayMode = false,
                                modifier = Modifier.padding(horizontal = 2.dp)
                            )
                            2 -> LatexFormulaView(
                                latex = seg,
                                color = color,
                                fontSize = (fontSize.value + 1f).sp,
                                displayMode = true
                            )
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
    if (mode.equals("en", ignoreCase = true) || mode.equals("latin", ignoreCase = true)) {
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
    minLines: Int = 3,
    modifier: Modifier = Modifier
) {
    var tfv by remember { mutableStateOf(TextFieldValue(value, TextRange(value.length))) }
    if (tfv.text != value) {
        tfv = TextFieldValue(value, TextRange(value.length.coerceAtMost(tfv.selection.end)))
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
                showMathBar = !showMathBar
            }
            EditorToolBtn(Icons.Rounded.Code, "Display Formula") {
                wrapSelection("$$\n", "\n$$", "\\frac{a}{b} = c")
            }
            EditorToolBtn(
                Icons.AutoMirrored.Rounded.Undo,
                "Undo",
                enabled = undoStack.isNotEmpty()
            ) {
                if (undoStack.isNotEmpty()) {
                    val prev = undoStack.removeAt(undoStack.lastIndex)
                    redoStack.add(value)
                    tfv = TextFieldValue(prev, TextRange(prev.length))
                    onValueChange(prev)
                }
            }
            EditorToolBtn(
                Icons.AutoMirrored.Rounded.Redo,
                "Redo",
                enabled = redoStack.isNotEmpty()
            ) {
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
            ) {
                showPreview = !showPreview
            }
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
                        "پیش‌نمایش زنده متن و فرمول:",
                        style = MaterialTheme.typography.labelSmall,
                        color = EduColors.DeepIndigo
                    )
                    Spacer(Modifier.height(4.dp))
                    RichFormattedText(
                        text = value,
                        color = Color(0xFF111827),
                        fontSize = 13.5.sp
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
        color = when {
            active -> EduColors.PrimaryBlue.copy(alpha = 0.16f)
            else -> MaterialTheme.colorScheme.surfaceVariant
        },
        border = BorderStroke(
            1.dp,
            if (active) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outline.copy(alpha = 0.45f)
        ),
        modifier = Modifier.size(34.dp)
    ) {
        IconButton(onClick = onClick, enabled = enabled, modifier = Modifier.size(34.dp)) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = when {
                    !enabled -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.35f)
                    active -> EduColors.PrimaryBlue
                    else -> MaterialTheme.colorScheme.onSurface
                },
                modifier = Modifier.size(18.dp)
            )
        }
    }
}

@Composable
fun LtrCodeBlockView(
    code: String,
    modifier: Modifier = Modifier,
    compact: Boolean = false
) {
    if (code.isBlank()) return
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Box(
            modifier = modifier
                .fillMaxWidth()
                .background(Color(0xFFF3F4F6), RoundedCornerShape(8.dp))
                .padding(horizontal = if (compact) 8.dp else 10.dp, vertical = if (compact) 5.dp else 8.dp)
        ) {
            Text(
                text = code.trimEnd(),
                fontFamily = FontFamily.Monospace,
                fontSize = if (compact) 10.sp else 12.sp,
                lineHeight = if (compact) 13.5.sp else 17.sp,
                color = Color(0xFF1F2937)
            )
        }
    }
}
