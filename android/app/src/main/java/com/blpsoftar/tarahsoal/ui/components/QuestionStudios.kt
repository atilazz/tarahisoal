package com.blpsoftar.tarahsoal.ui.components

import android.graphics.Bitmap
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Color as AndroidColor
import android.graphics.Paint as AndroidPaint
import android.graphics.Path as AndroidPath
import android.graphics.Typeface
import android.util.Base64
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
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
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.data.QuestionTable
import com.blpsoftar.tarahsoal.data.toPersianDigits
import java.io.ByteArrayOutputStream
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sin

private val StudioTeal = Color(0xFF0D9488)
private val StudioTealSoft = Color(0xFFF0FDFA)
private val StudioTealBorder = Color(0xFF99F6E4)
private val StudioInk = Color(0xFF0F172A)
private val StudioMuted = Color(0xFF64748B)
private val StudioGrid = Color(0xFFE2E8F0)
private val StudioBlue = Color(0xFF1D4ED8)
private val StudioRed = Color(0xFFDC2626)

// =====================================================================
// INLINE [[TABLE ...]] PARSING & SERIALIZATION HELPERS
// =====================================================================

data class InlineTableMatch(
    val fullToken: String,
    val start: Int,
    val end: Int,
    val parsed: ParsedInlineTable,
    val cellAlign: String
)

private val STUDIO_TABLE_REGEX = Regex("\\[\\[TABLE(?:\\s+([^\\]|]*))?\\|([\\s\\S]*?)\\]\\]")

fun findInlineTableTokens(text: String): List<InlineTableMatch> {
    if (text.isBlank() || !text.contains("[[TABLE")) return emptyList()
    return STUDIO_TABLE_REGEX.findAll(text).map { m ->
        val meta = m.groupValues[1]
        val body = m.groupValues[2]
        var cellAlign = "center"
        meta.trim().split(Regex("\\s+")).forEach { part ->
            val kv = part.split("=", limit = 2)
            if (kv.size == 2 && kv[0].lowercase() == "ca") {
                cellAlign = kv[1].lowercase()
            }
        }
        InlineTableMatch(
            fullToken = m.value,
            start = m.range.first,
            end = m.range.last + 1,
            parsed = parseInlineTableToken(meta, body),
            cellAlign = cellAlign
        )
    }.toList()
}

fun serializeInlineTableToken(table: ParsedInlineTable, cellAlign: String = "center"): String {
    val dir = if (table.isLtr) "ltr" else "rtl"
    val hdr = if (table.headerRow) "1" else "0"
    val ob = if (table.outerBorder) "1" else "0"
    val ib = if (table.innerBorder) "1" else "0"
    val meta = "w=${table.widthPercent.coerceIn(35, 100)} align=${table.align} ca=$cellAlign hdr=$hdr dir=$dir ob=$ob ib=$ib"
    val body = table.rows.joinToString("||") { row ->
        row.joinToString("|") { cell -> cell.replace("\n", " ").replace("|", "/").trim() }
    }
    return "[[TABLE $meta|$body]]"
}

// =====================================================================
// 1. FULL VISUAL TABLE EDITOR (matches website screenshot image_24577a70.png)
// =====================================================================

@Composable
fun VisualTableEditorDialog(
    initialTable: ParsedInlineTable? = null,
    initialCellAlign: String = "center",
    title: String = "ساخت و درج جدول بردردار",
    baseUrl: String = "",
    onRequestImageCrop: (((String) -> Unit) -> Unit)? = null,
    onDismiss: () -> Unit,
    onConfirm: (ParsedInlineTable, String, QuestionTable) -> Unit
) {
    val clipboard = LocalClipboardManager.current
    val initRows = remember(initialTable) {
        if (initialTable != null && initialTable.rows.isNotEmpty()) {
            val cols = initialTable.rows.maxOf { it.size }.coerceIn(1, 8)
            initialTable.rows.map { r -> List(cols) { ci -> r.getOrElse(ci) { "" } } }
        } else {
            listOf(
                listOf("ستون ۱", "ستون ۲", "ستون ۳"),
                listOf("", "", ""),
                listOf("", "", "")
            )
        }
    }

    var rowCount by remember { mutableIntStateOf(initRows.size) }
    var colCount by remember { mutableIntStateOf(initRows.firstOrNull()?.size ?: 3) }
    var cells by remember { mutableStateOf(initRows) }
    var widthPercent by remember { mutableIntStateOf(initialTable?.widthPercent ?: 100) }
    var tableAlign by remember { mutableStateOf(initialTable?.align ?: "center") }
    var cellAlign by remember { mutableStateOf(initialCellAlign.ifBlank { "center" }) }
    var headerRow by remember { mutableStateOf(initialTable?.headerRow ?: true) }
    var outerBorder by remember { mutableStateOf(initialTable?.outerBorder ?: true) }
    var innerBorder by remember { mutableStateOf(initialTable?.innerBorder ?: true) }
    var isLtr by remember { mutableStateOf(initialTable?.isLtr ?: false) }
    var activeR by remember { mutableIntStateOf(0) }
    var activeC by remember { mutableIntStateOf(0) }
    var copiedMsg by remember { mutableStateOf(false) }

    fun resize(nr: Int, nc: Int) {
        val rr = nr.coerceIn(1, 10)
        val cc = nc.coerceIn(1, 8)
        rowCount = rr
        colCount = cc
        cells = List(rr) { r ->
            List(cc) { c ->
                cells.getOrNull(r)?.getOrNull(c) ?: if (r == 0 && headerRow) "ستون ${toPersianDigits("${c + 1}")}" else ""
            }
        }
        if (activeR >= rr) activeR = rr - 1
        if (activeC >= cc) activeC = cc - 1
    }

    fun updateCell(r: Int, c: Int, value: String) {
        cells = cells.mapIndexed { ri, row ->
            if (ri == r) row.mapIndexed { ci, cell -> if (ci == c) value else cell } else row
        }
    }

    fun wrapActiveCell(prefix: String, suffix: String) {
        val cur = cells.getOrNull(activeR)?.getOrNull(activeC).orEmpty()
        updateCell(activeR, activeC, if (cur.isBlank()) "${prefix}متن${suffix}" else "$prefix$cur$suffix")
    }

    fun buildParsed(): ParsedInlineTable = ParsedInlineTable(
        widthPercent = widthPercent,
        align = tableAlign,
        headerRow = headerRow,
        isLtr = isLtr,
        outerBorder = outerBorder,
        innerBorder = innerBorder,
        rows = cells
    )

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 18.dp),
            shape = RoundedCornerShape(22.dp),
            color = Color.White,
            shadowElevation = 12.dp
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(StudioTeal),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.TableChart, null, tint = Color.White, modifier = Modifier.size(20.dp))
                        }
                        Column {
                            Text(title, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = StudioInk)
                            Text("پشتیبانی از بولد/زیرخط، فرمول ($...$) و حاشیه بیرونی/داخلی", fontSize = 11.sp, color = StudioMuted)
                        }
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(Icons.Rounded.Close, null, tint = StudioInk)
                    }
                }

                // Dimension & width controls
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StepperPill("سطرها", rowCount, onDec = { resize(rowCount - 1, colCount) }, onInc = { resize(rowCount + 1, colCount) })
                    StepperPill("ستون‌ها", colCount, onDec = { resize(rowCount, colCount - 1) }, onInc = { resize(rowCount, colCount + 1) })
                }

                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("عرض:", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                    listOf(100 to "۱۰۰٪", 75 to "۷۵٪", 50 to "۵۰٪", 35 to "۳۵٪").forEach { (w, lbl) ->
                        TealChip(lbl, widthPercent == w) { widthPercent = w }
                    }
                    Spacer(Modifier.width(4.dp))
                    Text("جایگاه:", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                    listOf("center" to "وسط", "right" to "راست", "left" to "چپ").forEach { (a, lbl) ->
                        TealChip(lbl, tableAlign == a) { tableAlign = a }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("متن سلول:", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                    listOf("right" to "راست‌چین", "center" to "وسط‌چین", "left" to "چپ‌چین").forEach { (a, lbl) ->
                        TealChip(lbl, cellAlign == a) { cellAlign = a }
                    }
                }

                // Checkboxes + Direction + Reverse/Clear
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), verticalAlignment = Alignment.CenterVertically) {
                        StudioCheck("سرستون", headerRow) { headerRow = it }
                        StudioCheck("حاشیه بیرونی", outerBorder) { outerBorder = it }
                        StudioCheck("حاشیه داخلی", innerBorder) { innerBorder = it }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("جهت:", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                        TealChip("راست‌چین (فارسی)", !isLtr) { isLtr = false }
                        TealChip("چپ‌چین (انگلیسی)", isLtr) { isLtr = true }
                        OutlinedButton(
                            onClick = { cells = cells.map { it.reversed() } },
                            shape = RoundedCornerShape(8.dp),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                            modifier = Modifier.height(30.dp)
                        ) {
                            Icon(Icons.Rounded.SwapHoriz, null, modifier = Modifier.size(14.dp), tint = StudioInk)
                            Spacer(Modifier.width(4.dp))
                            Text("برعکس", fontSize = 10.sp, color = StudioInk)
                        }
                        TextButton(
                            onClick = { cells = List(rowCount) { List(colCount) { "" } } },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                            modifier = Modifier.height(30.dp)
                        ) {
                            Text("خالی کردن", fontSize = 10.sp, color = StudioRed)
                        }
                    }
                }

                // Active cell formatting toolbar
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = StudioTealSoft,
                    border = BorderStroke(1.dp, StudioTealBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            TealActionBtn("B بولد") { wrapActiveCell("**", "**") }
                            TealActionBtn("U زیرخط") { wrapActiveCell("__", "__") }
                            TealActionBtn("Σ فرمول") { wrapActiveCell("$", "$") }
                            if (onRequestImageCrop != null) {
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = Color.White,
                                    border = BorderStroke(1.dp, StudioTealBorder),
                                    modifier = Modifier.clickable {
                                        val rr = activeR
                                        val cc = activeC
                                        onRequestImageCrop { dataUrl ->
                                            val cur = cells.getOrNull(rr)?.getOrNull(cc).orEmpty().trim()
                                            val tok = "{{IMG:110:$dataUrl}}"
                                            updateCell(rr, cc, if (cur.isEmpty()) tok else "$cur $tok")
                                        }
                                    }
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)
                                    ) {
                                        Icon(Icons.Rounded.Image, null, tint = StudioTeal, modifier = Modifier.size(14.dp))
                                        Text("تصویر در سلول", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                                    }
                                }
                            }
                            Text(
                                text = "${toPersianDigits("$rowCount")}×${toPersianDigits("$colCount")} • عرض ${toPersianDigits("$widthPercent")}٪ • سلول (${toPersianDigits("${activeR + 1}")}, ${toPersianDigits("${activeC + 1}")})",
                                fontSize = 10.sp,
                                color = StudioTeal,
                                fontWeight = FontWeight.Bold
                            )
                        }

                        // Active cell editor input for comfortable typing on mobile
                        val activeValue = cells.getOrNull(activeR)?.getOrNull(activeC).orEmpty()
                        CompositionLocalProvider(LocalLayoutDirection provides if (isLtr) LayoutDirection.Ltr else LayoutDirection.Rtl) {
                            OutlinedTextField(
                                value = activeValue,
                                onValueChange = { updateCell(activeR, activeC, it) },
                                label = { Text("محتوای خانه فعال (سطر ${toPersianDigits("${activeR + 1}")}، ستون ${toPersianDigits("${activeC + 1}")})", fontSize = 11.sp) },
                                singleLine = false,
                                maxLines = 3,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth().background(Color.White, RoundedCornerShape(10.dp))
                            )
                        }

                        // Interactive Spreadsheet Grid (tap any cell to select & edit!)
                        CompositionLocalProvider(LocalLayoutDirection provides if (isLtr) LayoutDirection.Ltr else LayoutDirection.Rtl) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(Color.White)
                                    .then(if (outerBorder) Modifier.border(1.2.dp, StudioInk) else Modifier)
                            ) {
                                cells.forEachIndexed { r, row ->
                                    val isHdr = headerRow && r == 0
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(if (isHdr) Color(0xFFF1F5F9) else Color.White)
                                    ) {
                                        row.forEachIndexed { c, value ->
                                            val isSel = r == activeR && c == activeC
                                            Box(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .height(38.dp)
                                                    .then(
                                                        when {
                                                            isSel -> Modifier.border(2.dp, StudioTeal).background(StudioTealSoft)
                                                            innerBorder -> Modifier.border(0.6.dp, Color(0xFF94A3B8))
                                                            else -> Modifier
                                                        }
                                                    )
                                                    .clickable { activeR = r; activeC = c }
                                                    .padding(horizontal = 4.dp),
                                                contentAlignment = when (cellAlign) {
                                                    "right" -> Alignment.CenterStart
                                                    "left" -> Alignment.CenterEnd
                                                    else -> Alignment.Center
                                                }
                                            ) {
                                                val cellImgMatch = Regex("\\{\\{IMG:\\d+:([^}]+)\\}\\}").find(value)
                                                if (cellImgMatch != null || value.trim().startsWith("data:image/")) {
                                                    val srcStr = cellImgMatch?.groupValues?.getOrNull(1) ?: value.trim()
                                                    NetworkImageBox(
                                                        src = ApiConfig.resolveMediaUrl(baseUrl, srcStr),
                                                        contentScale = ContentScale.Fit,
                                                        placeholderColor = Color(0xFFF1F5F9),
                                                        modifier = Modifier.height(32.dp).fillMaxWidth().padding(2.dp)
                                                    )
                                                } else {
                                                    Text(
                                                        text = value.ifBlank { if (isSel) "..." else "—" },
                                                        fontSize = 11.sp,
                                                        fontWeight = if (isHdr) FontWeight.Bold else FontWeight.Normal,
                                                        color = if (value.isBlank()) StudioMuted.copy(alpha = 0.6f) else StudioInk,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis,
                                                        textAlign = when (cellAlign) {
                                                            "right" -> TextAlign.Start
                                                            "left" -> TextAlign.End
                                                            else -> TextAlign.Center
                                                        }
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

                // Bottom action row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedButton(
                        onClick = {
                            clipboard.setText(AnnotatedString(serializeInlineTableToken(buildParsed(), cellAlign)))
                            copiedMsg = true
                        },
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                    ) {
                        Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(15.dp), tint = StudioInk)
                        Spacer(Modifier.width(4.dp))
                        Text(if (copiedMsg) "کپی شد" else "کپی", fontSize = 11.sp, color = StudioInk)
                    }
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = onDismiss) { Text("انصراف", color = StudioMuted) }
                    Button(
                        onClick = {
                            val parsed = buildParsed()
                            val structured = QuestionTable.fromMatrix(
                                id = "tbl_${System.currentTimeMillis()}",
                                data = cells,
                                widthPercent = widthPercent,
                                align = tableAlign,
                                direction = if (isLtr) "ltr" else "rtl",
                                headerRow = headerRow,
                                outerBorder = outerBorder,
                                innerBorder = innerBorder
                            )
                            onConfirm(parsed, cellAlign, structured)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = StudioTeal),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Icon(Icons.Rounded.TableChart, null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("درج / ذخیره جدول", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun StepperPill(label: String, count: Int, onDec: () -> Unit, onInc: () -> Unit) {
    Surface(shape = RoundedCornerShape(10.dp), border = BorderStroke(1.dp, StudioTealBorder), color = Color.White) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)) {
            Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
            IconButton(onClick = onDec, modifier = Modifier.size(28.dp)) { Icon(Icons.Rounded.Remove, null, modifier = Modifier.size(15.dp), tint = StudioTeal) }
            Text(toPersianDigits("$count"), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = StudioInk)
            IconButton(onClick = onInc, modifier = Modifier.size(28.dp)) { Icon(Icons.Rounded.Add, null, modifier = Modifier.size(15.dp), tint = StudioTeal) }
        }
    }
}

@Composable
private fun TealChip(label: String, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = { Text(label, fontSize = 10.5.sp, fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium) },
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = StudioTeal,
            selectedLabelColor = Color.White
        ),
        modifier = Modifier.height(30.dp)
    )
}

@Composable
private fun StudioCheck(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { onChange(!checked) }.padding(end = 6.dp)) {
        Checkbox(
            checked = checked,
            onCheckedChange = onChange,
            colors = CheckboxDefaults.colors(checkedColor = StudioTeal),
            modifier = Modifier.size(30.dp)
        )
        Text(label, fontSize = 11.sp, color = StudioInk)
    }
}

@Composable
private fun TealActionBtn(label: String, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = Color.White,
        border = BorderStroke(1.dp, StudioTealBorder),
        modifier = Modifier.clickable { onClick() }
    ) {
        Text(label, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = StudioInk, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
    }
}

// =====================================================================
// 2. VISUAL MATH FORMULA EDITOR (Categorized Palette + Live LaTeX Preview)
// =====================================================================

private fun smartConvertToLatex(rawInput: String): String {
    var s = rawInput.trim()
    if (s.isEmpty()) return ""
    // Strip wrapping $$ or $
    if (s.startsWith("$$") && s.endsWith("$$") && s.length > 4) {
        s = s.substring(2, s.length - 2).trim()
    } else if (s.startsWith("$") && s.endsWith("$") && s.length > 2) {
        s = s.substring(1, s.length - 1).trim()
    }
    // Strip \\[ ... \\] or \\( ... \\)
    s = s.replace("\\[", "").replace("\\]", "").replace("\\(", "").replace("\\)", "")
    // Unicode superscripts & subscripts
    val supMap = mapOf(
        '⁰' to "0", '¹' to "1", '²' to "2", '³' to "3", '⁴' to "4",
        '⁵' to "5", '⁶' to "6", '⁷' to "7", '⁸' to "8", '⁹' to "9",
        '⁺' to "+", '⁻' to "-", 'ⁿ' to "n", 'ˣ' to "x"
    )
    val subMap = mapOf(
        '₀' to "0", '₁' to "1", '₂' to "2", '₃' to "3", '₄' to "4",
        '₅' to "5", '₆' to "6", '₇' to "7", '₈' to "8", '₉' to "9",
        'ₙ' to "n", 'ᵢ' to "i", 'ₓ' to "x", '₊' to "+", '₋' to "-"
    )
    val sb = StringBuilder()
    var i = 0
    while (i < s.length) {
        val c = s[i]
        when {
            supMap.containsKey(c) -> {
                val run = StringBuilder()
                while (i < s.length && supMap.containsKey(s[i])) {
                    run.append(supMap[s[i]])
                    i++
                }
                sb.append("^{").append(run).append("}")
            }
            subMap.containsKey(c) -> {
                val run = StringBuilder()
                while (i < s.length && subMap.containsKey(s[i])) {
                    run.append(subMap[s[i]])
                    i++
                }
                sb.append("_{").append(run).append("}")
            }
            else -> {
                sb.append(c)
                i++
            }
        }
    }
    s = sb.toString()
    // Common unicode math symbols -> LaTeX
    val replacements = listOf(
        "½" to "\\frac{1}{2}",
        "⅓" to "\\frac{1}{3}",
        "⅔" to "\\frac{2}{3}",
        "¼" to "\\frac{1}{4}",
        "¾" to "\\frac{3}{4}",
        "≤" to "\\leq ",
        "≥" to "\\geq ",
        "≠" to "\\neq ",
        "≈" to "\\approx ",
        "±" to "\\pm ",
        "×" to "\\times ",
        "÷" to "\\div ",
        "∞" to "\\infty",
        "π" to "\\pi",
        "α" to "\\alpha",
        "β" to "\\beta",
        "γ" to "\\gamma",
        "θ" to "\\theta",
        "λ" to "\\lambda",
        "Δ" to "\\Delta",
        "∑" to "\\sum",
        "∫" to "\\int",
        "∈" to "\\in ",
        "∉" to "\\notin ",
        "⊂" to "\\subset ",
        "∪" to "\\cup ",
        "∩" to "\\cap ",
        "∅" to "\\emptyset",
        "∀" to "\\forall ",
        "∃" to "\\exists ",
        "⇌" to "\\rightleftharpoons ",
        "↔" to "\\leftrightarrow ",
        "→" to "\\rightarrow ",
        "<=>" to "\\rightleftharpoons ",
        "->" to "\\rightarrow ",
        "°" to "^{\\circ}"
    )
    for ((k, v) in replacements) {
        s = s.replace(k, v)
    }
    // Convert √(...) -> \sqrt{...} and √x -> \sqrt{x}
    s = s.replace(Regex("√\\(([^)]+)\\)")) { "\\sqrt{${it.groupValues[1]}}" }
    s = s.replace(Regex("√([a-zA-Z0-9]+)")) { "\\sqrt{${it.groupValues[1]}}" }
    // Convert simple chemical subscripts like H2O -> H_{2}O when arrow/reaction present
    if (s.contains("\\rightarrow") || s.contains("\\rightleftharpoons")) {
        s = s.replace(Regex("([A-Z][a-z]?)(\\d+)")) { "${it.groupValues[1]}_{${it.groupValues[2]}}" }
    }
    // Collapse multiple spaces
    s = s.replace(Regex("\\s{2,}"), " ").trim()
    return s
}

@Composable
fun MathFormulaEditorDialog(
    initialLatex: String = "",
    onDismiss: () -> Unit,
    onInsert: (String) -> Unit
) {
    var latex by remember { mutableStateOf(initialLatex) }
    var smartPaste by remember { mutableStateOf("") }
    var searchQuery by remember { mutableStateOf("") }
    var blockMode by remember { mutableStateOf(false) }
    var alignMode by remember { mutableStateOf("left") } // left, center, right
    var catIdx by remember { mutableIntStateOf(0) }

    val categories = remember {
        listOf(
            "پرکاربرد" to listOf(
                "کسر a/b" to "\\frac{a}{b}",
                "ریشه √x" to "\\sqrt{x}",
                "ریشه nام" to "\\sqrt[n]{x}",
                "توان x²" to "x^{2}",
                "اندیس xₙ" to "x_{n}",
                "معادله درجه ۲" to "\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}",
                "حد lim" to "\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1",
                "انتگرال معین" to "\\int_{a}^{b} f(x)\\,dx",
                "مشتق d/dx" to "\\frac{d}{dx}\\left(f(x)\\right)",
                "مجموع ∑" to "\\sum_{i=1}^{n} a_i",
                "ماتریس ۲×۲" to "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}",
                "دستگاه معادله" to "\\begin{cases} x + y = 5 \\\\ 2x - y = 1 \\end{cases}",
                "±" to "\\pm",
                "≥" to "\\geq",
                "≤" to "\\leq",
                "≠" to "\\neq",
                "π" to "\\pi",
                "∞" to "\\infty"
            ),
            "پایه" to listOf(
                "کسر" to "\\frac{a}{b}",
                "عدد مخلوط" to "2\\frac{1}{3}",
                "توان" to "x^{n}",
                "اندیس" to "a_{n}",
                "رادیکال" to "\\sqrt{x}",
                "ریشه سوم" to "\\sqrt[3]{x}",
                "قدر مطلق" to "|x|",
                "درصد" to "\\%",
                "ضرب ×" to "\\times",
                "تقسیم ÷" to "\\div",
                "نقطه ضرب ·" to "\\cdot",
                "تقریباً ≈" to "\\approx",
                "∈" to "\\in",
                "∉" to "\\notin",
                "∪" to "\\cup",
                "∩" to "\\cap",
                "⊂" to "\\subset",
                "∅" to "\\emptyset"
            ),
            "حسابان" to listOf(
                "حد" to "\\lim_{x \\to a} f(x)",
                "حد در بی‌نهایت" to "\\lim_{x \\to +\\infty} \\frac{1}{x} = 0",
                "مشتق اول" to "f'(x) = \\frac{dy}{dx}",
                "مشتق دوم" to "f''(x) = \\frac{d^2y}{dx^2}",
                "مشتق جزئی" to "\\frac{\\partial f}{\\partial x}",
                "انتگرال نامعین" to "\\int f(x)\\,dx",
                "انتگرال معین" to "\\int_{a}^{b} f(x)\\,dx",
                "مجموع سیگما" to "\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}",
                "حاصل‌ضرب" to "\\prod_{i=1}^{n} x_i",
                "لگاریتم" to "\\log_{a}(x)",
                "لگاریتم طبیعی" to "\\ln(x)",
                "نمایی eˣ" to "e^{x}"
            ),
            "بردار و فیزیک" to listOf(
                "بردار v⃗" to "\\vec{v}",
                "بردار نیرو" to "\\vec{F} = m\\vec{a}",
                "بردار AB" to "\\overrightarrow{AB}",
                "اندازه بردار" to "\\|\\vec{v}\\|",
                "بردار واحد î" to "\\hat{i}",
                "ضرب داخلی" to "\\vec{a} \\cdot \\vec{b}",
                "ضرب خارجی" to "\\vec{a} \\times \\vec{b}",
                "قانون اهم" to "V = R \\cdot I",
                "انرژی جنبشی" to "K = \\frac{1}{2}mv^2",
                "شتاب جاذبه" to "g = 9.8\\,\\frac{m}{s^2}",
                "تغییرات Δx" to "\\Delta x",
                "درجه °" to "^{\\circ}",
                "امگا Ω" to "\\Omega",
                "آلفا/بتا/تتا" to "\\alpha, \\beta, \\theta"
            ),
            "جبر و هندسه" to listOf(
                "فیثاغورس" to "a^2 + b^2 = c^2",
                "سهمی" to "y = ax^2 + bx + c",
                "معادله خط" to "y = mx + b",
                "دلتا Δ" to "\\Delta = b^2 - 4ac",
                "ترکیب" to "\\binom{n}{k}",
                "فاکتوریل" to "n!",
                "ماتریس ۲×۲" to "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}",
                "دترمینان" to "\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}",
                "دستگاه معادله" to "\\begin{cases} ax + by = c \\\\ dx + ey = f \\end{cases}",
                "سینوس" to "\\sin(\\theta)",
                "کسینوس" to "\\cos(\\theta)",
                "تانژانت" to "\\tan(\\theta)",
                "مثلث ABC" to "\\triangle ABC",
                "زاویه ∠" to "\\angle ABC",
                "عمود ⊥" to "\\perp",
                "موازی ∥" to "\\parallel"
            ),
            "واکنش شیمیایی" to listOf(
                "آب" to "2H_{2} + O_{2} \\rightarrow 2H_{2}O",
                "خنثی‌سازی" to "HCl + NaOH \\rightarrow NaCl + H_{2}O",
                "تعادلی ⇌" to "N_{2} + 3H_{2} \\rightleftharpoons 2NH_{3}",
                "سوختن متان" to "CH_{4} + 2O_{2} \\rightarrow CO_{2} + 2H_{2}O",
                "یونیزاسیون آب" to "H_{2}O \\rightarrow H^{+} + OH^{-}",
                "pH" to "pH = -\\log[H^{+}]",
                "کربنات کلسیم" to "CaCO_{3} \\xrightarrow{\\Delta} CaO + CO_{2}\\uparrow",
                "فلش واکنش" to "\\rightarrow",
                "فلش گرما" to "\\xrightarrow{\\Delta}",
                "رسوب ↓" to "\\downarrow",
                "گاز ↑" to "\\uparrow",
                "یون SO₄²⁻" to "SO_{4}^{2-}"
            )
        )
    }

    val displayedSymbols = remember(catIdx, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) {
            categories[catIdx].second
        } else {
            categories.flatMap { it.second }
                .distinctBy { it.first + it.second }
                .filter { (lbl, code) ->
                    lbl.lowercase().contains(q) || code.lowercase().contains(q)
                }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 18.dp),
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            shadowElevation = 14.dp
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(11.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Top
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            "افزودن فرمول ریاضی، فیزیک، حسابان و واکنش شیمیایی",
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                            color = StudioInk
                        )
                        Text(
                            "قالب آماده انتخاب کنید، واکنش شیمیایی ساده بنویسید یا از Word / ChatGPT بچسبانید",
                            fontSize = 10.5.sp,
                            color = StudioMuted
                        )
                    }
                    OutlinedButton(
                        onClick = onDismiss,
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier.height(34.dp)
                    ) {
                        Text("بستن", fontSize = 11.5.sp, color = StudioInk)
                    }
                }

                // Category tabs + Search
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    categories.forEachIndexed { idx, (name, _) ->
                        TealChip(name, catIdx == idx && searchQuery.isBlank()) {
                            searchQuery = ""
                            catIdx = idx
                        }
                    }
                }

                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("جستجوی نماد یا واکنش...", fontSize = 11.5.sp) },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                // Quick insert chips (exact web style grid)
                if (displayedSymbols.isEmpty()) {
                    Text("موردی یافت نشد.", fontSize = 11.5.sp, color = StudioMuted, modifier = Modifier.padding(vertical = 4.dp))
                } else {
                    displayedSymbols.chunked(3).forEach { chunk ->
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            chunk.forEach { (label, snippet) ->
                                val replaceAll = snippet.length > 14 && (latex.isBlank() || snippet.contains("=") || snippet.contains("\\begin") || snippet.contains("\\rightarrow"))
                                OutlinedButton(
                                    onClick = {
                                        latex = if (replaceAll) snippet else "$latex $snippet".trim()
                                    },
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(1.dp, StudioTealBorder),
                                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp),
                                    modifier = Modifier.weight(1f).height(36.dp)
                                ) {
                                    Text(
                                        label,
                                        fontSize = 10.5.sp,
                                        color = StudioTeal,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            repeat(3 - chunk.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }

                // Smart Paste Converter Card (matches screenshot 2 teal card!)
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = StudioTealSoft,
                    border = BorderStroke(1.dp, StudioTealBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            "چسباندن هوشمند از Word / MathType / ChatGPT / Unicode",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = StudioTeal
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                OutlinedTextField(
                                    value = smartPaste,
                                    onValueChange = { smartPaste = it },
                                    placeholder = { Text("x² + √(2y) ≤ ½  یا  H₂O -> H⁺ + OH⁻", fontSize = 10.5.sp) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    val converted = smartConvertToLatex(smartPaste)
                                    if (converted.isNotBlank()) latex = converted
                                },
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, StudioTealBorder),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                            ) {
                                Text("تبدیل خودکار", fontSize = 10.5.sp, color = StudioInk, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }

                // Alignment + Block mode row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        TealChip("چپ‌چین", alignMode == "left") { alignMode = "left" }
                        TealChip("وسط‌چین", alignMode == "center") { alignMode = "center" }
                        TealChip("راست‌چین", alignMode == "right") { alignMode = "right" }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        Checkbox(
                            checked = blockMode,
                            onCheckedChange = { blockMode = it }
                        )
                        Text("خط جدا (\$\$)", fontSize = 10.5.sp, color = StudioInk)
                    }
                }

                // LaTeX code input (strictly LTR)
                Text("کد LaTeX فرمول", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = StudioInk)
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                    OutlinedTextField(
                        value = latex,
                        onValueChange = { latex = it },
                        placeholder = { Text("\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", fontSize = 11.5.sp) },
                        textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                        minLines = 2,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                // Live Math Preview Box
                Text("پیش‌نمایش زنده فرمول", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = StudioInk)
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = StudioTealSoft,
                    border = BorderStroke(1.2.dp, StudioTealBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    val previewAlign = when (alignMode) {
                        "right" -> Alignment.CenterEnd
                        "center" -> Alignment.Center
                        else -> Alignment.CenterStart
                    }
                    Box(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 14.dp),
                        contentAlignment = previewAlign
                    ) {
                        if (latex.isBlank()) {
                            Text("پیش‌نمایش فرمول اینجا داده می‌شود", color = StudioMuted, fontSize = 11.5.sp)
                        } else {
                            LatexFormulaView(latex = latex, fontSize = 17.sp, displayMode = blockMode, color = StudioInk)
                        }
                    }
                }

                // Action buttons
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Button(
                        enabled = latex.isNotBlank(),
                        onClick = {
                            val clean = latex.trim()
                            val wrapped = if (blockMode) "\$\$${clean}\$\$" else "\$${clean}\$"
                            onInsert(wrapped)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = StudioTeal),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("درج فرمول در سوال", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                    OutlinedButton(onClick = onDismiss, shape = RoundedCornerShape(10.dp)) {
                        Text("انصراف", color = StudioInk, fontSize = 12.sp)
                    }
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = { latex = ""; smartPaste = "" }) {
                        Text("پاک کردن", color = StudioRed, fontSize = 11.5.sp)
                    }
                }
            }
        }
    }
}


// =====================================================================
// 3. SHAPES, CIRCUITS & MATH GRAPH STUDIO (matches image_6a023a17.png & image_f746ebca.png!)
// =====================================================================

private enum class DiagramKind(val label: String) {
    VECTOR("بردار"),
    LINE("خط"),
    RECT("مستطیل"),
    CIRCLE("دایره"),
    TRIANGLE("مثلث"),
    AXIS("محور"),
    BATTERY("باتری"),
    RESISTOR("مقاومت"),
    SWITCH("کلید"),
    LAMP("لامپ"),
    LABEL("برچسب")
}

private data class DiagramItem(
    val id: Long,
    val kind: DiagramKind,
    val cx: Float, // normalized 0..1 on canvas
    val cy: Float, // normalized 0..1 on canvas
    val widthPx: Float = 110f,
    val rotationDeg: Float = 0f,
    val colorInt: Int = 0xFF0F172A.toInt(),
    val label: String = ""
)

@Composable
fun ShapeAndGraphStudioDialog(
    initialTab: Int = 0, // 0=parabola, 1=line, 2=shapes/circuit, 3=number line, 4=bohr atom
    onDismiss: () -> Unit,
    onInsertImage: (dataUrl: String, caption: String) -> Unit
) {
    var activeTab by remember { mutableIntStateOf(initialTab) }

    // Parabola y = ax^2 + bx + c
    var pA by remember { mutableFloatStateOf(1f) }
    var pB by remember { mutableFloatStateOf(0f) }
    var pC by remember { mutableFloatStateOf(0f) }

    // Line y = bx + c
    var lB by remember { mutableFloatStateOf(1f) }
    var lC by remember { mutableFloatStateOf(1f) }

    // Number Line
    var nlMin by remember { mutableIntStateOf(-5) }
    var nlMax by remember { mutableIntStateOf(5) }
    var nlPoints by remember { mutableStateOf("-2, 1, 3") }

    // Bohr Atom
    var bohrZ by remember { mutableIntStateOf(6) } // Carbon

    // Shapes & Circuits Designer (pre-seeded with Simple Circuit matching image_6a023a17.png!)
    val items = remember {
        mutableStateListOf(
            DiagramItem(1, DiagramKind.BATTERY, 0.23f, 0.50f, 80f, 0f, 0xFF0F172A.toInt(), "V"),
            DiagramItem(2, DiagramKind.RESISTOR, 0.50f, 0.25f, 130f, 0f, 0xFF0F172A.toInt(), "R"),
            DiagramItem(3, DiagramKind.LINE, 0.50f, 0.72f, 380f, 0f, 0xFF0F172A.toInt(), ""),
            DiagramItem(4, DiagramKind.LINE, 0.77f, 0.48f, 220f, 90f, 0xFF0F172A.toInt(), ""),
            DiagramItem(5, DiagramKind.VECTOR, 0.50f, 0.48f, 110f, 0f, 0xFF1D4ED8.toInt(), "I")
        )
    }
    var selectedId by remember { mutableStateOf<Long?>(5L) }
    var nextId by remember { mutableStateOf(10L) }

    fun loadPresetCircuit() {
        items.clear()
        items.addAll(
            listOf(
                DiagramItem(nextId++, DiagramKind.BATTERY, 0.23f, 0.50f, 80f, 0f, 0xFF0F172A.toInt(), "V"),
                DiagramItem(nextId++, DiagramKind.RESISTOR, 0.50f, 0.25f, 130f, 0f, 0xFF0F172A.toInt(), "R"),
                DiagramItem(nextId++, DiagramKind.LINE, 0.50f, 0.72f, 380f, 0f, 0xFF0F172A.toInt(), ""),
                DiagramItem(nextId++, DiagramKind.LINE, 0.77f, 0.48f, 220f, 90f, 0xFF0F172A.toInt(), ""),
                DiagramItem(nextId++, DiagramKind.VECTOR, 0.50f, 0.48f, 110f, 0f, 0xFF1D4ED8.toInt(), "I")
            )
        )
        selectedId = items.lastOrNull()?.id
    }

    fun loadPresetForce() {
        items.clear()
        items.addAll(
            listOf(
                DiagramItem(nextId++, DiagramKind.RECT, 0.50f, 0.50f, 90f, 0f, 0xFF0F172A.toInt(), "m"),
                DiagramItem(nextId++, DiagramKind.VECTOR, 0.50f, 0.30f, 80f, -90f, 0xFF1D4ED8.toInt(), "N"),
                DiagramItem(nextId++, DiagramKind.VECTOR, 0.50f, 0.70f, 80f, 90f, 0xFFDC2626.toInt(), "mg"),
                DiagramItem(nextId++, DiagramKind.VECTOR, 0.68f, 0.50f, 95f, 0f, 0xFF0D9488.toInt(), "F")
            )
        )
        selectedId = items.lastOrNull()?.id
    }

    fun loadPresetIncline() {
        items.clear()
        items.addAll(
            listOf(
                DiagramItem(nextId++, DiagramKind.TRIANGLE, 0.50f, 0.55f, 210f, 0f, 0xFF0F172A.toInt(), "θ"),
                DiagramItem(nextId++, DiagramKind.RECT, 0.48f, 0.43f, 55f, -30f, 0xFF1D4ED8.toInt(), "m"),
                DiagramItem(nextId++, DiagramKind.VECTOR, 0.38f, 0.49f, 70f, 150f, 0xFFDC2626.toInt(), "f")
            )
        )
        selectedId = items.lastOrNull()?.id
    }

    fun exportBitmapDataUrl(): String {
        val w = 960
        val h = 600
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val cv = AndroidCanvas(bmp)
        cv.drawColor(AndroidColor.WHITE)

        when (activeTab) {
            0 -> drawMathPlotOnAndroidCanvas(cv, w, h, isParabola = true, a = pA, b = pB, c = pC)
            1 -> drawMathPlotOnAndroidCanvas(cv, w, h, isParabola = false, a = 0f, b = lB, c = lC)
            2 -> drawShapesOnAndroidCanvas(cv, w, h, items.toList())
            3 -> drawNumberLineOnAndroidCanvas(cv, w, h, nlMin, nlMax, nlPoints)
            4 -> drawBohrAtomOnAndroidCanvas(cv, w, h, bohrZ)
        }

        val baos = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 95, baos)
        val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
        return "data:image/png;base64,$b64"
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 16.dp),
            shape = RoundedCornerShape(22.dp),
            color = Color.White,
            shadowElevation = 12.dp
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Header
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text(
                            if (activeTab == 2) "طراحی شکل و مدار – سوال" else "رسم نمودار ریاضی – سوال",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = StudioInk
                        )
                        Text("شکل یا نمودار با کیفیت بالا در برگه و Word ثبت می‌شود", fontSize = 10.5.sp, color = StudioMuted)
                    }
                    OutlinedButton(onClick = onDismiss, shape = RoundedCornerShape(10.dp), contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)) {
                        Text("بستن", fontSize = 11.sp, color = StudioInk)
                    }
                }

                // Tabs
                Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(
                        0 to "سهمی (y=ax²+bx+c)",
                        1 to "خط (y=bx+c)",
                        2 to "طراحی شکل و مدار",
                        3 to "محور اعداد",
                        4 to "مدل اتمی بور"
                    ).forEach { (idx, lbl) ->
                        TealChip(lbl, activeTab == idx) { activeTab = idx }
                    }
                }

                // Tab Controls
                when (activeTab) {
                    0 -> {
                        Surface(shape = RoundedCornerShape(12.dp), color = StudioTealSoft, border = BorderStroke(1.dp, StudioTealBorder), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    NumField("ضریب a", pA, { pA = it }, Modifier.weight(1f))
                                    NumField("ضریب b", pB, { pB = it }, Modifier.weight(1f))
                                    NumField("عرض از مبدأ c", pC, { pC = it }, Modifier.weight(1f))
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("پهنا (a):", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                                    Slider(
                                        value = pA.coerceIn(-3f, 3f),
                                        onValueChange = { pA = (it * 4f).roundToInt() / 4f },
                                        valueRange = -3f..3f,
                                        colors = SliderDefaults.colors(thumbColor = StudioBlue, activeTrackColor = StudioBlue),
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    TealActionBtn("تغییر جهت") { pA = if (abs(pA) < 0.1f) -1f else -pA }
                                    TealActionBtn("y=x²") { pA = 1f; pB = 0f; pC = 0f }
                                    TealActionBtn("y=-x²+4") { pA = -1f; pB = 0f; pC = 4f }
                                    TealActionBtn("دو ریشه") { pA = 1f; pB = 0f; pC = -2f }
                                    TealActionBtn("یک ریشه") { pA = 1f; pB = -2f; pC = 1f }
                                    TealActionBtn("بدون ریشه") { pA = 1f; pB = 0f; pC = 2f }
                                }
                            }
                        }
                        InteractiveMathPlotCanvas(
                            isParabola = true,
                            a = pA,
                            b = pB,
                            c = pC,
                            onDragVertex = { vx, vy ->
                                val aSafe = if (abs(pA) < 0.1f) 1f else pA
                                pA = aSafe
                                pB = (-2f * aSafe * vx * 2f).roundToInt() / 2f
                                pC = ((aSafe * vx * vx + vy) * 2f).roundToInt() / 2f
                            }
                        )
                        Text("نقطه قرمز رأس سهمی (V) را با انگشت بکشید تا معادله زنده تغییر کند.", fontSize = 10.5.sp, color = StudioMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    }

                    1 -> {
                        Surface(shape = RoundedCornerShape(12.dp), color = StudioTealSoft, border = BorderStroke(1.dp, StudioTealBorder), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    NumField("شیب b", lB, { lB = it }, Modifier.weight(1f))
                                    NumField("عرض از مبدأ c", lC, { lC = it }, Modifier.weight(1f))
                                }
                                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    TealActionBtn("y=x") { lB = 1f; lC = 0f }
                                    TealActionBtn("y=-x+2") { lB = -1f; lC = 2f }
                                    TealActionBtn("y=2x-1") { lB = 2f; lC = -1f }
                                    TealActionBtn("افقی y=2") { lB = 0f; lC = 2f }
                                }
                            }
                        }
                        InteractiveMathPlotCanvas(isParabola = false, a = 0f, b = lB, c = lC, onDragVertex = { _, _ -> })
                    }

                    2 -> {
                        // Shapes & Circuits Designer matching image_6a023a17.png!
                        Surface(shape = RoundedCornerShape(12.dp), color = StudioTealSoft, border = BorderStroke(1.dp, StudioTealBorder), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text("افزودن:", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                                    DiagramKind.entries.forEach { k ->
                                        TealActionBtn(k.label) {
                                            val newItem = DiagramItem(nextId++, k, 0.5f, 0.5f, if (k == DiagramKind.LABEL) 60f else 100f, 0f, StudioInk.toArgb(), if (k == DiagramKind.LABEL) "A" else "")
                                            items.add(newItem)
                                            selectedId = newItem.id
                                        }
                                    }
                                }
                                Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text("آماده:", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = StudioInk)
                                    TealActionBtn("نمودار نیرو") { loadPresetForce() }
                                    TealActionBtn("سطح شیب‌دار") { loadPresetIncline() }
                                    TealActionBtn("مدار ساده") { loadPresetCircuit() }
                                    TextButton(onClick = { items.clear(); selectedId = null }, modifier = Modifier.height(30.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                                        Text("پاک‌سازی همه", fontSize = 10.5.sp, color = StudioRed)
                                    }
                                }

                                val sel = items.firstOrNull { it.id == selectedId }
                                if (sel != null) {
                                    HorizontalDivider(color = StudioTealBorder)
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        OutlinedTextField(
                                            value = sel.label,
                                            onValueChange = { nv ->
                                                val i = items.indexOfFirst { it.id == sel.id }
                                                if (i >= 0) items[i] = items[i].copy(label = nv)
                                            },
                                            label = { Text("برچسب", fontSize = 10.sp) },
                                            singleLine = true,
                                            modifier = Modifier.weight(1.2f)
                                        )
                                        OutlinedTextField(
                                            value = sel.widthPx.toInt().toString(),
                                            onValueChange = { nv ->
                                                val num = nv.filter { it.isDigit() }.toFloatOrNull()?.coerceIn(25f, 450f) ?: sel.widthPx
                                                val i = items.indexOfFirst { it.id == sel.id }
                                                if (i >= 0) items[i] = items[i].copy(widthPx = num)
                                            },
                                            label = { Text("عرض", fontSize = 10.sp) },
                                            singleLine = true,
                                            modifier = Modifier.weight(0.8f)
                                        )
                                        OutlinedTextField(
                                            value = sel.rotationDeg.toInt().toString(),
                                            onValueChange = { nv ->
                                                val num = nv.replace("−", "-").toFloatOrNull() ?: sel.rotationDeg
                                                val i = items.indexOfFirst { it.id == sel.id }
                                                if (i >= 0) items[i] = items[i].copy(rotationDeg = num)
                                            },
                                            label = { Text("چرخش°", fontSize = 10.sp) },
                                            singleLine = true,
                                            modifier = Modifier.weight(0.8f)
                                        )
                                        IconButton(onClick = { items.removeAll { it.id == sel.id }; selectedId = null }) {
                                            Icon(Icons.Rounded.Delete, null, tint = StudioRed)
                                        }
                                    }
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Text("رنگ:", fontSize = 10.5.sp, color = StudioInk)
                                        listOf(0xFF0F172A.toInt(), 0xFF1D4ED8.toInt(), 0xFFDC2626.toInt(), 0xFF0D9488.toInt(), 0xFFD97706.toInt()).forEach { col ->
                                            Box(
                                                modifier = Modifier
                                                    .size(24.dp)
                                                    .clip(CircleShape)
                                                    .background(Color(col))
                                                    .border(if (sel.colorInt == col) 2.5.dp else 1.dp, if (sel.colorInt == col) StudioTeal else Color.LightGray, CircleShape)
                                                    .clickable {
                                                        val i = items.indexOfFirst { it.id == sel.id }
                                                        if (i >= 0) items[i] = items[i].copy(colorInt = col)
                                                    }
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // Touch-draggable Canvas
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(1.5f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color.White)
                                .border(1.dp, StudioGrid, RoundedCornerShape(12.dp))
                        ) {
                            Canvas(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .pointerInput(Unit) {
                                        detectTapGestures { offset ->
                                            val w = size.width.toFloat().coerceAtLeast(1f)
                                            val h = size.height.toFloat().coerceAtLeast(1f)
                                            val hit = items.minByOrNull { hypot(it.cx * w - offset.x, it.cy * h - offset.y) }
                                            if (hit != null && hypot(hit.cx * w - offset.x, hit.cy * h - offset.y) < 95f) {
                                                selectedId = hit.id
                                            } else {
                                                selectedId = null
                                            }
                                        }
                                    }
                                    .pointerInput(Unit) {
                                        detectDragGestures(
                                            onDragStart = { start ->
                                                val w = size.width.toFloat().coerceAtLeast(1f)
                                                val h = size.height.toFloat().coerceAtLeast(1f)
                                                val hit = items.minByOrNull { hypot(it.cx * w - start.x, it.cy * h - start.y) }
                                                if (hit != null && hypot(hit.cx * w - start.x, hit.cy * h - start.y) < 110f) {
                                                    selectedId = hit.id
                                                }
                                            },
                                            onDrag = { change, drag ->
                                                val selKey = selectedId ?: return@detectDragGestures
                                                val idx = items.indexOfFirst { it.id == selKey }
                                                if (idx >= 0) {
                                                    change.consume()
                                                    val w = size.width.toFloat().coerceAtLeast(1f)
                                                    val h = size.height.toFloat().coerceAtLeast(1f)
                                                    val cur = items[idx]
                                                    items[idx] = cur.copy(
                                                        cx = (cur.cx + drag.x / w).coerceIn(0.06f, 0.94f),
                                                        cy = (cur.cy + drag.y / h).coerceIn(0.08f, 0.92f)
                                                    )
                                                }
                                            }
                                        )
                                    }
                            ) {
                                // Subtle designer grid
                                val step = 28.dp.toPx()
                                var x = 0f
                                while (x < size.width) {
                                    drawLine(Color(0xFFF1F5F9), Offset(x, 0f), Offset(x, size.height), 1f)
                                    x += step
                                }
                                var y = 0f
                                while (y < size.height) {
                                    drawLine(Color(0xFFF1F5F9), Offset(0f, y), Offset(size.width, y), 1f)
                                    y += step
                                }
                                items.forEach { item ->
                                    drawDiagramItemCompose(item, item.id == selectedId)
                                }
                            }
                        }
                        Text("روی هر جزء ضربه بزنید و با انگشت بکشید تا جابجا شود.", fontSize = 10.5.sp, color = StudioMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    }

                    3 -> {
                        Surface(shape = RoundedCornerShape(12.dp), color = StudioTealSoft, border = BorderStroke(1.dp, StudioTealBorder), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(nlMin.toString(), { nlMin = it.toIntOrNull()?.coerceIn(-20, nlMax - 2) ?: nlMin }, label = { Text("حداقل") }, singleLine = true, modifier = Modifier.weight(1f))
                                    OutlinedTextField(nlMax.toString(), { nlMax = it.toIntOrNull()?.coerceIn(nlMin + 2, 20) ?: nlMax }, label = { Text("حداکثر") }, singleLine = true, modifier = Modifier.weight(1f))
                                }
                                OutlinedTextField(nlPoints, { nlPoints = it }, label = { Text("نقاط با کاما (مثلاً -2, 1, 3)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            }
                        }
                        Box(
                            modifier = Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(12.dp)).background(Color.White).border(1.dp, StudioGrid, RoundedCornerShape(12.dp))
                        ) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                drawLine(StudioInk, Offset(36f, size.height / 2f), Offset(size.width - 36f, size.height / 2f), 4f)
                                val span = (nlMax - nlMin).coerceAtLeast(1)
                                val usable = size.width - 72f
                                val paint = AndroidPaint().apply {
                                    isAntiAlias = true
                                    textSize = 26f
                                    color = AndroidColor.parseColor("#0F172A")
                                    textAlign = AndroidPaint.Align.CENTER
                                }
                                for (v in nlMin..nlMax) {
                                    val px = 36f + ((v - nlMin).toFloat() / span) * usable
                                    drawLine(StudioInk, Offset(px, size.height / 2f - 12f), Offset(px, size.height / 2f + 12f), 2.5f)
                                    drawContext.canvas.nativeCanvas.drawText(toPersianDigits("$v"), px, size.height / 2f + 42f, paint)
                                }
                                nlPoints.split(",").mapNotNull { it.trim().toFloatOrNull() }.forEach { pt ->
                                    if (pt in nlMin.toFloat()..nlMax.toFloat()) {
                                        val px = 36f + ((pt - nlMin) / span) * usable
                                        drawCircle(StudioRed, radius = 12f, center = Offset(px, size.height / 2f))
                                    }
                                }
                            }
                        }
                    }

                    else -> {
                        Surface(shape = RoundedCornerShape(12.dp), color = StudioTealSoft, border = BorderStroke(1.dp, StudioTealBorder), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text("عدد اتمی Z = ${toPersianDigits("$bohrZ")}", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = StudioInk)
                                Slider(value = bohrZ.toFloat(), onValueChange = { bohrZ = it.roundToInt().coerceIn(1, 20) }, valueRange = 1f..20f, colors = SliderDefaults.colors(thumbColor = StudioTeal, activeTrackColor = StudioTeal))
                            }
                        }
                        Box(
                            modifier = Modifier.fillMaxWidth().aspectRatio(1.4f).clip(RoundedCornerShape(12.dp)).background(Color.White).border(1.dp, StudioGrid, RoundedCornerShape(12.dp))
                        ) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val cx = size.width / 2f
                                val cy = size.height / 2f
                                val shells = bohrShells(bohrZ)
                                drawCircle(StudioTeal, radius = 26f, center = Offset(cx, cy))
                                val pText = AndroidPaint().apply { isAntiAlias = true; color = AndroidColor.WHITE; textSize = 24f; textAlign = AndroidPaint.Align.CENTER; typeface = Typeface.DEFAULT_BOLD }
                                drawContext.canvas.nativeCanvas.drawText("+${toPersianDigits("$bohrZ")}", cx, cy + 8f, pText)
                                shells.forEachIndexed { si, eCount ->
                                    val r = 56f + si * 38f
                                    drawCircle(StudioInk.copy(alpha = 0.7f), radius = r, center = Offset(cx, cy), style = Stroke(2.2f))
                                    for (ei in 0 until eCount) {
                                        val ang = (2.0 * Math.PI * ei / eCount) - Math.PI / 2.0
                                        drawCircle(StudioBlue, radius = 7.5f, center = Offset(cx + (r * cos(ang)).toFloat(), cy + (r * sin(ang)).toFloat()))
                                    }
                                }
                            }
                        }
                    }
                }

                // Footer buttons
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            val dataUrl = exportBitmapDataUrl()
                            val caption = when (activeTab) {
                                0 -> "نمودار سهمی"
                                1 -> "نمودار خط"
                                2 -> "شکل / مدار"
                                3 -> "محور اعداد"
                                else -> "مدل اتمی بور (Z=$bohrZ)"
                            }
                            onInsertImage(dataUrl, caption)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = StudioTeal),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("+ افزودن به سوال", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                    OutlinedButton(onClick = onDismiss, shape = RoundedCornerShape(10.dp)) {
                        Text("انصراف", color = StudioInk, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun NumField(label: String, value: Float, onValue: (Float) -> Unit, modifier: Modifier = Modifier) {
    val txt = if (value % 1f == 0f) value.toInt().toString() else value.toString()
    var local by remember(value) { mutableStateOf(txt) }
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        OutlinedTextField(
            value = local,
            onValueChange = { s ->
                local = s
                s.toFloatOrNull()?.let(onValue)
            },
            label = { Text(label, fontSize = 10.sp) },
            singleLine = true,
            shape = RoundedCornerShape(10.dp),
            modifier = modifier.background(Color.White, RoundedCornerShape(10.dp))
        )
    }
}

@Composable
private fun InteractiveMathPlotCanvas(
    isParabola: Boolean,
    a: Float,
    b: Float,
    c: Float,
    onDragVertex: (vx: Float, vy: Float) -> Unit
) {
    val range = 5f
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(1.45f)
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White)
            .border(1.dp, StudioGrid, RoundedCornerShape(12.dp))
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .pointerInput(isParabola, a) {
                    if (!isParabola) return@pointerInput
                    detectDragGestures { change, _ ->
                        change.consume()
                        val w = size.width.toFloat().coerceAtLeast(1f)
                        val h = size.height.toFloat().coerceAtLeast(1f)
                        val pad = 42f
                        val plotW = w - pad * 2f
                        val plotH = h - pad * 2f
                        val vx = (((change.position.x - pad) / plotW) * (range * 2f) - range).coerceIn(-4f, 4f)
                        val vy = (range - ((change.position.y - pad) / plotH) * (range * 2f)).coerceIn(-4f, 4f)
                        onDragVertex(vx, vy)
                    }
                }
        ) {
            val pad = 42f
            val plotW = size.width - pad * 2f
            val plotH = size.height - pad * 2f
            fun toPxX(x: Float) = pad + ((x + range) / (range * 2f)) * plotW
            fun toPxY(y: Float) = pad + ((range - y) / (range * 2f)) * plotH

            // Grid lines
            for (i in -5..5) {
                val gx = toPxX(i.toFloat())
                val gy = toPxY(i.toFloat())
                drawLine(StudioGrid, Offset(gx, pad), Offset(gx, size.height - pad), 1f)
                drawLine(StudioGrid, Offset(pad, gy), Offset(size.width - pad, gy), 1f)
            }
            // Axes
            val ox = toPxX(0f)
            val oy = toPxY(0f)
            drawLine(StudioInk, Offset(pad, oy), Offset(size.width - pad, oy), 2.8f)
            drawLine(StudioInk, Offset(ox, pad), Offset(ox, size.height - pad), 2.8f)

            // Persian Tick Labels
            val tickPaint = AndroidPaint().apply {
                isAntiAlias = true
                color = AndroidColor.parseColor("#334155")
                textSize = 22f
                textAlign = AndroidPaint.Align.CENTER
            }
            for (i in -5..5) {
                if (i == 0) continue
                drawContext.canvas.nativeCanvas.drawText(toPersianDigits("$i"), toPxX(i.toFloat()), oy + 26f, tickPaint)
                drawContext.canvas.nativeCanvas.drawText(toPersianDigits("$i"), ox - 20f, toPxY(i.toFloat()) + 8f, tickPaint)
            }

            // Plot curve
            val path = Path()
            var started = false
            val steps = 200
            for (s in 0..steps) {
                val x = -range + (s.toFloat() / steps) * (range * 2f)
                val y = if (isParabola) a * x * x + b * x + c else b * x + c
                if (y in -7f..7f) {
                    val px = toPxX(x)
                    val py = toPxY(y)
                    if (!started) { path.moveTo(px, py); started = true } else path.lineTo(px, py)
                } else {
                    started = false
                }
            }
            drawPath(path, color = StudioBlue, style = Stroke(width = 4.5f, cap = StrokeCap.Round))

            // Vertex marker V(h, k)
            if (isParabola && abs(a) > 0.05f) {
                val hVal = -b / (2f * a)
                val kVal = a * hVal * hVal + b * hVal + c
                val vx = toPxX(hVal)
                val vy = toPxY(kVal)
                drawCircle(StudioRed, radius = 12f, center = Offset(vx, vy))
                val vPaint = AndroidPaint().apply {
                    isAntiAlias = true
                    color = AndroidColor.parseColor("#0F172A")
                    textSize = 24f
                    typeface = Typeface.DEFAULT_BOLD
                    textAlign = AndroidPaint.Align.CENTER
                }
                val hStr = if (hVal % 1f == 0f) hVal.toInt().toString() else String.format("%.1f", hVal)
                val kStr = if (kVal % 1f == 0f) kVal.toInt().toString() else String.format("%.1f", kVal)
                drawContext.canvas.nativeCanvas.drawText("V(${toPersianDigits(hStr)}, ${toPersianDigits(kStr)})", vx, vy - 18f, vPaint)
            }
        }
    }
}

private fun DrawScope.drawDiagramItemCompose(item: DiagramItem, isSelected: Boolean) {
    val px = item.cx * size.width
    val py = item.cy * size.height
    val w = item.widthPx * (size.width / 560f)
    val col = Color(item.colorInt)

    rotate(degrees = item.rotationDeg, pivot = Offset(px, py)) {
        if (isSelected) {
            drawRect(
                color = StudioBlue.copy(alpha = 0.7f),
                topLeft = Offset(px - w * 0.56f - 10f, py - 34f),
                size = Size(w * 1.12f + 20f, 68f),
                style = Stroke(2f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 6f)))
            )
        }
        when (item.kind) {
            DiagramKind.VECTOR -> {
                drawLine(col, Offset(px - w / 2f, py), Offset(px + w / 2f, py), 4f)
                val tip = Path().apply {
                    moveTo(px + w / 2f, py)
                    lineTo(px + w / 2f - 16f, py - 9f)
                    lineTo(px + w / 2f - 16f, py + 9f)
                    close()
                }
                drawPath(tip, col)
            }
            DiagramKind.LINE -> drawLine(col, Offset(px - w / 2f, py), Offset(px + w / 2f, py), 3.5f)
            DiagramKind.RECT -> drawRect(col, Offset(px - w / 2f, py - w * 0.35f), Size(w, w * 0.7f), style = Stroke(3.5f))
            DiagramKind.CIRCLE -> drawCircle(col, w * 0.4f, Offset(px, py), style = Stroke(3.5f))
            DiagramKind.TRIANGLE -> {
                val p = Path().apply {
                    moveTo(px - w / 2f, py + w * 0.35f)
                    lineTo(px + w / 2f, py + w * 0.35f)
                    lineTo(px + w / 2f, py - w * 0.35f)
                    close()
                }
                drawPath(p, col, style = Stroke(3.5f))
            }
            DiagramKind.AXIS -> {
                drawLine(col, Offset(px - w / 2f, py), Offset(px + w / 2f, py), 2.5f)
                drawLine(col, Offset(px, py - w / 2f), Offset(px, py + w / 2f), 2.5f)
            }
            DiagramKind.BATTERY -> {
                drawLine(col, Offset(px - 22f, py - 10f), Offset(px + 22f, py - 10f), 4f)
                drawLine(col, Offset(px - 10f, py + 6f), Offset(px + 10f, py + 6f), 5.5f)
                drawLine(col, Offset(px, py - 28f), Offset(px, py - 10f), 3f)
                drawLine(col, Offset(px, py + 6f), Offset(px, py + 26f), 3f)
            }
            DiagramKind.RESISTOR -> {
                val seg = w / 8f
                val p = Path().apply {
                    moveTo(px - w / 2f, py)
                    lineTo(px - w / 2f + seg, py)
                    for (i in 0 until 6) {
                        val nx = px - w / 2f + seg * (i + 1.5f)
                        val ny = if (i % 2 == 0) py - 14f else py + 14f
                        lineTo(nx, ny)
                    }
                    lineTo(px + w / 2f - seg, py)
                    lineTo(px + w / 2f, py)
                }
                drawPath(p, col, style = Stroke(3.5f))
            }
            DiagramKind.SWITCH -> {
                drawCircle(col, 6f, Offset(px - w / 3f, py))
                drawCircle(col, 6f, Offset(px + w / 3f, py))
                drawLine(col, Offset(px - w / 3f, py), Offset(px + w / 4f, py - 22f), 3.5f)
            }
            DiagramKind.LAMP -> {
                drawCircle(col, 24f, Offset(px, py), style = Stroke(3.5f))
                drawLine(col, Offset(px - 16f, py - 16f), Offset(px + 16f, py + 16f), 3f)
                drawLine(col, Offset(px + 16f, py - 16f), Offset(px - 16f, py + 16f), 3f)
            }
            DiagramKind.LABEL -> Unit
        }
        if (item.label.isNotBlank()) {
            val lp = AndroidPaint().apply {
                isAntiAlias = true
                color = item.colorInt
                textSize = 26f
                typeface = Typeface.DEFAULT_BOLD
                textAlign = AndroidPaint.Align.CENTER
            }
            drawContext.canvas.nativeCanvas.drawText(item.label, px, py - 22f, lp)
        }
    }
}

private fun bohrShells(z: Int): List<Int> {
    var rem = z.coerceIn(1, 20)
    val caps = listOf(2, 8, 8, 2)
    val out = mutableListOf<Int>()
    for (c in caps) {
        if (rem <= 0) break
        val take = rem.coerceAtMost(c)
        out.add(take)
        rem -= take
    }
    return out
}

// High-Res Android Canvas PNG Exporters
private fun drawMathPlotOnAndroidCanvas(cv: AndroidCanvas, w: Int, h: Int, isParabola: Boolean, a: Float, b: Float, c: Float) {
    val pad = 70f
    val range = 5f
    val plotW = w - pad * 2f
    val plotH = h - pad * 2f
    fun tx(x: Float) = pad + ((x + range) / (range * 2f)) * plotW
    fun ty(y: Float) = pad + ((range - y) / (range * 2f)) * plotH

    val gridP = AndroidPaint().apply { color = AndroidColor.parseColor("#E2E8F0"); strokeWidth = 2f }
    val axisP = AndroidPaint().apply { color = AndroidColor.parseColor("#0F172A"); strokeWidth = 4f }
    val curveP = AndroidPaint().apply { color = AndroidColor.parseColor("#1D4ED8"); strokeWidth = 6f; style = AndroidPaint.Style.STROKE; isAntiAlias = true }
    val txtP = AndroidPaint().apply { color = AndroidColor.parseColor("#334155"); textSize = 28f; isAntiAlias = true; textAlign = AndroidPaint.Align.CENTER }

    for (i in -5..5) {
        cv.drawLine(tx(i.toFloat()), pad, tx(i.toFloat()), h - pad, gridP)
        cv.drawLine(pad, ty(i.toFloat()), w - pad, ty(i.toFloat()), gridP)
    }
    val ox = tx(0f); val oy = ty(0f)
    cv.drawLine(pad, oy, w - pad, oy, axisP)
    cv.drawLine(ox, pad, ox, h - pad, axisP)
    for (i in -5..5) {
        if (i == 0) continue
        cv.drawText(toPersianDigits("$i"), tx(i.toFloat()), oy + 32f, txtP)
        cv.drawText(toPersianDigits("$i"), ox - 24f, ty(i.toFloat()) + 10f, txtP)
    }
    val path = AndroidPath()
    var started = false
    for (s in 0..240) {
        val x = -range + (s / 240f) * (range * 2f)
        val y = if (isParabola) a * x * x + b * x + c else b * x + c
        if (y in -7f..7f) {
            if (!started) { path.moveTo(tx(x), ty(y)); started = true } else path.lineTo(tx(x), ty(y))
        } else started = false
    }
    cv.drawPath(path, curveP)
    if (isParabola && abs(a) > 0.05f) {
        val hv = -b / (2f * a)
        val kv = a * hv * hv + b * hv + c
        val dotP = AndroidPaint().apply { color = AndroidColor.parseColor("#DC2626"); isAntiAlias = true }
        cv.drawCircle(tx(hv), ty(kv), 14f, dotP)
        cv.drawText("V(${toPersianDigits(String.format("%.1f", hv))}, ${toPersianDigits(String.format("%.1f", kv))})", tx(hv), ty(kv) - 22f, txtP)
    }
}

private fun drawShapesOnAndroidCanvas(cv: AndroidCanvas, w: Int, h: Int, items: List<DiagramItem>) {
    items.forEach { item ->
        val px = item.cx * w
        val py = item.cy * h
        val sz = item.widthPx * (w / 560f)
        val p = AndroidPaint().apply {
            isAntiAlias = true
            color = item.colorInt
            strokeWidth = 5f
            style = AndroidPaint.Style.STROKE
        }
        cv.save()
        cv.rotate(item.rotationDeg, px, py)
        when (item.kind) {
            DiagramKind.VECTOR -> {
                cv.drawLine(px - sz / 2f, py, px + sz / 2f, py, p)
                val tip = AndroidPath().apply {
                    moveTo(px + sz / 2f, py)
                    lineTo(px + sz / 2f - 22f, py - 12f)
                    lineTo(px + sz / 2f - 22f, py + 12f)
                    close()
                }
                p.style = AndroidPaint.Style.FILL
                cv.drawPath(tip, p)
            }
            DiagramKind.LINE -> cv.drawLine(px - sz / 2f, py, px + sz / 2f, py, p)
            DiagramKind.RECT -> cv.drawRect(px - sz / 2f, py - sz * 0.35f, px + sz / 2f, py + sz * 0.35f, p)
            DiagramKind.CIRCLE -> cv.drawCircle(px, py, sz * 0.4f, p)
            DiagramKind.TRIANGLE -> {
                val tp = AndroidPath().apply {
                    moveTo(px - sz / 2f, py + sz * 0.35f)
                    lineTo(px + sz / 2f, py + sz * 0.35f)
                    lineTo(px + sz / 2f, py - sz * 0.35f)
                    close()
                }
                cv.drawPath(tp, p)
            }
            DiagramKind.AXIS -> {
                cv.drawLine(px - sz / 2f, py, px + sz / 2f, py, p)
                cv.drawLine(px, py - sz / 2f, px, py + sz / 2f, p)
            }
            DiagramKind.BATTERY -> {
                cv.drawLine(px - 32f, py - 14f, px + 32f, py - 14f, p)
                p.strokeWidth = 8f
                cv.drawLine(px - 14f, py + 8f, px + 14f, py + 8f, p)
                p.strokeWidth = 5f
                cv.drawLine(px, py - 42f, px, py - 14f, p)
                cv.drawLine(px, py + 8f, px, py + 40f, p)
            }
            DiagramKind.RESISTOR -> {
                val seg = sz / 8f
                val rp = AndroidPath().apply {
                    moveTo(px - sz / 2f, py)
                    lineTo(px - sz / 2f + seg, py)
                    for (i in 0 until 6) lineTo(px - sz / 2f + seg * (i + 1.5f), if (i % 2 == 0) py - 20f else py + 20f)
                    lineTo(px + sz / 2f - seg, py)
                    lineTo(px + sz / 2f, py)
                }
                cv.drawPath(rp, p)
            }
            DiagramKind.SWITCH -> {
                cv.drawCircle(px - sz / 3f, py, 8f, p)
                cv.drawCircle(px + sz / 3f, py, 8f, p)
                cv.drawLine(px - sz / 3f, py, px + sz / 4f, py - 30f, p)
            }
            DiagramKind.LAMP -> {
                cv.drawCircle(px, py, 34f, p)
                cv.drawLine(px - 22f, py - 22f, px + 22f, py + 22f, p)
                cv.drawLine(px + 22f, py - 22f, px - 22f, py + 22f, p)
            }
            DiagramKind.LABEL -> Unit
        }
        if (item.label.isNotBlank()) {
            val lp = AndroidPaint().apply {
                isAntiAlias = true
                color = item.colorInt
                textSize = 36f
                typeface = Typeface.DEFAULT_BOLD
                textAlign = AndroidPaint.Align.CENTER
            }
            cv.drawText(item.label, px, py - 30f, lp)
        }
        cv.restore()
    }
}

private fun drawNumberLineOnAndroidCanvas(cv: AndroidCanvas, w: Int, h: Int, minV: Int, maxV: Int, pts: String) {
    val lineP = AndroidPaint().apply { color = AndroidColor.parseColor("#0F172A"); strokeWidth = 5f }
    val txtP = AndroidPaint().apply { color = AndroidColor.parseColor("#0F172A"); textSize = 34f; textAlign = AndroidPaint.Align.CENTER; isAntiAlias = true }
    val cy = h / 2f
    cv.drawLine(60f, cy, w - 60f, cy, lineP)
    val span = (maxV - minV).coerceAtLeast(1)
    val usable = w - 120f
    for (v in minV..maxV) {
        val px = 60f + ((v - minV).toFloat() / span) * usable
        cv.drawLine(px, cy - 18f, px, cy + 18f, lineP)
        cv.drawText(toPersianDigits("$v"), px, cy + 56f, txtP)
    }
    val dotP = AndroidPaint().apply { color = AndroidColor.parseColor("#DC2626"); isAntiAlias = true }
    pts.split(",").mapNotNull { it.trim().toFloatOrNull() }.forEach { pt ->
        if (pt in minV.toFloat()..maxV.toFloat()) {
            val px = 60f + ((pt - minV) / span) * usable
            cv.drawCircle(px, cy, 16f, dotP)
        }
    }
}

private fun drawBohrAtomOnAndroidCanvas(cv: AndroidCanvas, w: Int, h: Int, z: Int) {
    val cx = w / 2f; val cy = h / 2f
    val nucP = AndroidPaint().apply { color = AndroidColor.parseColor("#0D9488"); isAntiAlias = true }
    val ringP = AndroidPaint().apply { color = AndroidColor.parseColor("#334155"); strokeWidth = 4f; style = AndroidPaint.Style.STROKE; isAntiAlias = true }
    val eP = AndroidPaint().apply { color = AndroidColor.parseColor("#1D4ED8"); isAntiAlias = true }
    val txtP = AndroidPaint().apply { color = AndroidColor.WHITE; textSize = 34f; textAlign = AndroidPaint.Align.CENTER; typeface = Typeface.DEFAULT_BOLD; isAntiAlias = true }
    cv.drawCircle(cx, cy, 42f, nucP)
    cv.drawText("+${toPersianDigits("$z")}", cx, cy + 12f, txtP)
    bohrShells(z).forEachIndexed { si, cnt ->
        val r = 92f + si * 56f
        cv.drawCircle(cx, cy, r, ringP)
        for (ei in 0 until cnt) {
            val ang = (2.0 * Math.PI * ei / cnt) - Math.PI / 2.0
            cv.drawCircle(cx + (r * cos(ang)).toFloat(), cy + (r * sin(ang)).toFloat(), 11f, eP)
        }
    }
}
