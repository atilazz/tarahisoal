import {
  Math as DocxMath,
  MathCurlyBrackets,
  MathFraction,
  MathIntegral,
  MathLimitLower,
  MathRadical,
  MathRoundBrackets,
  MathRun,
  MathSquareBrackets,
  MathSubScript,
  MathSubSuperScript,
  MathSum,
  MathSuperScript,
  type MathComponent,
} from 'docx';
import { expandChemistryMacros } from './richTextMath';

const SYMBOL_MAP: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  Theta: 'Θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  Lambda: 'Λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  Pi: 'Π',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: 'Σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  Phi: 'Φ',
  chi: 'χ',
  psi: 'ψ',
  Psi: 'Ψ',
  omega: 'ω',
  Omega: 'Ω',
  pm: '±',
  mp: '∓',
  times: '×',
  cdot: '·',
  div: '÷',
  ast: '∗',
  star: '⋆',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  propto: '∝',
  infty: '∞',
  rightarrow: '→',
  to: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  rightleftharpoons: '⇌',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  iff: '⇔',
  partial: '∂',
  nabla: '∇',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  subseteq: '⊆',
  supset: '⊃',
  supseteq: '⊇',
  cup: '∪',
  cap: '∩',
  emptyset: '∅',
  varnothing: '∅',
  forall: '∀',
  exists: '∃',
  neg: '¬',
  land: '∧',
  lor: '∨',
  angle: '∠',
  perp: '⊥',
  parallel: '∥',
  triangle: '△',
  circ: '°',
  degree: '°',
  cdots: '⋯',
  ldots: '…',
  dots: '…',
  quad: '  ',
  qquad: '    ',
  ',': ' ',
  ';': ' ',
  ':': ' ',
  ' ': ' ',
  '%': '%',
  '{': '{',
  '}': '}',
  '|': '|',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  cot: 'cot',
  sec: 'sec',
  csc: 'csc',
  arcsin: 'arcsin',
  arccos: 'arccos',
  arctan: 'arctan',
  log: 'log',
  ln: 'ln',
  exp: 'exp',
  max: 'max',
  min: 'min',
  det: 'det',
  gcd: 'gcd',
  deg: 'deg',
};

interface ParserState {
  src: string;
  pos: number;
}

function skipWs(st: ParserState) {
  while (st.pos < st.src.length && /\s/.test(st.src[st.pos])) {
    st.pos++;
  }
}

function readBracedGroup(st: ParserState): string {
  skipWs(st);
  if (st.pos >= st.src.length) return '';
  if (st.src[st.pos] === '{') {
    st.pos++;
    let depth = 1;
    const start = st.pos;
    while (st.pos < st.src.length && depth > 0) {
      const ch = st.src[st.pos];
      if (ch === '\\') {
        st.pos += 2;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      if (depth > 0) st.pos++;
    }
    const content = st.src.slice(start, st.pos);
    if (st.pos < st.src.length && st.src[st.pos] === '}') st.pos++;
    return content;
  }
  // Single command or single char
  if (st.src[st.pos] === '\\') {
    const start = st.pos;
    st.pos++;
    if (st.pos < st.src.length && /[A-Za-z]/.test(st.src[st.pos])) {
      while (st.pos < st.src.length && /[A-Za-z]/.test(st.src[st.pos])) st.pos++;
    } else if (st.pos < st.src.length) {
      st.pos++;
    }
    return st.src.slice(start, st.pos);
  }
  return st.src[st.pos++] || '';
}

function readOptionalBracket(st: ParserState): string | null {
  skipWs(st);
  if (st.src[st.pos] !== '[') return null;
  st.pos++;
  let depth = 1;
  const start = st.pos;
  while (st.pos < st.src.length && depth > 0) {
    if (st.src[st.pos] === '[') depth++;
    else if (st.src[st.pos] === ']') depth--;
    if (depth > 0) st.pos++;
  }
  const content = st.src.slice(start, st.pos);
  if (st.pos < st.src.length && st.src[st.pos] === ']') st.pos++;
  return content;
}

function parseAtom(st: ParserState): MathComponent[] {
  skipWs(st);
  if (st.pos >= st.src.length) return [];
  const ch = st.src[st.pos];

  // Braced sub-expression
  if (ch === '{') {
    const inner = readBracedGroup(st);
    return parseLatexToComponents(inner);
  }

  // LaTeX command
  if (ch === '\\') {
    st.pos++;
    if (st.pos >= st.src.length) return [];
    let cmd = '';
    if (/[A-Za-z]/.test(st.src[st.pos])) {
      while (st.pos < st.src.length && /[A-Za-z]/.test(st.src[st.pos])) {
        cmd += st.src[st.pos++];
      }
    } else {
      cmd = st.src[st.pos++];
    }

    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
      const numStr = readBracedGroup(st);
      const denStr = readBracedGroup(st);
      const num = parseLatexToComponents(numStr);
      const den = parseLatexToComponents(denStr);
      return [
        new MathFraction({
          numerator: num.length > 0 ? num : [new MathRun(' ')],
          denominator: den.length > 0 ? den : [new MathRun(' ')],
        }),
      ];
    }

    if (cmd === 'sqrt') {
      const degStr = readOptionalBracket(st);
      const bodyStr = readBracedGroup(st);
      const body = parseLatexToComponents(bodyStr);
      const deg = degStr ? parseLatexToComponents(degStr) : undefined;
      return [
        new MathRadical({
          children: body.length > 0 ? body : [new MathRun(' ')],
          degree: deg && deg.length > 0 ? deg : undefined,
        }),
      ];
    }

    if (cmd === 'text' || cmd === 'mathrm' || cmd === 'mathbf' || cmd === 'textrm' || cmd === 'operatorname') {
      const txt = readBracedGroup(st);
      return [new MathRun(txt)];
    }

    if (cmd === 'vec') {
      const inner = readBracedGroup(st).trim();
      return [new MathRun(`${inner}\u20D7`)];
    }
    if (cmd === 'bar' || cmd === 'overline') {
      const inner = readBracedGroup(st).trim();
      return [new MathRun(`${inner}\u0304`)];
    }
    if (cmd === 'hat') {
      const inner = readBracedGroup(st).trim();
      return [new MathRun(`${inner}\u0302`)];
    }

    if (cmd === 'left') {
      skipWs(st);
      let openDelim = st.src[st.pos++] || '(';
      if (openDelim === '\\') {
        openDelim = st.src[st.pos++] || '{';
      }
      // Collect until matching \right
      let depth = 1;
      const start = st.pos;
      while (st.pos < st.src.length && depth > 0) {
        if (st.src.startsWith('\\left', st.pos)) {
          depth++;
          st.pos += 5;
          continue;
        }
        if (st.src.startsWith('\\right', st.pos)) {
          depth--;
          if (depth === 0) break;
          st.pos += 6;
          continue;
        }
        st.pos++;
      }
      const innerStr = st.src.slice(start, st.pos);
      let closeDelim = ')';
      if (st.src.startsWith('\\right', st.pos)) {
        st.pos += 6;
        skipWs(st);
        closeDelim = st.src[st.pos++] || ')';
        if (closeDelim === '\\') closeDelim = st.src[st.pos++] || '}';
      }
      const innerComp = parseLatexToComponents(innerStr);
      if (openDelim === '(' && closeDelim === ')') {
        return [new MathRoundBrackets({ children: innerComp })];
      }
      if (openDelim === '[' && closeDelim === ']') {
        return [new MathSquareBrackets({ children: innerComp })];
      }
      if (openDelim === '{' && closeDelim === '}') {
        return [new MathCurlyBrackets({ children: innerComp })];
      }
      const wrapped: MathComponent[] = [];
      if (openDelim !== '.') wrapped.push(new MathRun(openDelim));
      wrapped.push(...innerComp);
      if (closeDelim !== '.') wrapped.push(new MathRun(closeDelim));
      return wrapped;
    }

    if (cmd === 'sum' || cmd === 'int') {
      let sub: MathComponent[] | undefined;
      let sup: MathComponent[] | undefined;
      for (let pass = 0; pass < 2; pass++) {
        skipWs(st);
        if (st.src[st.pos] === '_') {
          st.pos++;
          sub = parseLatexToComponents(readBracedGroup(st));
        } else if (st.src[st.pos] === '^') {
          st.pos++;
          sup = parseLatexToComponents(readBracedGroup(st));
        }
      }
      if (cmd === 'sum') {
        return [
          new MathSum({
            children: [new MathRun(' ')],
            subScript: sub,
            superScript: sup,
          }),
        ];
      }
      return [
        new MathIntegral({
          children: [new MathRun(' ')],
          subScript: sub,
          superScript: sup,
        }),
      ];
    }

    if (cmd === 'lim') {
      skipWs(st);
      if (st.src[st.pos] === '_') {
        st.pos++;
        const limStr = readBracedGroup(st);
        const limComp = parseLatexToComponents(limStr);
        return [
          new MathLimitLower({
            children: [new MathRun('lim')],
            limit: limComp.length > 0 ? limComp : [new MathRun(' ')],
          }),
        ];
      }
      return [new MathRun('lim')];
    }

    if (cmd === 'begin') {
      const env = readBracedGroup(st).trim();
      const endTag = `\\end{${env}}`;
      const endIdx = st.src.indexOf(endTag, st.pos);
      if (endIdx !== -1) {
        const body = st.src.slice(st.pos, endIdx).trim();
        st.pos = endIdx + endTag.length;
        const rowStrs = body.split(/\\\\/).map((r) =>
          r
            .split('&')
            .map((cell) => cell.trim())
            .join('  ')
        );
        const joined = rowStrs.join(' ; ');
        const inner = parseLatexToComponents(joined);
        if (env === 'pmatrix') return [new MathRoundBrackets({ children: inner })];
        if (env === 'bmatrix') return [new MathSquareBrackets({ children: inner })];
        if (env === 'cases') return [new MathCurlyBrackets({ children: inner })];
        return inner;
      }
    }

    if (SYMBOL_MAP[cmd] !== undefined) {
      return [new MathRun(SYMBOL_MAP[cmd])];
    }

    return [new MathRun(cmd)];
  }

  // Plain characters: collect a run of plain chars stopping before special tokens
  let run = '';
  const first = st.src[st.pos];
  // If single variable/digit could be followed by ^ or _, keep single char when followed by ^ or _
  if (/[A-Za-z0-9]/.test(first)) {
    let idx = st.pos;
    while (idx < st.src.length && /[A-Za-z0-9.]/.test(st.src[idx])) idx++;
    // If immediately followed by _ or ^, emit preceding chars then keep last char as script base
    if (idx < st.src.length && (st.src[idx] === '_' || st.src[idx] === '^') && idx - st.pos > 1) {
      // Split off all except last char (unless it's a multi-digit number like 10^5 -> keep 10 together!)
      const token = st.src.slice(st.pos, idx);
      if (/^\d+$/.test(token)) {
        st.pos = idx;
        return [new MathRun(token)];
      }
      run = st.src.slice(st.pos, idx - 1);
      st.pos = idx - 1;
      return [new MathRun(run)];
    }
    st.pos = idx;
    return [new MathRun(st.src.slice(st.pos - (idx - (st.pos - (idx - st.pos))), st.pos))];
  }

  // Operators & punctuation
  st.pos++;
  if (first === '-') return [new MathRun('−')];
  return [new MathRun(first)];
}

export function parseLatexToComponents(latex: string): MathComponent[] {
  const st: ParserState = { src: latex.trim(), pos: 0 };
  const result: MathComponent[] = [];

  while (st.pos < st.src.length) {
    skipWs(st);
    if (st.pos >= st.src.length) break;

    // Handle leading pre-superscript/subscript like ^{12}_{6}C
    if (st.src[st.pos] === '^' || st.src[st.pos] === '_') {
      const isSup = st.src[st.pos++] === '^';
      const script = parseLatexToComponents(readBracedGroup(st));
      const base = [new MathRun(' ')];
      result.push(
        isSup
          ? new MathSuperScript({ children: base, superScript: script })
          : new MathSubScript({ children: base, subScript: script })
      );
      continue;
    }

    const base = parseAtomFixed(st);
    if (base.length === 0) break;

    let sub: MathComponent[] | undefined;
    let sup: MathComponent[] | undefined;

    for (let pass = 0; pass < 2; pass++) {
      skipWs(st);
      if (st.pos < st.src.length && st.src[st.pos] === '_' && !sub) {
        st.pos++;
        sub = parseLatexToComponents(readBracedGroup(st));
      } else if (st.pos < st.src.length && st.src[st.pos] === '^' && !sup) {
        st.pos++;
        sup = parseLatexToComponents(readBracedGroup(st));
      }
    }

    if (sub && sup) {
      result.push(
        new MathSubSuperScript({
          children: base,
          subScript: sub,
          superScript: sup,
        })
      );
    } else if (sup) {
      result.push(
        new MathSuperScript({
          children: base,
          superScript: sup,
        })
      );
    } else if (sub) {
      result.push(
        new MathSubScript({
          children: base,
          subScript: sub,
        })
      );
    } else {
      result.push(...base);
    }
  }

  return result;
}

function parseAtomFixed(st: ParserState): MathComponent[] {
  skipWs(st);
  if (st.pos >= st.src.length) return [];
  const ch = st.src[st.pos];
  if (/[A-Za-z0-9]/.test(ch)) {
    const start = st.pos;
    let idx = start;
    while (idx < st.src.length && /[A-Za-z0-9.]/.test(st.src[idx])) idx++;
    const token = st.src.slice(start, idx);
    if (idx < st.src.length && (st.src[idx] === '_' || st.src[idx] === '^') && token.length > 1) {
      if (/^\d+(\.\d+)?$/.test(token)) {
        st.pos = idx;
        return [new MathRun(token)];
      }
      st.pos = idx - 1;
      return [new MathRun(token.slice(0, -1))];
    }
    st.pos = idx;
    return [new MathRun(token)];
  }
  return parseAtom(st);
}

/**
 * Converts a LaTeX math/physics/chemistry expression into a native Microsoft Word OMML Math node.
 */
export function buildDocxOmmlMath(latex: string): DocxMath {
  try {
    const expanded = expandChemistryMacros(latex);
    const components = parseLatexToComponents(expanded);
    return new DocxMath({
      children: components.length > 0 ? components : [new MathRun(expanded)],
    });
  } catch {
    return new DocxMath({
      children: [new MathRun(latex)],
    });
  }
}
