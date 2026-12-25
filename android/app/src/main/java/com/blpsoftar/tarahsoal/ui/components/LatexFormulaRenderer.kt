package com.blpsoftar.tarahsoal.ui.components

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
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.ui.theme.EduColors

sealed class MathNode {
    data class TextRun(val text: String, val italic: Boolean = false, val bold: Boolean = false) : MathNode()
    data class RowGroup(val children: List<MathNode>) : MathNode()
    data class Fraction(val num: MathNode, val den: MathNode) : MathNode()
    data class Root(val body: MathNode, val index: MathNode? = null) : MathNode()
    data class Script(val base: MathNode, val sup: MathNode? = null, val sub: MathNode? = null) : MathNode()
    data class BigOp(val symbol: String, val lower: MathNode? = null, val upper: MathNode? = null) : MathNode()
    data class Accent(val body: MathNode, val kind: String) : MathNode() // vec, bar, hat
    data class Delim(val left: String, val right: String, val body: MathNode) : MathNode()
}

private val LATEX_SYMBOLS = mapOf(
    "alpha" to "α", "beta" to "β", "gamma" to "γ", "delta" to "δ", "epsilon" to "ε",
    "varepsilon" to "ε", "zeta" to "ζ", "eta" to "η", "theta" to "θ", "vartheta" to "ϑ",
    "iota" to "ι", "kappa" to "κ", "lambda" to "λ", "mu" to "μ", "nu" to "ν",
    "xi" to "ξ", "pi" to "π", "rho" to "ρ", "sigma" to "σ", "tau" to "τ",
    "upsilon" to "υ", "phi" to "φ", "varphi" to "ϕ", "chi" to "χ", "psi" to "ψ", "omega" to "ω",
    "Gamma" to "Γ", "Delta" to "Δ", "Theta" to "Θ", "Lambda" to "Λ", "Xi" to "Ξ",
    "Pi" to "Π", "Sigma" to "Σ", "Upsilon" to "Υ", "Phi" to "Φ", "Psi" to "Ψ", "Omega" to "Ω",
    "times" to "×", "div" to "÷", "cdot" to "·", "pm" to "±", "mp" to "∓",
    "le" to "≤", "leq" to "≤", "ge" to "≥", "geq" to "≥", "ne" to "≠", "neq" to "≠",
    "approx" to "≈", "equiv" to "≡", "sim" to "∼", "propto" to "∝",
    "infty" to "∞", "partial" to "∂", "nabla" to "∇", "emptyset" to "∅", "varnothing" to "∅",
    "to" to "→", "rightarrow" to "→", "leftarrow" to "←", "leftrightarrow" to "↔",
    "Rightarrow" to "⇒", "Leftarrow" to "⇐", "Leftrightarrow" to "⇔", "mapsto" to "↦",
    "in" to "∈", "notin" to "∉", "subset" to "⊂", "subseteq" to "⊆", "supset" to "⊃",
    "supseteq" to "⊇", "cup" to "∪", "cap" to "∩", "setminus" to "∖",
    "forall" to "∀", "exists" to "∃", "nexists" to "∄", "neg" to "¬",
    "land" to "∧", "lor" to "∨", "because" to "∵", "therefore" to "∴",
    "angle" to "∠", "perp" to "⊥", "parallel" to "∥", "triangle" to "△",
    "degree" to "°", "circ" to "∘", "bullet" to "•", "star" to "⋆",
    "ldots" to "…", "cdots" to "⋯", "vdots" to "⋮", "quad" to "  ", "qquad" to "    "
)

private val BIG_OPS = mapOf(
    "int" to "∫", "iint" to "∬", "oint" to "∮",
    "sum" to "∑", "prod" to "∏", "lim" to "lim",
    "bigcup" to "⋃", "bigcap" to "⋂"
)

private val KNOWN_FUNCS = setOf("sin", "cos", "tan", "cot", "sec", "csc", "log", "ln", "exp", "max", "min", "sup", "inf", "det", "mod")

private class LatexParser(private val src: String) {
    private var i = 0

    fun parse(): MathNode = parseSequence(stopChars = emptySet())

    private fun skipSpaces() {
        while (i < src.length && src[i].isWhitespace()) i++
    }

    private fun parseSequence(stopChars: Set<Char>): MathNode {
        val nodes = mutableListOf<MathNode>()
        while (i < src.length) {
            val ch = src[i]
            if (ch in stopChars) break
            if (ch.isWhitespace()) {
                skipSpaces()
                continue
            }
            val atom = parseAtom() ?: break
            nodes.add(attachScripts(atom))
        }
        return if (nodes.size == 1) nodes[0] else MathNode.RowGroup(nodes)
    }

    private fun parseGroup(): MathNode {
        skipSpaces()
        if (i >= src.length) return MathNode.TextRun("")
        return if (src[i] == '{') {
            i++
            val inner = parseSequence(setOf('}'))
            if (i < src.length && src[i] == '}') i++
            inner
        } else {
            parseAtom() ?: MathNode.TextRun("")
        }
    }

    private fun readOptionalBracket(): MathNode? {
        skipSpaces()
        if (i < src.length && src[i] == '[') {
            i++
            val inner = parseSequence(setOf(']'))
            if (i < src.length && src[i] == ']') i++
            return inner
        }
        return null
    }

    private fun attachScripts(base: MathNode): MathNode {
        var sup: MathNode? = null
        var sub: MathNode? = null
        while (i < src.length) {
            skipSpaces()
            if (i >= src.length) break
            when (src[i]) {
                '^' -> {
                    i++
                    sup = parseGroup()
                }
                '_' -> {
                    i++
                    sub = parseGroup()
                }
                else -> return if (sup != null || sub != null) {
                    if (base is MathNode.BigOp) base.copy(lower = sub ?: base.lower, upper = sup ?: base.upper)
                    else MathNode.Script(base, sup, sub)
                } else base
            }
        }
        return if (sup != null || sub != null) {
            if (base is MathNode.BigOp) base.copy(lower = sub ?: base.lower, upper = sup ?: base.upper)
            else MathNode.Script(base, sup, sub)
        } else base
    }

    private fun parseCommand(): MathNode {
        i++ // skip '\'
        if (i >= src.length) return MathNode.TextRun("")
        if (!src[i].isLetter()) {
            val c = src[i++]
            return when (c) {
                ',', ';', ':' -> MathNode.TextRun(" ")
                '{' -> MathNode.TextRun("{")
                '}' -> MathNode.TextRun("}")
                '\\' -> MathNode.TextRun("\n")
                else -> MathNode.TextRun(c.toString())
            }
        }
        val start = i
        while (i < src.length && src[i].isLetter()) i++
        val cmd = src.substring(start, i)

        return when (cmd) {
            "frac", "dfrac", "tfrac" -> {
                val num = parseGroup()
                val den = parseGroup()
                MathNode.Fraction(num, den)
            }
            "sqrt" -> {
                val idx = readOptionalBracket()
                val body = parseGroup()
                MathNode.Root(body, idx)
            }
            "vec", "bar", "overline", "hat", "tilde" -> {
                val body = parseGroup()
                MathNode.Accent(body, cmd)
            }
            "text", "mathrm", "operatorname" -> {
                val body = parseGroup()
                body
            }
            "mathbf", "textbf" -> {
                val inner = parseGroup()
                if (inner is MathNode.TextRun) inner.copy(bold = true, italic = false) else inner
            }
            "left" -> {
                skipSpaces()
                val l = readDelimToken()
                val body = parseUntilRight()
                val r = readDelimToken()
                MathNode.Delim(l, r, body)
            }
            "right" -> MathNode.TextRun("")
            in BIG_OPS -> MathNode.BigOp(BIG_OPS[cmd]!!)
            in KNOWN_FUNCS -> MathNode.TextRun(cmd, italic = false)
            in LATEX_SYMBOLS -> MathNode.TextRun(LATEX_SYMBOLS[cmd]!!, italic = false)
            else -> MathNode.TextRun(cmd, italic = false)
        }
    }

    private fun readDelimToken(): String {
        skipSpaces()
        if (i >= src.length) return ""
        val c = src[i]
        return if (c == '\\') {
            i++
            if (i < src.length) {
                val next = src[i++]
                if (next == '{' || next == '}' || next == '|') next.toString() else ""
            } else ""
        } else {
            i++
            if (c == '.') "" else c.toString()
        }
    }

    private fun parseUntilRight(): MathNode {
        val nodes = mutableListOf<MathNode>()
        while (i < src.length) {
            skipSpaces()
            if (src.startsWith("\\right", i)) {
                i += 6
                break
            }
            val atom = parseAtom() ?: break
            nodes.add(attachScripts(atom))
        }
        return if (nodes.size == 1) nodes[0] else MathNode.RowGroup(nodes)
    }

    private fun parseAtom(): MathNode? {
        if (i >= src.length) return null
        val ch = src[i]
        return when {
            ch == '\\' -> parseCommand()
            ch == '{' -> parseGroup()
            ch == '}' || ch == ']' -> null
            ch == '-' -> { i++; MathNode.TextRun(" − ") }
            ch == '+' -> { i++; MathNode.TextRun(" + ") }
            ch == '=' -> { i++; MathNode.TextRun(" = ") }
            ch == '<' -> { i++; MathNode.TextRun(" < ") }
            ch == '>' -> { i++; MathNode.TextRun(" > ") }
            ch.isDigit() -> {
                val start = i
                while (i < src.length && (src[i].isDigit() || src[i] == '.')) i++
                MathNode.TextRun(src.substring(start, i), italic = false)
            }
            ch.isLetter() -> {
                i++
                MathNode.TextRun(ch.toString(), italic = true)
            }
            else -> {
                i++
                MathNode.TextRun(ch.toString(), italic = false)
            }
        }
    }
}

@Composable
fun LatexFormulaView(
    latex: String,
    modifier: Modifier = Modifier,
    color: Color = Color(0xFF111827),
    fontSize: TextUnit = 15.sp,
    displayMode: Boolean = false
) {
    val node = remember(latex) {
        runCatching { LatexParser(latex.trim()).parse() }
            .getOrElse { MathNode.TextRun(latex) }
    }
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Box(
            modifier = modifier
                .then(
                    if (displayMode) Modifier.fillMaxWidth().padding(vertical = 4.dp)
                    else Modifier
                ),
            contentAlignment = if (displayMode) Alignment.Center else Alignment.CenterStart
        ) {
            RenderMathNode(node = node, color = color, fontSize = fontSize)
        }
    }
}

@Composable
private fun RenderMathNode(node: MathNode, color: Color, fontSize: TextUnit) {
    val scaledSmall = (fontSize.value * 0.72f).coerceAtLeast(8.5f).sp
    when (node) {
        is MathNode.TextRun -> {
            Text(
                text = node.text,
                color = color,
                fontSize = fontSize,
                fontFamily = if (node.italic) FontFamily.Serif else FontFamily.Default,
                fontStyle = if (node.italic) FontStyle.Italic else FontStyle.Normal,
                fontWeight = if (node.bold) FontWeight.Bold else FontWeight.Normal,
                maxLines = 1
            )
        }
        is MathNode.RowGroup -> {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(1.dp)
            ) {
                node.children.forEach { child ->
                    RenderMathNode(child, color, fontSize)
                }
            }
        }
        is MathNode.Fraction -> {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(horizontal = 3.dp)
            ) {
                RenderMathNode(node.num, color, scaledSmall)
                HorizontalDivider(
                    thickness = 1.dp,
                    color = color,
                    modifier = Modifier.widthIn(min = 16.dp).padding(vertical = 1.dp)
                )
                RenderMathNode(node.den, color, scaledSmall)
            }
        }
        is MathNode.Root -> {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (node.index != null) {
                    Box(modifier = Modifier.offset(y = (-6).dp, x = 2.dp)) {
                        RenderMathNode(node.index, color, (fontSize.value * 0.6f).coerceAtLeast(7.5f).sp)
                    }
                }
                Box(
                    modifier = Modifier
                        .drawBehind {
                            val strokeW = 1.3.dp.toPx()
                            val path = Path().apply {
                                moveTo(0f, size.height * 0.55f)
                                lineTo(size.width * 0.08f.coerceAtMost(6.dp.toPx()), size.height * 0.50f)
                                lineTo(size.width * 0.14f.coerceAtMost(10.dp.toPx()), size.height * 0.92f)
                                lineTo(size.width * 0.22f.coerceAtMost(16.dp.toPx()), strokeW)
                                lineTo(size.width, strokeW)
                            }
                            drawPath(path, color = color, style = Stroke(width = strokeW))
                        }
                        .padding(start = 13.dp, end = 4.dp, top = 3.dp, bottom = 1.dp)
                ) {
                    RenderMathNode(node.body, color, fontSize)
                }
            }
        }
        is MathNode.Script -> {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RenderMathNode(node.base, color, fontSize)
                Column(verticalArrangement = Arrangement.Center) {
                    if (node.sup != null) {
                        Box(modifier = Modifier.offset(y = (-3).dp)) {
                            RenderMathNode(node.sup, color, scaledSmall)
                        }
                    }
                    if (node.sub != null) {
                        Box(modifier = Modifier.offset(y = 2.dp)) {
                            RenderMathNode(node.sub, color, scaledSmall)
                        }
                    }
                }
            }
        }
        is MathNode.BigOp -> {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(horizontal = 3.dp)
            ) {
                if (node.upper != null) {
                    RenderMathNode(node.upper, color, (fontSize.value * 0.62f).coerceAtLeast(8f).sp)
                }
                Text(
                    text = node.symbol,
                    color = color,
                    fontSize = if (node.symbol == "lim") fontSize else (fontSize.value * 1.45f).sp,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Medium
                )
                if (node.lower != null) {
                    RenderMathNode(node.lower, color, (fontSize.value * 0.62f).coerceAtLeast(8f).sp)
                }
            }
        }
        is MathNode.Accent -> {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                val accentMark = when (node.kind) {
                    "vec" -> "→"
                    "hat" -> "^"
                    "tilde" -> "~"
                    else -> null
                }
                if (accentMark != null) {
                    Text(
                        text = accentMark,
                        color = color,
                        fontSize = (fontSize.value * 0.65f).sp,
                        modifier = Modifier.offset(y = 5.dp)
                    )
                }
                Box(
                    modifier = if (node.kind == "bar" || node.kind == "overline") {
                        Modifier.drawBehind {
                            drawLine(
                                color = color,
                                start = Offset(0f, 1.dp.toPx()),
                                end = Offset(size.width, 1.dp.toPx()),
                                strokeWidth = 1.dp.toPx()
                            )
                        }.padding(top = 2.dp)
                    } else Modifier
                ) {
                    RenderMathNode(node.body, color, fontSize)
                }
            }
        }
        is MathNode.Delim -> {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (node.left.isNotEmpty()) {
                    Text(node.left, color = color, fontSize = (fontSize.value * 1.25f).sp, fontFamily = FontFamily.Serif)
                }
                Spacer(Modifier.width(1.dp))
                RenderMathNode(node.body, color, fontSize)
                Spacer(Modifier.width(1.dp))
                if (node.right.isNotEmpty()) {
                    Text(node.right, color = color, fontSize = (fontSize.value * 1.25f).sp, fontFamily = FontFamily.Serif)
                }
            }
        }
    }
}

data class QuickMathSymbol(val label: String, val insert: String)

val QUICK_MATH_SYMBOLS = listOf(
    QuickMathSymbol("a/b", "$\\frac{a}{b}$"),
    QuickMathSymbol("√x", "$\\sqrt{x}$"),
    QuickMathSymbol("ⁿ√x", "$\\sqrt[n]{x}$"),
    QuickMathSymbol("x²", "\$x^{2}\$"),
    QuickMathSymbol("xᵢ", "\$x_{i}\$"),
    QuickMathSymbol("∫", "$\\int_{a}^{b} f(x)\\,dx$"),
    QuickMathSymbol("∑", "$\\sum_{i=1}^{n} i$"),
    QuickMathSymbol("lim", "$\\lim_{x\\to 0}$"),
    QuickMathSymbol("→v", "$\\vec{v}$"),
    QuickMathSymbol("π", "$\\pi$"),
    QuickMathSymbol("α", "$\\alpha$"),
    QuickMathSymbol("θ", "$\\theta$"),
    QuickMathSymbol("Δ", "$\\Delta$"),
    QuickMathSymbol("λ", "$\\lambda$"),
    QuickMathSymbol("∞", "$\\infty$"),
    QuickMathSymbol("≤", "$\\le$"),
    QuickMathSymbol("≥", "$\\ge$"),
    QuickMathSymbol("≠", "$\\neq$"),
    QuickMathSymbol("±", "$\\pm$"),
    QuickMathSymbol("×", "$\\times$"),
    QuickMathSymbol("÷", "$\\div$"),
    QuickMathSymbol("∈", "$\\in$"),
    QuickMathSymbol("∪", "$\\cup$"),
    QuickMathSymbol("∩", "$\\cap$"),
    QuickMathSymbol("∀", "$\\forall$")
)

@Composable
fun MathSymbolToolbar(
    onInsert: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        QUICK_MATH_SYMBOLS.forEach { sym ->
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f)),
                modifier = Modifier.clickable { onInsert(sym.insert) }
            ) {
                Text(
                    text = sym.label,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = EduColors.DeepIndigo,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                )
            }
        }
    }
}
