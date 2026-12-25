package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.FormatListBulleted
import androidx.compose.material.icons.automirrored.rounded.Redo
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.FormatBold
import androidx.compose.material.icons.rounded.FormatListNumbered
import androidx.compose.material.icons.rounded.FormatUnderlined
import androidx.compose.material.icons.rounded.Functions
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.MatchingBlockData
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.data.toPersianDigits

enum class EditorBlockKind {
    TEXT,
    TABLE,
    MATCHING,
    IMAGE,
    FORMULA
}

data class EditorBlock(
    val id: String,
    val kind: EditorBlockKind,
    val raw: String
)

private val BLOCK_TOKEN_REGEX = Regex(
    "(\\[\\[MATCHING\\]\\]|\\[\\[TABLE[\\s\\S]*?\\]\\]|\\{\\{IMG:(\\d+):([^}]+)\\}\\}|\\\$\\$[\\s\\S]+?\\$\\$)"
)
private val STANDALONE_INLINE_MATH_LINE_REGEX = Regex("^\\s*(\\$[^$\\n]+?\\$)\\s*$")
private val BLOCK_IMG_PARSE_REGEX = Regex("^\\{\\{IMG:(\\d+):([^}]+)\\}\\}$")

private var editorBlockIdCounter = 0L
private fun nextBlockId(prefix: String = "blk"): String {
    editorBlockIdCounter += 1L
    return "${prefix}_$editorBlockIdCounter"
}

/**
 * Splits raw markdown/token question text into ordered visual blocks.
 * Guarantees an editable TEXT slot before, between, and after every non-text block
 * so users can always tap to type above or below tables, matching cards, images, and formulas.
 */
fun parseVisualEditorBlocks(rawText: String): List<EditorBlock> {
    val normalized = rawText.replace("\r\n", "\n").replace("\r", "\n")
    val rawBlocks = mutableListOf<EditorBlock>()

    fun pushTextChunk(chunk: String) {
        if (chunk.isEmpty()) return
        // Extract standalone single-line $...$ formulas as visual formula blocks too
        val lines = chunk.split("\n")
        val textBuf = mutableListOf<String>()
        fun flushText() {
            if (textBuf.isEmpty()) return
            val joined = textBuf.joinToString("\n")
            if (joined.isNotEmpty()) {
                rawBlocks.add(EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, joined))
            }
            textBuf.clear()
        }
        lines.forEach { line ->
            val mathMatch = STANDALONE_INLINE_MATH_LINE_REGEX.matchEntire(line)
            if (mathMatch != null) {
                flushText()
                rawBlocks.add(EditorBlock(nextBlockId("frm"), EditorBlockKind.FORMULA, mathMatch.groupValues[1]))
            } else {
                textBuf.add(line)
            }
        }
        flushText()
    }

    var cursor = 0
    for (m in BLOCK_TOKEN_REGEX.findAll(normalized)) {
        if (m.range.first > cursor) {
            pushTextChunk(normalized.substring(cursor, m.range.first))
        }
        val tok = m.value
        val kind = when {
            tok == "[[MATCHING]]" -> EditorBlockKind.MATCHING
            tok.startsWith("[[TABLE") -> EditorBlockKind.TABLE
            tok.startsWith("{{IMG:") -> EditorBlockKind.IMAGE
            else -> EditorBlockKind.FORMULA
        }
        rawBlocks.add(EditorBlock(nextBlockId(kind.name.lowercase()), kind, tok))
        cursor = m.range.last + 1
    }
    if (cursor < normalized.length) {
        pushTextChunk(normalized.substring(cursor))
    }

    return ensureEditableTextSlots(rawBlocks)
}

private fun ensureEditableTextSlots(input: List<EditorBlock>): List<EditorBlock> {
    val cleaned = mutableListOf<EditorBlock>()
    input.forEach { blk ->
        if (blk.kind == EditorBlockKind.TEXT) {
            val trimmed = blk.raw.trim('\n')
            if (cleaned.isNotEmpty() && cleaned.last().kind == EditorBlockKind.TEXT) {
                val prev = cleaned.removeAt(cleaned.lastIndex)
                val merged = when {
                    prev.raw.isEmpty() -> trimmed
                    trimmed.isEmpty() -> prev.raw
                    else -> "${prev.raw}\n$trimmed"
                }
                cleaned.add(prev.copy(raw = merged))
            } else {
                cleaned.add(blk.copy(raw = trimmed))
            }
        } else {
            cleaned.add(blk)
        }
    }

    val result = mutableListOf<EditorBlock>()
    if (cleaned.isEmpty()) {
        return listOf(EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, ""))
    }

    val hasVisualBlock = cleaned.any { it.kind != EditorBlockKind.TEXT }
    if (!hasVisualBlock) {
        return listOf(cleaned.first())
    }

    cleaned.forEachIndexed { idx, blk ->
        if (blk.kind != EditorBlockKind.TEXT) {
            if (result.isEmpty() || result.last().kind != EditorBlockKind.TEXT) {
                result.add(EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, ""))
            }
            result.add(blk)
            if (idx == cleaned.lastIndex) {
                result.add(EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, ""))
            }
        } else {
            result.add(blk)
        }
    }
    if (result.last().kind != EditorBlockKind.TEXT) {
        result.add(EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, ""))
    }
    return result
}

fun serializeVisualEditorBlocks(blocks: List<EditorBlock>): String {
    val parts = mutableListOf<String>()
    blocks.forEach { blk ->
        if (blk.kind == EditorBlockKind.TEXT) {
            val t = blk.raw.trim('\n')
            if (t.isNotBlank()) parts.add(t)
        } else if (blk.raw.isNotBlank()) {
            parts.add(blk.raw.trim())
        }
    }
    return parts.joinToString("\n")
}

private fun isBlockLevelSnippet(snippet: String): Boolean {
    val t = snippet.trim()
    return t.startsWith("[[TABLE") ||
        t == "[[MATCHING]]" ||
        t.startsWith("{{IMG:") ||
        (t.startsWith("\$\$") && t.endsWith("\$\$") && t.length > 4)
}

@Stable
class VisualBlockEditorController(initialValue: String) {
    internal val blocks = mutableStateListOf<EditorBlock>()
    private val undoStack = mutableStateListOf<String>()
    private val redoStack = mutableStateListOf<String>()

    var activeTextBlockIndex by mutableIntStateOf(0)
        internal set
    var activeCursorStart by mutableIntStateOf(initialValue.length)
        internal set
    var activeCursorEnd by mutableIntStateOf(initialValue.length)
        internal set
    var focusRequestBlockId by mutableStateOf<String?>(null)
        internal set
    var focusRequestCursor by mutableStateOf<Int?>(null)
        internal set
    internal var lastSerialized: String = initialValue

    init {
        val parsed = parseVisualEditorBlocks(initialValue)
        blocks.addAll(parsed)
        lastSerialized = serializeVisualEditorBlocks(blocks)
        activeTextBlockIndex = blocks.indexOfLast { it.kind == EditorBlockKind.TEXT }.coerceAtLeast(0)
        val lastLen = blocks.getOrNull(activeTextBlockIndex)?.raw?.length ?: 0
        activeCursorStart = lastLen
        activeCursorEnd = lastLen
    }

    val canUndo: Boolean get() = undoStack.isNotEmpty()
    val canRedo: Boolean get() = redoStack.isNotEmpty()

    internal fun syncFromExternal(newValue: String) {
        if (newValue == lastSerialized) return
        val currentSer = serializeVisualEditorBlocks(blocks)
        if (newValue.trim() == currentSer.trim()) {
            lastSerialized = newValue
            return
        }
        val parsed = parseVisualEditorBlocks(newValue)
        blocks.clear()
        blocks.addAll(parsed)
        lastSerialized = serializeVisualEditorBlocks(blocks)
        if (activeTextBlockIndex !in blocks.indices || blocks[activeTextBlockIndex].kind != EditorBlockKind.TEXT) {
            activeTextBlockIndex = blocks.indexOfLast { it.kind == EditorBlockKind.TEXT }.coerceAtLeast(0)
        }
    }

    private fun pushUndoSnapshot() {
        val cur = serializeVisualEditorBlocks(blocks)
        if (undoStack.size > 40) undoStack.removeAt(0)
        undoStack.add(cur)
        redoStack.clear()
    }

    internal fun emit(onValueChange: (String) -> Unit, normalizeSlots: Boolean = false) {
        if (normalizeSlots) {
            val normalized = ensureEditableTextSlots(blocks.toList())
            blocks.clear()
            blocks.addAll(normalized)
        }
        val serialized = serializeVisualEditorBlocks(blocks)
        lastSerialized = serialized
        onValueChange(serialized)
    }

    internal fun updateTextBlock(index: Int, newText: String, selStart: Int, selEnd: Int, recordUndo: Boolean, onValueChange: (String) -> Unit) {
        if (index !in blocks.indices || blocks[index].kind != EditorBlockKind.TEXT) return
        if (recordUndo && blocks[index].raw != newText) {
            pushUndoSnapshot()
        }
        blocks[index] = blocks[index].copy(raw = newText)
        activeTextBlockIndex = index
        activeCursorStart = selStart.coerceIn(0, newText.length)
        activeCursorEnd = selEnd.coerceIn(activeCursorStart, newText.length)
        emit(onValueChange, normalizeSlots = false)
    }

    internal fun onTextFocused(index: Int, selStart: Int, selEnd: Int) {
        if (index in blocks.indices && blocks[index].kind == EditorBlockKind.TEXT) {
            activeTextBlockIndex = index
            activeCursorStart = selStart.coerceIn(0, blocks[index].raw.length)
            activeCursorEnd = selEnd.coerceIn(activeCursorStart, blocks[index].raw.length)
        }
    }

    fun requestFocusOnTextBlock(index: Int, cursorPos: Int? = null) {
        if (index !in blocks.indices || blocks[index].kind != EditorBlockKind.TEXT) return
        activeTextBlockIndex = index
        val pos = (cursorPos ?: blocks[index].raw.length).coerceIn(0, blocks[index].raw.length)
        activeCursorStart = pos
        activeCursorEnd = pos
        focusRequestBlockId = blocks[index].id
        focusRequestCursor = pos
    }

    internal fun consumeFocusRequest() {
        focusRequestBlockId = null
        focusRequestCursor = null
    }

    fun undo(onValueChange: (String) -> Unit) {
        if (undoStack.isEmpty()) return
        redoStack.add(serializeVisualEditorBlocks(blocks))
        val prev = undoStack.removeAt(undoStack.lastIndex)
        blocks.clear()
        blocks.addAll(parseVisualEditorBlocks(prev))
        lastSerialized = serializeVisualEditorBlocks(blocks)
        onValueChange(lastSerialized)
    }

    fun redo(onValueChange: (String) -> Unit) {
        if (redoStack.isEmpty()) return
        undoStack.add(serializeVisualEditorBlocks(blocks))
        val next = redoStack.removeAt(redoStack.lastIndex)
        blocks.clear()
        blocks.addAll(parseVisualEditorBlocks(next))
        lastSerialized = serializeVisualEditorBlocks(blocks)
        onValueChange(lastSerialized)
    }

    fun wrapActiveSelection(prefix: String, suffix: String = prefix, placeholder: String = "متن", onValueChange: (String) -> Unit) {
        val idx = activeTextBlockIndex.takeIf { it in blocks.indices && blocks[it].kind == EditorBlockKind.TEXT }
            ?: blocks.indexOfLast { it.kind == EditorBlockKind.TEXT }
        if (idx < 0) return
        val cur = blocks[idx].raw
        val s = activeCursorStart.coerceIn(0, cur.length)
        val e = activeCursorEnd.coerceIn(s, cur.length)
        val sel = cur.substring(s, e)
        val replacement = if (sel.isEmpty()) "$prefix$placeholder$suffix" else "$prefix$sel$suffix"
        val updated = cur.replaceRange(s, e, replacement)
        pushUndoSnapshot()
        blocks[idx] = blocks[idx].copy(raw = updated)
        val nextPos = s + replacement.length
        activeCursorStart = nextPos
        activeCursorEnd = nextPos
        focusRequestBlockId = blocks[idx].id
        focusRequestCursor = nextPos
        emit(onValueChange, normalizeSlots = false)
    }

    fun insertAtCursor(snippet: String, onValueChange: (String) -> Unit) {
        val clean = snippet.trim()
        if (clean.isEmpty()) return
        if (isBlockLevelSnippet(clean)) {
            val kind = when {
                clean == "[[MATCHING]]" -> EditorBlockKind.MATCHING
                clean.startsWith("[[TABLE") -> EditorBlockKind.TABLE
                clean.startsWith("{{IMG:") -> EditorBlockKind.IMAGE
                else -> EditorBlockKind.FORMULA
            }
            insertBlockAtCursor(kind, clean, onValueChange)
            return
        }
        val idx = activeTextBlockIndex.takeIf { it in blocks.indices && blocks[it].kind == EditorBlockKind.TEXT }
            ?: blocks.indexOfLast { it.kind == EditorBlockKind.TEXT }
        if (idx < 0) return
        val cur = blocks[idx].raw
        val s = activeCursorStart.coerceIn(0, cur.length)
        val e = activeCursorEnd.coerceIn(s, cur.length)
        val padBefore = if (s > 0 && !cur[s - 1].isWhitespace() && !snippet.startsWith("\n")) " " else ""
        val padAfter = if (e < cur.length && !cur[e].isWhitespace() && !snippet.endsWith("\n")) " " else ""
        val ins = "$padBefore$snippet$padAfter"
        val updated = cur.replaceRange(s, e, ins)
        pushUndoSnapshot()
        blocks[idx] = blocks[idx].copy(raw = updated)
        val nextPos = s + ins.length
        activeCursorStart = nextPos
        activeCursorEnd = nextPos
        focusRequestBlockId = blocks[idx].id
        focusRequestCursor = nextPos
        emit(onValueChange, normalizeSlots = false)
    }

    /**
     * Splits the active TEXT block right at the caret so the new visual block lands
     * strictly BETWEEN the text before and the text after, with an editable text slot
     * immediately ready below it!
     */
    fun insertBlockAtCursor(kind: EditorBlockKind, rawToken: String, onValueChange: (String) -> Unit) {
        pushUndoSnapshot()
        val idx = activeTextBlockIndex.takeIf { it in blocks.indices && blocks[it].kind == EditorBlockKind.TEXT }
            ?: blocks.indexOfLast { it.kind == EditorBlockKind.TEXT }
        val newBlock = EditorBlock(nextBlockId(kind.name.lowercase()), kind, rawToken.trim())
        val afterBlock = EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, "")

        if (idx < 0) {
            blocks.add(EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, ""))
            blocks.add(newBlock)
            blocks.add(afterBlock)
        } else {
            val target = blocks[idx]
            val cur = target.raw
            val s = activeCursorStart.coerceIn(0, cur.length)
            val e = activeCursorEnd.coerceIn(s, cur.length)
            val before = cur.substring(0, s).trimEnd('\n')
            val after = cur.substring(e).trimStart('\n')
            blocks[idx] = target.copy(raw = before)
            blocks.add(idx + 1, newBlock)
            blocks.add(idx + 2, afterBlock.copy(raw = after))
        }

        emit(onValueChange, normalizeSlots = true)
        val focusIdx = blocks.indexOfFirst { it.id == newBlock.id }
            .takeIf { it >= 0 }
            ?.let { it + 1 }
            ?.takeIf { it in blocks.indices && blocks[it].kind == EditorBlockKind.TEXT }
            ?: blocks.indexOfLast { it.kind == EditorBlockKind.TEXT }
        if (focusIdx in blocks.indices) {
            requestFocusOnTextBlock(focusIdx, 0)
        }
    }

    fun replaceBlockRaw(blockId: String, newRaw: String, onValueChange: (String) -> Unit) {
        val idx = blocks.indexOfFirst { it.id == blockId }
        if (idx < 0) return
        pushUndoSnapshot()
        blocks[idx] = blocks[idx].copy(raw = newRaw.trim())
        emit(onValueChange, normalizeSlots = false)
    }

    fun replaceFirstMatchingRaw(oldRaw: String, newRaw: String, onValueChange: (String) -> Unit): Boolean {
        val idx = blocks.indexOfFirst { it.raw == oldRaw }
        if (idx < 0) return false
        pushUndoSnapshot()
        blocks[idx] = blocks[idx].copy(raw = newRaw.trim())
        emit(onValueChange, normalizeSlots = false)
        return true
    }

    fun deleteBlock(blockId: String, onValueChange: (String) -> Unit) {
        val idx = blocks.indexOfFirst { it.id == blockId }
        if (idx < 0) return
        pushUndoSnapshot()
        blocks.removeAt(idx)
        emit(onValueChange, normalizeSlots = true)
    }

    /**
     * Moves a visual block UP (direction = -1) or DOWN (direction = +1).
     * Swaps cleanly with the previous/next meaningful line or visual block!
     */
    fun moveVisualBlock(blockId: String, direction: Int, onValueChange: (String) -> Unit) {
        val idx = blocks.indexOfFirst { it.id == blockId }
        if (idx < 0) return
        val blk = blocks[idx]
        if (blk.kind == EditorBlockKind.TEXT) return
        pushUndoSnapshot()

        if (direction < 0) {
            // Find previous block with content (skip empty separator text)
            var p = idx - 1
            while (p >= 0 && blocks[p].kind == EditorBlockKind.TEXT && blocks[p].raw.isBlank()) p--
            if (p < 0) {
                undoStack.removeAt(undoStack.lastIndex)
                return
            }
            val prev = blocks[p]
            if (prev.kind == EditorBlockKind.TEXT && prev.raw.contains("\n")) {
                // Move block up by ONE line inside the preceding text!
                val lines = prev.raw.split("\n").toMutableList()
                val lastLine = lines.removeAt(lines.lastIndex)
                blocks[p] = prev.copy(raw = lines.joinToString("\n"))
                val afterIdx = (idx + 1)
                if (afterIdx in blocks.indices && blocks[afterIdx].kind == EditorBlockKind.TEXT) {
                    val existing = blocks[afterIdx].raw
                    blocks[afterIdx] = blocks[afterIdx].copy(raw = if (existing.isBlank()) lastLine else "$lastLine\n$existing")
                } else {
                    blocks.add(idx + 1, EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, lastLine))
                }
            } else {
                // Swap directly with previous visual block or single-line text!
                blocks.removeAt(idx)
                blocks.add(p, blk)
            }
        } else {
            var n = idx + 1
            while (n < blocks.size && blocks[n].kind == EditorBlockKind.TEXT && blocks[n].raw.isBlank()) n++
            if (n >= blocks.size) {
                undoStack.removeAt(undoStack.lastIndex)
                return
            }
            val nxt = blocks[n]
            if (nxt.kind == EditorBlockKind.TEXT && nxt.raw.contains("\n")) {
                // Move block down by ONE line inside the following text!
                val lines = nxt.raw.split("\n").toMutableList()
                val firstLine = lines.removeAt(0)
                blocks[n] = nxt.copy(raw = lines.joinToString("\n"))
                val beforeIdx = idx - 1
                if (beforeIdx in blocks.indices && blocks[beforeIdx].kind == EditorBlockKind.TEXT) {
                    val existing = blocks[beforeIdx].raw
                    blocks[beforeIdx] = blocks[beforeIdx].copy(raw = if (existing.isBlank()) firstLine else "$existing\n$firstLine")
                } else {
                    blocks.add(idx, EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, firstLine))
                }
            } else {
                blocks.removeAt(idx)
                blocks.add(n, blk)
            }
        }

        emit(onValueChange, normalizeSlots = true)
    }

    fun jumpAfterBlock(blockId: String, onValueChange: (String) -> Unit) {
        val idx = blocks.indexOfFirst { it.id == blockId }
        if (idx < 0) return
        val targetIdx = idx + 1
        if (targetIdx in blocks.indices && blocks[targetIdx].kind == EditorBlockKind.TEXT) {
            requestFocusOnTextBlock(targetIdx, 0)
        } else {
            val newTxt = EditorBlock(nextBlockId("txt"), EditorBlockKind.TEXT, "")
            blocks.add(targetIdx, newTxt)
            emit(onValueChange, normalizeSlots = true)
            val newIdx = blocks.indexOfFirst { it.id == newTxt.id }
            if (newIdx >= 0) requestFocusOnTextBlock(newIdx, 0)
        }
    }
}

@Composable
fun rememberVisualBlockEditorController(value: String): VisualBlockEditorController {
    val controller = remember { VisualBlockEditorController(value) }
    LaunchedEffect(value) {
        controller.syncFromExternal(value)
    }
    return controller
}

/**
 * Full WYSIWYG block editor matching the web app experience:
 * - Zero raw [[TABLE ...]], [[MATCHING]], {{IMG:...}}, or $$...$$ code shown to regular users
 * - Guaranteed editable text lines before, between, and after every visual block
 * - Clean, non-wrapping icon buttons on every block (↑ move up, ↓ move down, edit, delete)
 * - Tap any table, matching card, or formula card to edit it visually
 * - Optional </> toggle to inspect raw markup for power users
 */
@Composable
fun VisualBlockRichEditor(
    value: String,
    onValueChange: (String) -> Unit,
    controller: VisualBlockEditorController,
    placeholder: String,
    isLtr: Boolean = false,
    minHeightDp: Int = 120,
    baseUrl: String = "",
    matchingData: MatchingBlockData? = null,
    onOpenFormulaStudio: (initialLatex: String, editingBlockId: String?) -> Unit,
    onEditTableBlock: (blockId: String, match: InlineTableMatch) -> Unit,
    onEditMatchingBlock: () -> Unit,
    onDeleteMatchingBlock: () -> Unit,
    modifier: Modifier = Modifier
) {
    var showRawCode by remember { mutableStateOf(false) }
    val dir = if (isLtr) LayoutDirection.Ltr else LayoutDirection.Rtl
    val textDir = if (isLtr) TextDirection.Ltr else TextDirection.Rtl

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        // Formatting & Undo/Redo Toolbar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            VisualEditorToolBtn(Icons.Rounded.FormatBold, "بولد") {
                controller.wrapActiveSelection("**", "**", "متن", onValueChange)
            }
            VisualEditorToolBtn(Icons.Rounded.FormatUnderlined, "زیرخط") {
                controller.wrapActiveSelection("__", "__", "متن", onValueChange)
            }
            VisualEditorToolBtn(Icons.AutoMirrored.Rounded.FormatListBulleted, "لیست نقطه‌ای") {
                controller.insertAtCursor("\n• مورد ۱\n• مورد ۲\n• مورد ۳", onValueChange)
            }
            VisualEditorToolBtn(Icons.Rounded.FormatListNumbered, "لیست شمارشی") {
                val block = if (isLtr) "\n1. First\n2. Second\n3. Third" else "\n۱. مورد اول\n۲. مورد دوم\n۳. مورد سوم"
                controller.insertAtCursor(block, onValueChange)
            }
            VisualEditorToolBtn(Icons.Rounded.Functions, "فرمول ریاضی") {
                onOpenFormulaStudio("", null)
            }
            VisualEditorToolBtn(Icons.AutoMirrored.Rounded.Undo, "آندو", enabled = controller.canUndo) {
                controller.undo(onValueChange)
            }
            VisualEditorToolBtn(Icons.AutoMirrored.Rounded.Redo, "ردو", enabled = controller.canRedo) {
                controller.redo(onValueChange)
            }
            VisualEditorToolBtn(
                Icons.Rounded.Code,
                if (showRawCode) "بازگشت به حالت دیداری" else "نمایش کد خام",
                active = showRawCode
            ) { showRawCode = !showRawCode }
        }

        if (showRawCode) {
            CompositionLocalProvider(LocalLayoutDirection provides dir) {
                OutlinedTextField(
                    value = value,
                    onValueChange = { onValueChange(it) },
                    label = { Text(if (isLtr) "کد خام (LTR)" else "کد خام متن سوال") },
                    minLines = 4,
                    shape = RoundedCornerShape(14.dp),
                    textStyle = TextStyle(fontFamily = FontFamily.Monospace, fontSize = 12.sp, textDirection = textDir),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        } else {
            // Single seamless bordered WYSIWYG canvas containing text slots + visual cards
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.2.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.55f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = minHeightDp.dp)
            ) {
                val blocksSnapshot = controller.blocks.toList()
                val hasVisualBlocks = blocksSnapshot.any { it.kind != EditorBlockKind.TEXT }
                var tableCounter = 0

                CompositionLocalProvider(LocalLayoutDirection provides dir) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        blocksSnapshot.forEachIndexed { idx, block ->
                            when (block.kind) {
                                EditorBlockKind.TEXT -> {
                                    val slotPlaceholder = when {
                                        !hasVisualBlocks -> placeholder
                                        idx == 0 -> if (isLtr) "Write text above..." else "متن قبل از جدول/فرمول (اختیاری)..."
                                        idx == blocksSnapshot.lastIndex -> if (isLtr) "Write text below..." else "متن بعد از جدول/فرمول (اختیاری)..."
                                        else -> if (isLtr) "Text between blocks..." else "متن بین دو بخش..."
                                    }
                                    VisualTextSlotField(
                                        block = block,
                                        index = idx,
                                        placeholder = slotPlaceholder,
                                        isLtr = isLtr,
                                        isFocusedTarget = controller.focusRequestBlockId == block.id,
                                        requestedCursor = controller.focusRequestCursor,
                                        onConsumeFocus = { controller.consumeFocusRequest() },
                                        minHeightDp = if (!hasVisualBlocks) (minHeightDp - 20).coerceAtLeast(80) else 28,
                                        baseUrl = baseUrl,
                                        onFocused = { st, en -> controller.onTextFocused(idx, st, en) },
                                        onChanged = { nextTxt, st, en, textChanged ->
                                            controller.updateTextBlock(idx, nextTxt, st, en, textChanged, onValueChange)
                                        }
                                    )
                                }

                                EditorBlockKind.TABLE -> {
                                    tableCounter += 1
                                    val tableMatch = remember(block.raw) { findInlineTableTokens(block.raw).firstOrNull() }
                                    val canUp = canMoveBlock(blocksSnapshot, idx, -1)
                                    val canDown = canMoveBlock(blocksSnapshot, idx, +1)
                                    VisualEditorCardShell(
                                        icon = Icons.Rounded.GridOn,
                                        label = "جدول ${toPersianDigits("$tableCounter")}",
                                        accent = EduColors.PrimaryBlue,
                                        bg = EduColors.PrimaryBlue.copy(alpha = 0.05f),
                                        border = EduColors.PrimaryBlue.copy(alpha = 0.42f),
                                        canMoveUp = canUp,
                                        canMoveDown = canDown,
                                        onMoveUp = { controller.moveVisualBlock(block.id, -1, onValueChange) },
                                        onMoveDown = { controller.moveVisualBlock(block.id, +1, onValueChange) },
                                        onEdit = {
                                            if (tableMatch != null) onEditTableBlock(block.id, tableMatch)
                                        },
                                        onDelete = { controller.deleteBlock(block.id, onValueChange) },
                                        onClickBody = {
                                            if (tableMatch != null) onEditTableBlock(block.id, tableMatch)
                                        }
                                    ) {
                                        if (tableMatch != null) {
                                            NativeInlineTableView(
                                                table = tableMatch.parsed,
                                                baseUrl = baseUrl,
                                                fontSize = 10.5.sp
                                            )
                                        } else {
                                            Text("برای تنظیم جدول ضربه بزنید", fontSize = 11.sp, color = EduColors.PrimaryBlue)
                                        }
                                    }
                                }

                                EditorBlockKind.MATCHING -> {
                                    val canUp = canMoveBlock(blocksSnapshot, idx, -1)
                                    val canDown = canMoveBlock(blocksSnapshot, idx, +1)
                                    val rowCount = matchingData?.pairs?.size ?: 0
                                    VisualEditorCardShell(
                                        icon = Icons.Rounded.SwapHoriz,
                                        label = if (rowCount > 0) "وصل‌کردنی (${toPersianDigits("$rowCount")})" else "جدول وصل‌کردنی",
                                        accent = Color(0xFF0F766E),
                                        bg = Color(0xFFF0FDFA),
                                        border = Color(0xFF5EEAD4),
                                        canMoveUp = canUp,
                                        canMoveDown = canDown,
                                        onMoveUp = { controller.moveVisualBlock(block.id, -1, onValueChange) },
                                        onMoveDown = { controller.moveVisualBlock(block.id, +1, onValueChange) },
                                        onEdit = onEditMatchingBlock,
                                        onDelete = {
                                            controller.deleteBlock(block.id, onValueChange)
                                            onDeleteMatchingBlock()
                                        },
                                        onClickBody = onEditMatchingBlock
                                    ) {
                                        if (matchingData != null && matchingData.pairs.isNotEmpty()) {
                                            MatchingCardMiniTable(matchingData)
                                        } else {
                                            Text(
                                                "برای ساخت ستون‌های وصل‌کردنی اینجا ضربه بزنید",
                                                fontSize = 11.sp,
                                                color = Color(0xFF0F766E)
                                            )
                                        }
                                    }
                                }

                                EditorBlockKind.IMAGE -> {
                                    val canUp = canMoveBlock(blocksSnapshot, idx, -1)
                                    val canDown = canMoveBlock(blocksSnapshot, idx, +1)
                                    val imgMatch = remember(block.raw) { BLOCK_IMG_PARSE_REGEX.matchEntire(block.raw.trim()) }
                                    val imgW = imgMatch?.groupValues?.getOrNull(1)?.toIntOrNull()?.coerceIn(40, 520) ?: 160
                                    val imgSrc = imgMatch?.groupValues?.getOrNull(2).orEmpty()
                                    VisualEditorCardShell(
                                        icon = Icons.Rounded.Image,
                                        label = "تصویر (${toPersianDigits("$imgW")}px)",
                                        accent = Color(0xFF7C3AED),
                                        bg = Color(0xFFF5F3FF),
                                        border = Color(0xFFC4B5FD),
                                        canMoveUp = canUp,
                                        canMoveDown = canDown,
                                        onMoveUp = { controller.moveVisualBlock(block.id, -1, onValueChange) },
                                        onMoveDown = { controller.moveVisualBlock(block.id, +1, onValueChange) },
                                        onEdit = null,
                                        onDelete = { controller.deleteBlock(block.id, onValueChange) },
                                        onClickBody = null
                                    ) {
                                        Box(
                                            modifier = Modifier.fillMaxWidth(),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            NetworkImageBox(
                                                src = ApiConfig.resolveMediaUrl(baseUrl, imgSrc),
                                                contentScale = ContentScale.Fit,
                                                placeholderColor = Color(0xFFEDE9FE),
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .heightIn(min = 56.dp, max = 160.dp)
                                                    .clip(RoundedCornerShape(8.dp))
                                            )
                                        }
                                    }
                                }

                                EditorBlockKind.FORMULA -> {
                                    val canUp = canMoveBlock(blocksSnapshot, idx, -1)
                                    val canDown = canMoveBlock(blocksSnapshot, idx, +1)
                                    val rawTrim = block.raw.trim()
                                    val cleanLatex = when {
                                        rawTrim.startsWith("\$\$") && rawTrim.endsWith("\$\$") && rawTrim.length > 4 ->
                                            rawTrim.removePrefix("\$\$").removeSuffix("\$\$").trim()
                                        rawTrim.startsWith("$") && rawTrim.endsWith("$") && rawTrim.length > 2 ->
                                            rawTrim.removePrefix("$").removeSuffix("$").trim()
                                        else -> rawTrim
                                    }
                                    VisualEditorCardShell(
                                        icon = Icons.Rounded.Functions,
                                        label = "فرمول ریاضی",
                                        accent = Color(0xFF0369A1),
                                        bg = Color(0xFFF0F9FF),
                                        border = Color(0xFF7DD3FC),
                                        canMoveUp = canUp,
                                        canMoveDown = canDown,
                                        onMoveUp = { controller.moveVisualBlock(block.id, -1, onValueChange) },
                                        onMoveDown = { controller.moveVisualBlock(block.id, +1, onValueChange) },
                                        onEdit = { onOpenFormulaStudio(cleanLatex, block.id) },
                                        onDelete = { controller.deleteBlock(block.id, onValueChange) },
                                        onClickBody = { onOpenFormulaStudio(cleanLatex, block.id) }
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .background(Color.White, RoundedCornerShape(8.dp))
                                                .padding(horizontal = 8.dp, vertical = 6.dp),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            LatexFormulaView(
                                                latex = cleanLatex,
                                                color = Color(0xFF0F172A),
                                                fontSize = 15.sp,
                                                displayMode = true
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
    }
}

private fun canMoveBlock(blocks: List<EditorBlock>, idx: Int, direction: Int): Boolean {
    return if (direction < 0) {
        (0 until idx).any { p -> blocks[p].kind != EditorBlockKind.TEXT || blocks[p].raw.isNotBlank() }
    } else {
        ((idx + 1) until blocks.size).any { n -> blocks[n].kind != EditorBlockKind.TEXT || blocks[n].raw.isNotBlank() }
    }
}

@Composable
private fun VisualTextSlotField(
    block: EditorBlock,
    index: Int,
    placeholder: String,
    isLtr: Boolean,
    isFocusedTarget: Boolean,
    requestedCursor: Int?,
    onConsumeFocus: () -> Unit,
    minHeightDp: Int,
    baseUrl: String,
    onFocused: (Int, Int) -> Unit,
    onChanged: (text: String, selStart: Int, selEnd: Int, textChanged: Boolean) -> Unit
) {
    val focusRequester = remember(block.id) { FocusRequester() }
    var tfv by remember(block.id) { mutableStateOf(TextFieldValue(block.raw, TextRange(block.raw.length))) }
    var hasFocus by remember(block.id) { mutableStateOf(false) }

    if (tfv.text != block.raw) {
        val nextCur = (requestedCursor ?: tfv.selection.end).coerceIn(0, block.raw.length)
        tfv = TextFieldValue(block.raw, TextRange(nextCur))
    }

    LaunchedEffect(isFocusedTarget, requestedCursor) {
        if (isFocusedTarget) {
            val pos = (requestedCursor ?: tfv.text.length).coerceIn(0, tfv.text.length)
            tfv = tfv.copy(selection = TextRange(pos))
            runCatching { focusRequester.requestFocus() }
            onConsumeFocus()
        }
    }

    val isEmptySlot = tfv.text.isEmpty()
    val hasInlineMathOrBold = !hasFocus && (
        tfv.text.contains("$") || tfv.text.contains("**") || tfv.text.contains("__")
        )

    Column(modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = minHeightDp.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(
                    when {
                        hasFocus -> EduColors.PrimaryBlue.copy(alpha = 0.04f)
                        isEmptySlot -> Color(0xFFF8FAFC)
                        else -> Color.Transparent
                    }
                )
                .then(
                    if (isEmptySlot && !hasFocus) {
                        Modifier.border(0.7.dp, Color(0xFFCBD5E1), RoundedCornerShape(8.dp))
                    } else Modifier
                )
                .padding(horizontal = 8.dp, vertical = if (isEmptySlot) 5.dp else 4.dp)
        ) {
            if (isEmptySlot) {
                Text(
                    text = placeholder,
                    fontSize = 12.sp,
                    color = Color(0xFF94A3B8),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            BasicTextField(
                value = tfv,
                onValueChange = { updated ->
                    val changed = updated.text != tfv.text
                    tfv = updated
                    onChanged(updated.text, updated.selection.min, updated.selection.max, changed)
                },
                textStyle = TextStyle(
                    color = MaterialTheme.colorScheme.onSurface,
                    fontSize = if (isLtr) 13.5.sp else 14.5.sp,
                    lineHeight = if (isLtr) 19.sp else 22.sp,
                    fontFamily = if (isLtr) FontFamily.Monospace else FontFamily.Default,
                    textDirection = if (isLtr) TextDirection.Ltr else TextDirection.Rtl
                ),
                cursorBrush = SolidColor(EduColors.PrimaryBlue),
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester)
                    .onFocusChanged { st ->
                        hasFocus = st.isFocused
                        if (st.isFocused) {
                            onFocused(tfv.selection.min, tfv.selection.max)
                        }
                    }
            )
        }
        // Subtle inline rendered preview when user has inline **bold**, __underline__, or $formula$ inside a text line
        AnimatedVisibility(visible = hasInlineMathOrBold) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 2.dp, start = 4.dp, end = 4.dp)
                    .background(Color(0xFFF8FAFC), RoundedCornerShape(6.dp))
                    .padding(horizontal = 6.dp, vertical = 3.dp)
            ) {
                RichFormattedText(
                    text = tfv.text,
                    baseUrl = baseUrl,
                    fontSize = 12.sp,
                    color = Color(0xFF1E293B)
                )
            }
        }
    }
}

@Composable
private fun VisualEditorCardShell(
    icon: ImageVector,
    label: String,
    accent: Color,
    bg: Color,
    border: Color,
    canMoveUp: Boolean,
    canMoveDown: Boolean,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
    onEdit: (() -> Unit)?,
    onDelete: () -> Unit,
    onClickBody: (() -> Unit)?,
    content: @Composable () -> Unit
) {
    // Always keep card chrome in RTL so Persian labels/buttons never jump strangely inside English fields
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = bg,
            border = BorderStroke(1.dp, border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                // Single non-wrapping compact header row with crisp icon actions
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(15.dp))
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = accent,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    CompactCardIconBtn(
                        icon = Icons.Rounded.ArrowUpward,
                        desc = "انتقال به بالا",
                        tint = accent,
                        enabled = canMoveUp,
                        onClick = onMoveUp
                    )
                    CompactCardIconBtn(
                        icon = Icons.Rounded.ArrowDownward,
                        desc = "انتقال به پایین",
                        tint = accent,
                        enabled = canMoveDown,
                        onClick = onMoveDown
                    )
                    if (onEdit != null) {
                        CompactCardIconBtn(
                            icon = Icons.Rounded.Edit,
                            desc = "ویرایش",
                            tint = accent,
                            enabled = true,
                            onClick = onEdit
                        )
                    }
                    CompactCardIconBtn(
                        icon = Icons.Rounded.DeleteOutline,
                        desc = "حذف",
                        tint = EduColors.Terracotta,
                        enabled = true,
                        onClick = onDelete
                    )
                }
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .then(if (onClickBody != null) Modifier.clickable { onClickBody() } else Modifier)
                ) {
                    content()
                }
            }
        }
    }
}

@Composable
private fun CompactCardIconBtn(
    icon: ImageVector,
    desc: String,
    tint: Color,
    enabled: Boolean,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(7.dp),
        color = if (enabled) Color.White else Color.White.copy(alpha = 0.45f),
        border = BorderStroke(0.7.dp, if (enabled) tint.copy(alpha = 0.35f) else Color(0xFFCBD5E1)),
        modifier = Modifier.size(28.dp)
    ) {
        IconButton(
            onClick = onClick,
            enabled = enabled,
            modifier = Modifier.size(28.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = desc,
                tint = if (enabled) tint else Color(0xFF94A3B8),
                modifier = Modifier.size(15.dp)
            )
        }
    }
}

@Composable
private fun VisualEditorToolBtn(
    icon: ImageVector,
    desc: String,
    active: Boolean = false,
    enabled: Boolean = true,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(9.dp),
        color = if (active) EduColors.PrimaryBlue.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(
            0.9.dp,
            if (active) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outline.copy(alpha = 0.4f)
        ),
        modifier = Modifier.size(32.dp)
    ) {
        IconButton(onClick = onClick, enabled = enabled, modifier = Modifier.size(32.dp)) {
            Icon(
                imageVector = icon,
                contentDescription = desc,
                tint = when {
                    !enabled -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.35f)
                    active -> EduColors.PrimaryBlue
                    else -> MaterialTheme.colorScheme.onSurface
                },
                modifier = Modifier.size(17.dp)
            )
        }
    }
}

@Composable
private fun MatchingCardMiniTable(data: MatchingBlockData) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = Color.White,
        border = BorderStroke(0.8.dp, Color(0xFFCBD5E1)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFFF8FAFC))
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    data.leftTitle.ifBlank { "ستون الف" },
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(Modifier.width(20.dp))
                Text(
                    data.rightTitle.ifBlank { "ستون ب" },
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
            }
            data.pairs.take(8).forEach { p ->
                HorizontalDivider(color = Color(0xFFE2E8F0), thickness = 0.7.dp)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(p.left.ifBlank { "—" }, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                    Text(" ● ┄ ● ", fontSize = 10.sp, color = Color(0xFF0F766E))
                    Text(p.right.ifBlank { "—" }, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                }
            }
        }
    }
}
