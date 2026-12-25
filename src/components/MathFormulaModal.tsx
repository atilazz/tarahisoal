import React, { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardPaste, Copy, Plus, Search, Sparkles, X } from 'lucide-react';
import { normalizePastedFormula, renderKaTeXHtml } from '../utils/richTextMath';

type FormulaTopTab = 'math' | 'chemistry' | 'latex';
type MathSubCategory =
  | 'popular'
  | 'basic'
  | 'calculus'
  | 'geometry'
  | 'physics'
  | 'sets';

interface FormulaPreset {
  label: string;
  latex: string;
  cat?: MathSubCategory;
  keywords?: string;
}

const MATH_SUB_TABS: Array<{ id: MathSubCategory; label: string }> = [
  { id: 'popular', label: 'پرکاربرد' },
  { id: 'basic', label: 'پایه و جبر' },
  { id: 'calculus', label: 'حسابان' },
  { id: 'geometry', label: 'مثلثات و هندسه' },
  { id: 'physics', label: 'بردار و فیزیک' },
  { id: 'sets', label: 'مجموعه و آمار' },
];

const MATH_PRESETS: FormulaPreset[] = [
  // پرکاربرد
  { cat: 'popular', label: 'کسر', latex: '\\frac{a}{b}', keywords: 'fraction kasr' },
  { cat: 'popular', label: 'رادیکال', latex: '\\sqrt{x}', keywords: 'sqrt root' },
  { cat: 'popular', label: 'ریشه nام', latex: '\\sqrt[n]{x}', keywords: 'nth root' },
  { cat: 'popular', label: 'توان', latex: 'x^{2}', keywords: 'power square' },
  { cat: 'popular', label: 'اندیس', latex: 'x_{n}', keywords: 'subscript index' },
  { cat: 'popular', label: 'توان و اندیس', latex: 'x_{i}^{2}', keywords: 'sub sup' },
  { cat: 'popular', label: 'معادله درجه ۲', latex: 'ax^{2} + bx + c = 0', keywords: 'quadratic' },
  { cat: 'popular', label: 'فرمول ریشه', latex: 'x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}', keywords: 'delta quadratic' },
  { cat: 'popular', label: 'قدرمطلق', latex: '|x - a| \\le b', keywords: 'abs' },
  { cat: 'popular', label: 'تابع ضابطه‌ای', latex: 'f(x) = \\begin{cases} x^{2} & x \\ge 0 \\\\ -x & x < 0 \\end{cases}', keywords: 'piecewise cases' },
  { cat: 'popular', label: 'دستگاه معادلات', latex: '\\begin{cases} 2x + y = 5 \\\\ x - y = 1 \\end{cases}', keywords: 'system' },
  { cat: 'popular', label: 'ماتریس ۲×۲', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', keywords: 'matrix' },
  { cat: 'popular', label: 'دترمینان', latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix} = ad - bc', keywords: 'det matrix' },
  { cat: 'popular', label: 'ترکیب (انتخاب)', latex: '\\binom{n}{k} = \\frac{n!}{k!(n-k)!}', keywords: 'binom combination' },
  { cat: 'popular', label: 'براکت (جزء صحیح)', latex: '[x] = n \\iff n \\le x < n + 1', keywords: 'floor bracket' },
  { cat: 'popular', label: 'پرانتز بزرگ کسری', latex: '\\left(\\frac{x+1}{x-1}\\right)^{2}', keywords: 'parens' },

  // پایه و جبر
  { cat: 'basic', label: 'اتحاد مربع مجموع', latex: '(a + b)^{2} = a^{2} + 2ab + b^{2}', keywords: 'algebra identity' },
  { cat: 'basic', label: 'اتحاد مزدوج', latex: 'a^{2} - b^{2} = (a - b)(a + b)', keywords: 'difference squares' },
  { cat: 'basic', label: 'اتحاد مکعب', latex: '(a + b)^{3} = a^{3} + 3a^{2}b + 3ab^{2} + b^{3}', keywords: 'cube' },
  { cat: 'basic', label: 'چاق و لاغر', latex: 'a^{3} - b^{3} = (a - b)(a^{2} + ab + b^{2})', keywords: 'cube diff' },
  { cat: 'basic', label: 'لگاریتم پایه a', latex: '\\log_{a}(x) = y \\iff a^{y} = x', keywords: 'log' },
  { cat: 'basic', label: 'لگاریتم طبیعی', latex: '\\ln(e^{x}) = x', keywords: 'ln natural' },
  { cat: 'basic', label: 'قوانین لگاریتم', latex: '\\log(xy) = \\log x + \\log y', keywords: 'log rule' },
  { cat: 'basic', label: 'دنباله حسابی', latex: 'a_{n} = a_{1} + (n - 1)d', keywords: 'arithmetic sequence' },
  { cat: 'basic', label: 'مجموع حسابی', latex: 'S_{n} = \\frac{n}{2}(a_{1} + a_{n})', keywords: 'arithmetic sum' },
  { cat: 'basic', label: 'دنباله هندسی', latex: 'a_{n} = a_{1} \\cdot r^{n-1}', keywords: 'geometric sequence' },
  { cat: 'basic', label: 'مجموع هندسی', latex: 'S_{n} = a_{1}\\frac{r^{n} - 1}{r - 1}', keywords: 'geometric sum' },
  { cat: 'basic', label: 'دلتای معادله', latex: '\\Delta = b^{2} - 4ac', keywords: 'discriminant' },
  { cat: 'basic', label: 'عدد مختلط', latex: 'z = a + bi,\\quad |z| = \\sqrt{a^{2} + b^{2}}', keywords: 'complex' },
  { cat: 'basic', label: 'نامساوی دوطرفه', latex: '-3 < 2x - 1 \\le 7', keywords: 'inequality' },
  { cat: 'basic', label: 'تبدیل توان کسری', latex: 'a^{\\frac{m}{n}} = \\sqrt[n]{a^{m}}', keywords: 'fractional exponent' },
  { cat: 'basic', label: 'بسط دوجمله‌ای', latex: '(a+b)^{n} = \\sum_{k=0}^{n} \\binom{n}{k} a^{n-k}b^{k}', keywords: 'binomial' },

  // حسابان (کامل مطابق تصویر ۶ و فراتر)
  { cat: 'calculus', label: 'مجموع (سیگما)', latex: '\\sum_{i=1}^{n} x_{i}', keywords: 'sigma sum' },
  { cat: 'calculus', label: 'حاصل‌ضرب (پای)', latex: '\\prod_{i=1}^{n} x_{i}', keywords: 'prod product' },
  { cat: 'calculus', label: 'انتگرال معین', latex: '\\int_{a}^{b} f(x)\\,dx', keywords: 'integral definite' },
  { cat: 'calculus', label: 'حد (Limit)', latex: '\\lim_{x \\to a} f(x)', keywords: 'limit' },
  { cat: 'calculus', label: 'مشتق', latex: '\\frac{d}{dx}\\,f(x)', keywords: 'derivative' },
  { cat: 'calculus', label: 'مشتق جزئی', latex: '\\partial', keywords: 'partial' },
  { cat: 'calculus', label: 'انتگرال نامعین', latex: '\\int f(x)\\,dx', keywords: 'indefinite integral' },
  { cat: 'calculus', label: 'انتگرال دوگانه', latex: '\\iint_{D} f(x,y)\\,dA', keywords: 'double integral' },
  { cat: 'calculus', label: 'انتگرال سه‌گانه', latex: '\\iiint_{V} f(x,y,z)\\,dV', keywords: 'triple integral' },
  { cat: 'calculus', label: 'انتگرال بسته', latex: '\\oint_{C} \\vec{F}\\cdot d\\vec{r}', keywords: 'closed contour integral' },
  { cat: 'calculus', label: 'مشتق مرتبه دلخواه', latex: '\\frac{d^{n}y}{dx^{n}}', keywords: 'higher derivative' },
  { cat: 'calculus', label: 'کسر مشتق جزئی', latex: '\\frac{\\partial f}{\\partial x}', keywords: 'partial fraction' },
  { cat: 'calculus', label: 'حد راست', latex: '\\lim_{x \\to a^{+}} f(x)', keywords: 'right limit' },
  { cat: 'calculus', label: 'حد چپ', latex: '\\lim_{x \\to a^{-}} f(x)', keywords: 'left limit' },
  { cat: 'calculus', label: 'مجموع نامتناهی', latex: '\\sum_{n=1}^{\\infty} a_{n}', keywords: 'infinite series' },
  { cat: 'calculus', label: 'حد معروف سینوس', latex: '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1', keywords: 'sin limit' },
  { cat: 'calculus', label: 'تعریف مشتق', latex: "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}", keywords: 'definition derivative' },
  { cat: 'calculus', label: 'قانون زنجیره‌ای', latex: '\\frac{dy}{dx} = \\frac{dy}{du} \\cdot \\frac{du}{dx}', keywords: 'chain rule' },

  // مثلثات و هندسه
  { cat: 'geometry', label: 'رابطه فیثاغورس مثلثاتی', latex: '\\sin^{2}\\theta + \\cos^{2}\\theta = 1', keywords: 'trig sin cos' },
  { cat: 'geometry', label: 'سینوس مجموع', latex: '\\sin(\\alpha \\pm \\beta) = \\sin\\alpha\\cos\\beta \\pm \\cos\\alpha\\sin\\beta', keywords: 'trig sum' },
  { cat: 'geometry', label: 'کسینوس دو برابر', latex: '\\cos 2\\theta = \\cos^{2}\\theta - \\sin^{2}\\theta', keywords: 'double angle' },
  { cat: 'geometry', label: 'تانژانت', latex: '\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta}', keywords: 'tan' },
  { cat: 'geometry', label: 'زاویه و عمود', latex: '\\angle ABC = 90^{\\circ},\\; AB \\perp BC', keywords: 'angle perpendicular' },
  { cat: 'geometry', label: 'موازی و متشابه', latex: 'AB \\parallel CD,\\; \\triangle ABC \\sim \\triangle DEF', keywords: 'parallel similar triangle' },
  { cat: 'geometry', label: 'همنهشتی مثلث', latex: '\\triangle ABC \\cong \\triangle A\'B\'C\'', keywords: 'congruent' },
  { cat: 'geometry', label: 'قضیه فیثاغورس', latex: 'a^{2} + b^{2} = c^{2}', keywords: 'pythagoras' },
  { cat: 'geometry', label: 'فاصله دو نقطه', latex: 'd = \\sqrt{(x_{2}-x_{1})^{2} + (y_{2}-y_{1})^{2}}', keywords: 'distance' },
  { cat: 'geometry', label: 'شیب خط', latex: 'm = \\frac{y_{2} - y_{1}}{x_{2} - x_{1}}', keywords: 'slope' },
  { cat: 'geometry', label: 'معادله دایره', latex: '(x - h)^{2} + (y - k)^{2} = r^{2}', keywords: 'circle' },
  { cat: 'geometry', label: 'قانون کسینوس‌ها', latex: 'c^{2} = a^{2} + b^{2} - 2ab\\cos C', keywords: 'law cosines' },
  { cat: 'geometry', label: 'قانون سینوس‌ها', latex: '\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R', keywords: 'law sines' },
  { cat: 'geometry', label: 'حجم کره و استوانه', latex: 'V = \\frac{4}{3}\\pi r^{3},\\quad S = 4\\pi r^{2}', keywords: 'sphere volume' },

  // بردار و فیزیک
  { cat: 'physics', label: 'قانون دوم نیوتن', latex: '\\vec{F} = m\\vec{a}', keywords: 'newton force' },
  { cat: 'physics', label: 'سرعت متوسط', latex: 'v = \\frac{\\Delta x}{\\Delta t}', keywords: 'velocity' },
  { cat: 'physics', label: 'شتاب متوسط', latex: 'a = \\frac{\\Delta v}{\\Delta t}', keywords: 'acceleration' },
  { cat: 'physics', label: 'معادله حرکت', latex: 'x = \\frac{1}{2}at^{2} + v_{0}t + x_{0}', keywords: 'kinematics' },
  { cat: 'physics', label: 'انرژی جنبشی', latex: 'K = \\frac{1}{2}mv^{2}', keywords: 'kinetic energy' },
  { cat: 'physics', label: 'انرژی پتانسیل', latex: 'U = mgh', keywords: 'potential energy' },
  { cat: 'physics', label: 'قانون اهم', latex: 'V = I \\cdot R', keywords: 'ohm circuit' },
  { cat: 'physics', label: 'توان الکتریکی', latex: 'P = V \\cdot I = \\frac{V^{2}}{R} = R I^{2}', keywords: 'power' },
  { cat: 'physics', label: 'مقاومت موازی', latex: '\\frac{1}{R_{t}} = \\frac{1}{R_{1}} + \\frac{1}{R_{2}}', keywords: 'parallel resistor' },
  { cat: 'physics', label: 'قانون کولن', latex: 'F = k\\frac{|q_{1}q_{2}|}{r^{2}}', keywords: 'coulomb' },
  { cat: 'physics', label: 'ضرب داخلی بردار', latex: '\\vec{a} \\cdot \\vec{b} = |\\vec{a}||\\vec{b}|\\cos\\theta', keywords: 'dot product vector' },
  { cat: 'physics', label: 'ضرب خارجی بردار', latex: '|\\vec{a} \\times \\vec{b}| = |\\vec{a}||\\vec{b}|\\sin\\theta', keywords: 'cross product' },
  { cat: 'physics', label: 'عدسی و آینه', latex: '\\frac{1}{f} = \\frac{1}{p} + \\frac{1}{q}', keywords: 'lens optics' },
  { cat: 'physics', label: 'موج و بسامد', latex: 'v = \\lambda f', keywords: 'wave frequency' },
  { cat: 'physics', label: 'گرما و ظرفیت', latex: 'Q = mc\\Delta\\theta', keywords: 'heat thermal' },
  { cat: 'physics', label: 'فشار مایع', latex: 'P = \\rho gh', keywords: 'pressure fluid' },

  // مجموعه و آمار
  { cat: 'sets', label: 'اجتماع و اشتراک', latex: 'A \\cup B,\\quad A \\cap B', keywords: 'union intersection' },
  { cat: 'sets', label: 'زیرمجموعه و عضویت', latex: 'x \\in A,\\; A \\subseteq B,\\; A \\cap B = \\emptyset', keywords: 'subset empty' },
  { cat: 'sets', label: 'مجموعه اعداد', latex: '\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{Q} \\subset \\mathbb{R}', keywords: 'numbers real' },
  { cat: 'sets', label: 'سورهای منطقی', latex: '\\forall x \\in \\mathbb{R},\\; \\exists y : y > x', keywords: 'logic quantifier' },
  { cat: 'sets', label: 'میانگین آماری', latex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_{i}', keywords: 'mean average' },
  { cat: 'sets', label: 'واریانس', latex: '\\sigma^{2} = \\frac{1}{n}\\sum_{i=1}^{n}(x_{i} - \\bar{x})^{2}', keywords: 'variance' },
  { cat: 'sets', label: 'انحراف معیار', latex: '\\sigma = \\sqrt{\\frac{\\sum (x_{i}-\\bar{x})^{2}}{n}}', keywords: 'std deviation' },
  { cat: 'sets', label: 'احتمال شرطی', latex: 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}', keywords: 'probability bayes' },
  { cat: 'sets', label: 'قانون اجتماع احتمال', latex: 'P(A \\cup B) = P(A) + P(B) - P(A \\cap B)', keywords: 'probability union' },
  { cat: 'sets', label: 'توزیع دوجمله‌ای', latex: 'P(X=k) = \\binom{n}{k}p^{k}(1-p)^{n-k}', keywords: 'binomial prob' },
];

const CHEM_COMPOUNDS: FormulaPreset[] = [
  { label: 'آب', latex: '\\text{H}_{2}\\text{O}', keywords: 'water h2o' },
  { label: 'کربن دی‌اکسید', latex: '\\text{CO}_{2}', keywords: 'co2' },
  { label: 'سولفوریک اسید', latex: '\\text{H}_{2}\\text{SO}_{4}', keywords: 'h2so4 acid' },
  { label: 'آمونیاک', latex: '\\text{NH}_{3}', keywords: 'nh3 ammonia' },
  { label: 'گلوکز', latex: '\\text{C}_{6}\\text{H}_{12}\\text{O}_{6}', keywords: 'glucose c6h12o6' },
  { label: 'هیدروکلریک اسید', latex: '\\text{HCl}', keywords: 'hcl' },
  { label: 'نیتریک اسید', latex: '\\text{HNO}_{3}', keywords: 'hno3' },
  { label: 'سدیم هیدروکسید', latex: '\\text{NaOH}', keywords: 'naoh base' },
  { label: 'کلسیم کربنات', latex: '\\text{CaCO}_{3}', keywords: 'caco3' },
  { label: 'یون سولفات', latex: '\\text{SO}_{4}^{2-}', keywords: 'so4 ion' },
  { label: 'یون آمونیوم', latex: '\\text{NH}_{4}^{+}', keywords: 'nh4 ion' },
  { label: 'یون آهن (III)', latex: '\\text{Fe}^{3+}', keywords: 'fe3+ iron' },
];

const CHEM_REACTIONS: FormulaPreset[] = [
  { label: 'تشکیل آب', latex: '2\\,\\text{H}_{2} + \\text{O}_{2} \\longrightarrow 2\\,\\text{H}_{2}\\text{O}', keywords: 'water formation' },
  { label: 'سوختن متان', latex: '\\text{CH}_{4} + 2\\,\\text{O}_{2} \\longrightarrow \\text{CO}_{2} + 2\\,\\text{H}_{2}\\text{O}', keywords: 'methane combustion' },
  { label: 'واکنش تعادلی (هابر)', latex: '\\text{N}_{2} + 3\\,\\text{H}_{2} \\rightleftharpoons 2\\,\\text{NH}_{3}', keywords: 'haber equilibrium' },
  { label: 'واکنش با حالت مواد', latex: '\\text{Zn}\\,(s) + 2\\,\\text{HCl}\\,(aq) \\longrightarrow \\text{ZnCl}_{2}\\,(aq) + \\text{H}_{2}\\,(g)', keywords: 'zinc hcl states' },
  { label: 'تجزیه گرمایی', latex: '\\text{CaCO}_{3}\\,(s) \\xrightarrow{\\Delta} \\text{CaO}\\,(s) + \\text{CO}_{2}\\,(g)', keywords: 'thermal decomposition heat' },
  { label: 'واکنش با کاتالیزگر', latex: '2\\,\\text{SO}_{2} + \\text{O}_{2} \\xrightarrow{\\text{V}_{2}\\text{O}_{5}} 2\\,\\text{SO}_{3}', keywords: 'catalyst contact' },
  { label: 'یونش اسید قوی', latex: '\\text{HCl}\\,(aq) \\longrightarrow \\text{H}^{+}\\,(aq) + \\text{Cl}^{-}\\,(aq)', keywords: 'acid ionization' },
  { label: 'خنثی‌شدن اسید و باز', latex: '\\text{HCl}\\,(aq) + \\text{NaOH}\\,(aq) \\longrightarrow \\text{NaCl}\\,(aq) + \\text{H}_{2}\\text{O}\\,(l)', keywords: 'neutralization' },
  { label: 'فتوسنتز', latex: '6\\,\\text{CO}_{2} + 6\\,\\text{H}_{2}\\text{O} \\xrightarrow{\\text{نور}} \\text{C}_{6}\\text{H}_{12}\\text{O}_{6} + 6\\,\\text{O}_{2}', keywords: 'photosynthesis' },
  { label: 'زنگ‌زدن آهن', latex: '4\\,\\text{Fe}\\,(s) + 3\\,\\text{O}_{2}\\,(g) \\longrightarrow 2\\,\\text{Fe}_{2}\\text{O}_{3}\\,(s)', keywords: 'rust iron' },
  { label: 'واکنش رسوبی', latex: '\\text{AgNO}_{3}\\,(aq) + \\text{NaCl}\\,(aq) \\longrightarrow \\text{AgCl}\\,(s)\\downarrow + \\text{NaNO}_{3}\\,(aq)', keywords: 'precipitate agcl' },
  { label: 'برقکافت آب', latex: '2\\,\\text{H}_{2}\\text{O}\\,(l) \\xrightarrow{\\text{الکتریسیته}} 2\\,\\text{H}_{2}\\,(g)\\uparrow + \\text{O}_{2}\\,(g)\\uparrow', keywords: 'electrolysis' },
  { label: 'تجزیه آب اکسیژنه', latex: '2\\,\\text{H}_{2}\\text{O}_{2}\\,(aq) \\xrightarrow{\\text{MnO}_{2}} 2\\,\\text{H}_{2}\\text{O}\\,(l) + \\text{O}_{2}\\,(g)', keywords: 'peroxide catalyst' },
  { label: 'یونش اسید ضعیف (استیک)', latex: '\\text{CH}_{3}\\text{COOH}\\,(aq) \\rightleftharpoons \\text{CH}_{3}\\text{COO}^{-}\\,(aq) + \\text{H}^{+}\\,(aq)', keywords: 'weak acid' },
  { label: 'سوختن اتانول', latex: '\\text{C}_{2}\\text{H}_{5}\\text{OH} + 3\\,\\text{O}_{2} \\longrightarrow 2\\,\\text{CO}_{2} + 3\\,\\text{H}_{2}\\text{O}', keywords: 'ethanol combustion' },
  { label: 'واکنش استری‌شدن', latex: '\\text{RCOOH} + \\text{R\'OH} \\xrightleftharpoons{\\text{H}^{+}} \\text{RCOOR\'} + \\text{H}_{2}\\text{O}', keywords: 'esterification organic' },
  { label: 'نیم‌واکنش اکسایش روی', latex: '\\text{Zn}\\,(s) \\longrightarrow \\text{Zn}^{2+}\\,(aq) + 2e^{-}', keywords: 'oxidation redox' },
  { label: 'نیم‌واکنش کاهش مس', latex: '\\text{Cu}^{2+}\\,(aq) + 2e^{-} \\longrightarrow \\text{Cu}\\,(s)', keywords: 'reduction redox' },
  { label: 'تعادل آب و هیدرونیوم', latex: '2\\,\\text{H}_{2}\\text{O}\\,(l) \\rightleftharpoons \\text{H}_{3}\\text{O}^{+}\\,(aq) + \\text{OH}^{-}\\,(aq)', keywords: 'autoionization kw' },
  { label: 'آنتالپی و گرماشیمی', latex: '\\Delta H = -286\\,\\text{kJ/mol},\\quad K_{c} = \\frac{[\\text{C}]^{c}[\\text{D}]^{d}}{[\\text{A}]^{a}[\\text{B}]^{b}}', keywords: 'enthalpy kc' },
  { label: 'pH و گاز کامل', latex: '\\text{pH} = -\\log[\\text{H}^{+}],\\quad PV = nRT', keywords: 'ph gas' },
  { label: 'نماد ایزوتوپ (عدد اتمی/جرمی)', latex: '^{12}_{6}\\text{C},\\quad ^{23}_{11}\\text{Na}^{+}', keywords: 'isotope atomic mass' },
];

const CHEM_QUICK_BUTTONS: Array<{ label: string; insert: string }> = [
  { label: '→', insert: ' -> ' },
  { label: '⇌', insert: ' <=> ' },
  { label: 'Δ→', insert: ' ->[Δ] ' },
  { label: 'متن →', insert: ' ->[کاتالیزگر] ' },
  { label: '+', insert: ' + ' },
  { label: '(s)', insert: '(s)' },
  { label: '(l)', insert: '(l)' },
  { label: '(g)', insert: '(g)' },
  { label: '(aq)', insert: '(aq)' },
  { label: '↑', insert: '↑' },
  { label: '↓', insert: '↓' },
  { label: '^+', insert: '^+' },
  { label: '^-', insert: '^-' },
  { label: '^2+', insert: '^2+' },
  { label: '^2-', insert: '^2-' },
  { label: 'e⁻', insert: 'e^-' },
  { label: '·H2O', insert: '·H2O' },
];

const QUICK_MATH_SYMBOLS: Array<{ display: string; insert: string }> = [
  { display: '±', insert: '\\pm ' },
  { display: '×', insert: '\\times ' },
  { display: '÷', insert: '\\div ' },
  { display: '·', insert: '\\cdot ' },
  { display: '≤', insert: '\\le ' },
  { display: '≥', insert: '\\ge ' },
  { display: '≠', insert: '\\neq ' },
  { display: '≈', insert: '\\approx ' },
  { display: '∞', insert: '\\infty ' },
  { display: '→', insert: '\\rightarrow ' },
  { display: '⇒', insert: '\\Rightarrow ' },
  { display: '⇔', insert: '\\iff ' },
  { display: 'π', insert: '\\pi ' },
  { display: 'θ', insert: '\\theta ' },
  { display: 'α', insert: '\\alpha ' },
  { display: 'β', insert: '\\beta ' },
  { display: 'Δ', insert: '\\Delta ' },
  { display: '∂', insert: '\\partial ' },
  { display: 'Ω', insert: '\\Omega ' },
  { display: 'μ', insert: '\\mu ' },
  { display: 'λ', insert: '\\lambda ' },
  { display: '°', insert: '^{\\circ}' },
  { display: '∈', insert: '\\in ' },
  { display: '∪', insert: '\\cup ' },
  { display: '∩', insert: '\\cap ' },
];

/** Converts natural chemistry shorthand like "2H2 + O2 ->[Δ] 2H2O(g)" into clean KaTeX LaTeX */
export function convertChemistryShorthandToLatex(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  // If user already typed LaTeX commands, keep as-is
  if (/\\(?:text|frac|longrightarrow|xrightarrow|rightleftharpoons|ce)\b/.test(input)) {
    return input;
  }

  let s = input;
  // Normalize unicode arrows / signs
  s = s.replace(/⇌/g, ' <=> ').replace(/⟶|→/g, ' -> ');
  // Arrow with label ->[label] or <=>[label]
  s = s.replace(/<=>\s*\[([^\]]+)\]/g, (_m, lbl) => {
    const inner = lbl.trim() === 'Δ' ? '\\Delta' : `\\text{${lbl.trim()}}`;
    return ` \\xrightleftharpoons{${inner}} `;
  });
  s = s.replace(/->\s*\[([^\]]+)\]/g, (_m, lbl) => {
    const inner = lbl.trim() === 'Δ' ? '\\Delta' : `\\text{${lbl.trim()}}`;
    return ` \\xrightarrow{${inner}} `;
  });
  s = s.replace(/<=>/g, ' \\rightleftharpoons ');
  s = s.replace(/->/g, ' \\longrightarrow ');
  s = s.replace(/↑/g, '\\uparrow ').replace(/↓/g, '\\downarrow ');
  s = s.replace(/·/g, '\\cdot ');

  // Convert element formulas token-by-token outside existing backslash commands
  const parts = s.split(/(\s+|\\(?:longrightarrow|rightleftharpoons|xrightarrow\{[^}]*\}|xrightleftharpoons\{[^}]*\}|uparrow|downarrow|cdot))/g);
  return parts
    .map((part) => {
      if (!part || /^\s+$/.test(part) || part.startsWith('\\')) return part;
      if (part === '+' || part === '=') return part;
      // Standalone e^-
      if (/^(\d*)e\^?-$/i.test(part)) {
        const m = part.match(/^(\d*)e\^?-$/i)!;
        return `${m[1] ? `${m[1]}\\,` : ''}e^{-}`;
      }
      // Match optional leading coefficient + chemical species + optional state + optional charge
      const m = part.match(/^(\d+)?([A-Za-z0-9()[\]]+?)(?:\^([0-9]*[+-]))?(\((?:s|l|g|aq)\))?$/);
      if (!m) return part;
      const [, coeff, body, charge, state] = m;
      if (!/[A-Z]/.test(body)) return part;
      // Turn letters into \text{...} and digits after letters/parens into subscripts
      const formattedBody = body
        .replace(/([A-Za-z]+)/g, '\\text{$1}')
        .replace(/(\}|[)\]])(\d+)/g, '$1_{$2}');
      const coeffStr = coeff ? `${coeff}\\,` : '';
      const chargeStr = charge ? `^{${charge}}` : '';
      const stateStr = state ? `\\,(${state.slice(1, -1)})` : '';
      return `${coeffStr}${formattedBody}${chargeStr}${stateStr}`;
    })
    .join('')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

type FormulaAlign = 'left' | 'center' | 'right';

interface MathFormulaModalProps {
  open: boolean;
  targetLabel?: string;
  initialLatex?: string;
  initialDisplayMode?: boolean;
  initialAlign?: FormulaAlign;
  isEditing?: boolean;
  onClose: () => void;
  onInsert: (wrappedFormula: string) => void;
}

export const MathFormulaModal: React.FC<MathFormulaModalProps> = ({
  open,
  targetLabel,
  initialLatex,
  initialDisplayMode = false,
  initialAlign = 'left',
  isEditing = false,
  onClose,
  onInsert,
}) => {
  const [topTab, setTopTab] = useState<FormulaTopTab>('math');
  const [mathSub, setMathSub] = useState<MathSubCategory>('popular');
  const [searchQuery, setSearchQuery] = useState('');
  const [latex, setLatex] = useState(initialLatex ?? '\\frac{a + b}{2}');
  const [chemInput, setChemInput] = useState('2H2 + O2 -> 2H2O');
  const [pasteInput, setPasteInput] = useState('');
  const [displayMode, setDisplayMode] = useState(Boolean(initialDisplayMode));
  const [formulaAlign, setFormulaAlign] = useState<FormulaAlign>(initialAlign);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTopTab('math');
    setSearchQuery('');
    setPasteInput('');
    setCopied(false);
    setLatex(initialLatex !== undefined ? initialLatex : '\\frac{a + b}{2}');
    setDisplayMode(Boolean(initialDisplayMode));
    setFormulaAlign(initialAlign === 'center' || initialAlign === 'right' ? initialAlign : 'left');
  }, [open, initialLatex, initialDisplayMode, initialAlign, isEditing]);

  const activeLatex = useMemo(() => {
    if (topTab === 'chemistry') {
      return chemInput.trim() ? convertChemistryShorthandToLatex(chemInput) : latex;
    }
    return latex;
  }, [topTab, chemInput, latex]);

  const previewHtml = useMemo(() => {
    const clean = activeLatex.trim();
    if (!clean) return '';
    return renderKaTeXHtml(clean, displayMode);
  }, [activeLatex, displayMode]);

  const filteredMathPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return MATH_PRESETS.filter(
        (p) =>
          p.label.toLowerCase().includes(q) ||
          p.latex.toLowerCase().includes(q) ||
          (p.keywords || '').toLowerCase().includes(q)
      );
    }
    return MATH_PRESETS.filter((p) => p.cat === mathSub);
  }, [mathSub, searchQuery]);

  const filteredChemCompounds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CHEM_COMPOUNDS;
    return CHEM_COMPOUNDS.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.latex.toLowerCase().includes(q) ||
        (p.keywords || '').toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredChemReactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CHEM_REACTIONS;
    return CHEM_REACTIONS.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.latex.toLowerCase().includes(q) ||
        (p.keywords || '').toLowerCase().includes(q)
    );
  }, [searchQuery]);

  if (!open) return null;

  const handleSmartPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const htmlClip = e.clipboardData.getData('text/html');
    const textClip = e.clipboardData.getData('text/plain');
    const source =
      htmlClip && /<(?:[a-z]+:)?math[\s>]/i.test(htmlClip) ? htmlClip : textClip;
    if (!source) return;
    e.preventDefault();
    setPasteInput(source);
    const converted = normalizePastedFormula(source);
    if (converted) setLatex(converted);
  };

  const buildWrappedFormula = (clean: string, forInsert: boolean) => {
    if (!displayMode) return `$${clean}$`;
    const core =
      formulaAlign === 'center'
        ? `[[CENTER]]$$${clean}$$[[/CENTER]]`
        : formulaAlign === 'right'
          ? `[[RIGHT]]$$${clean}$$[[/RIGHT]]`
          : `$$${clean}$$`;
    return forInsert ? `\n${core}\n` : core;
  };

  const handleCopyLatex = async () => {
    const clean = activeLatex.trim();
    if (!clean) return;
    const wrapped = buildWrappedFormula(clean, false);
    try {
      await navigator.clipboard.writeText(wrapped);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleInsertClick = () => {
    const clean = activeLatex.trim();
    if (!clean) return;
    const wrapped = buildWrappedFormula(clean, true);
    onInsert(wrapped);
    onClose();
  };

  return (
    <div
      className="no-print app-chrome fixed inset-0 z-[150] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="افزودن فرمول ریاضی، فیزیک و واکنش شیمیایی"
    >
      <div
        dir="rtl"
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isEditing
                  ? 'ویرایش فرمول ریاضی، فیزیک و واکنش شیمیایی'
                  : 'افزودن فرمول ریاضی، فیزیک و واکنش شیمیایی'}
              </h3>
              {targetLabel && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isEditing ? 'ویرایش در:' : 'درج در:'} {targetLabel}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-semibold">
              {(
                [
                  ['math', 'ریاضی و فیزیک'],
                  ['chemistry', 'واکنش شیمیایی'],
                  ['latex', 'کد LaTeX / چسباندن'],
                ] as Array<[FormulaTopTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTopTab(id)}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    topTab === id
                      ? 'bg-sky-700 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 text-xs">
          {topTab === 'latex' ? (
            <div className="space-y-3.5 max-w-2xl mx-auto">
              <div className="space-y-2.5 bg-sky-50/70 border border-sky-200 rounded-lg p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-sky-900">
                  <ClipboardPaste className="w-4 h-4 shrink-0" />
                  <span>چسباندن هوشمند از Microsoft Word، MathType یا ChatGPT:</span>
                </div>
                <textarea
                  dir="ltr"
                  rows={3}
                  value={pasteInput}
                  onPaste={handleSmartPaste}
                  onChange={(e) => {
                    setPasteInput(e.target.value);
                    const conv = normalizePastedFormula(e.target.value);
                    if (conv) setLatex(conv);
                  }}
                  placeholder="Ctrl+V — مثلاً: x² + √(a/b) ≤ ½  یا  H₂O → H⁺ + OH⁻"
                  className="w-full border border-sky-300 rounded-md p-2.5 font-courier text-xs bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    const conv = normalizePastedFormula(pasteInput);
                    if (conv) setLatex(conv);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-md font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>تبدیل خودکار به فرمول استاندارد</span>
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">کد LaTeX مستقیم:</label>
                <textarea
                  dir="ltr"
                  rows={3}
                  value={latex}
                  onChange={(e) => setLatex(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 font-courier text-xs text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:border-sky-700"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 min-h-[78px] flex flex-col items-center justify-center">
                <span className="text-[10px] text-slate-400 self-start mb-1">پیش‌نمایش زنده:</span>
                {previewHtml ? (
                  <div
                    dir="ltr"
                    className="text-lg text-slate-900 overflow-x-auto max-w-full py-1"
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                ) : (
                  <span className="text-slate-400 text-xs">فرمولی وارد نشده است</span>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-4 items-start">
              {/* Right column (in RTL): Editor + Quick Keys + Live Preview */}
              <div className="space-y-3">
                {topTab === 'chemistry' ? (
                  <>
                    <div className="space-y-1.5">
                      <label className="font-bold text-slate-800 block">
                        واکنش یا فرمول شیمیایی (ساده بنویسید — تبدیل خودکار به زیرنویس و فلش):
                      </label>
                      <textarea
                        dir="ltr"
                        rows={3}
                        value={chemInput}
                        onChange={(e) => setChemInput(e.target.value)}
                        placeholder="مثلاً: 2H2 + O2 -> 2H2O  یا  CaCO3(s) ->[Δ] CaO(s) + CO2(g)"
                        className="w-full border-2 border-sky-400 rounded-lg px-3 py-2 font-courier text-sm text-slate-900 bg-white focus:outline-none focus:border-sky-700"
                      />
                    </div>

                    {/* Quick chemistry chips */}
                    <div className="flex flex-wrap gap-1.5" dir="ltr">
                      {CHEM_QUICK_BUTTONS.map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={() => setChemInput((prev) => `${prev}${btn.insert}`)}
                          className="px-2.5 py-1.5 bg-white border border-slate-200 hover:border-sky-500 hover:bg-sky-50 rounded-md text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-bold text-slate-800">کد فرمول (قابل ویرایش مستقیم):</label>
                        <button
                          type="button"
                          onClick={() => setLatex('')}
                          className="text-[11px] text-slate-500 hover:text-red-600 cursor-pointer"
                        >
                          پاک کردن
                        </button>
                      </div>
                      <textarea
                        dir="ltr"
                        rows={3}
                        value={latex}
                        onChange={(e) => setLatex(e.target.value)}
                        className="w-full border-2 border-sky-400 rounded-lg px-3 py-2 font-courier text-xs text-slate-900 bg-white focus:outline-none focus:border-sky-700"
                      />
                    </div>

                    {/* Quick math symbols */}
                    <div className="flex flex-wrap items-center gap-1" dir="ltr">
                      {QUICK_MATH_SYMBOLS.map((sym) => (
                        <button
                          key={sym.display}
                          type="button"
                          onClick={() =>
                            setLatex((prev) =>
                              `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${sym.insert}`
                            )
                          }
                          className="px-2 py-1 bg-white border border-slate-200 hover:border-sky-500 hover:bg-sky-50 rounded text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          {sym.display}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* Display Mode & Alignment controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={displayMode}
                      onChange={(e) => setDisplayMode(e.target.checked)}
                      className="accent-sky-700 w-3.5 h-3.5"
                    />
                    <span>نمایش در خط جداگانه ($$...$$)</span>
                  </label>

                  <div className="inline-flex items-center gap-0.5 bg-slate-200/80 p-0.5 rounded-lg">
                    {(
                      [
                        ['left', 'چپ‌چین'],
                        ['center', 'وسط‌چین'],
                        ['right', 'راست‌چین'],
                      ] as Array<[FormulaAlign, string]>
                    ).map(([al, lbl]) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => {
                          setFormulaAlign(al);
                          if (!displayMode) setDisplayMode(true);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                          formulaAlign === al
                            ? 'bg-sky-700 text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Preview Box */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[104px] flex flex-col justify-center">
                  <span className="text-[10px] font-semibold text-slate-400 self-start mb-1.5">
                    پیش‌نمایش زنده در برگه امتحان و Word:
                  </span>
                  {previewHtml ? (
                    <div
                      dir="ltr"
                      className={`text-lg text-slate-900 overflow-x-auto w-full py-1 ${
                        displayMode
                          ? formulaAlign === 'center'
                            ? 'text-center'
                            : formulaAlign === 'right'
                              ? 'text-right'
                              : 'text-left'
                          : 'text-center'
                      }`}
                      dangerouslySetInnerHTML={{ __html: previewHtml }}
                    />
                  ) : (
                    <span className="text-slate-400 text-xs text-center">فرمول اینجا نمایش داده می‌شود</span>
                  )}
                </div>
              </div>

              {/* Left column (in RTL): Searchable Library */}
              <div className="space-y-2.5 lg:border-r lg:border-slate-200 lg:pr-4">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجوی نماد، واکنش یا قالب (مثلاً: انتگرال، حد، متان، کاتالیزگر)..."
                    className="w-full border border-slate-300 rounded-lg pr-8 pl-3 py-2 text-xs bg-white focus:outline-none focus:border-sky-600"
                  />
                </div>

                {topTab === 'math' ? (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {MATH_SUB_TABS.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setMathSub(sub.id);
                            setSearchQuery('');
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                            mathSub === sub.id && !searchQuery.trim()
                              ? 'bg-sky-700 text-white border-sky-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[340px] overflow-y-auto pl-0.5">
                      {filteredMathPresets.map((item) => (
                        <button
                          key={`${item.cat}-${item.label}`}
                          type="button"
                          onClick={() => setLatex(item.latex)}
                          className="flex flex-col items-center justify-center gap-1.5 p-2.5 bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-400 rounded-lg transition-colors cursor-pointer text-center min-h-[70px]"
                        >
                          <span
                            dir="ltr"
                            className="text-slate-900 overflow-x-auto max-w-full text-[13px]"
                            dangerouslySetInnerHTML={{ __html: renderKaTeXHtml(item.latex, false) }}
                          />
                          <span className="text-[10px] text-slate-500 font-medium leading-tight">
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2.5 max-h-[385px] overflow-y-auto pl-0.5">
                    {filteredChemCompounds.length > 0 && (
                      <div>
                        <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                          ترکیبات و یون‌های پرکاربرد:
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                          {filteredChemCompounds.map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => setChemInput(item.latex)}
                              className="flex flex-col items-center justify-center gap-1 p-2 bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-400 rounded-lg cursor-pointer text-center"
                            >
                              <span
                                dir="ltr"
                                className="text-slate-900 text-xs"
                                dangerouslySetInnerHTML={{ __html: renderKaTeXHtml(item.latex, false) }}
                              />
                              <span className="text-[10px] text-slate-500">{item.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {filteredChemReactions.length > 0 && (
                      <div>
                        <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                          واکنش‌های شیمیایی آماده (کلیک برای درج و ویرایش):
                        </div>
                        <div className="space-y-1.5">
                          {filteredChemReactions.map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => setChemInput(item.latex)}
                              className="w-full flex flex-col items-center justify-center gap-1 px-2.5 py-2 bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-400 rounded-lg cursor-pointer text-center"
                            >
                              <span
                                dir="ltr"
                                className="text-slate-900 overflow-x-auto max-w-full text-[12.5px]"
                                dangerouslySetInnerHTML={{ __html: renderKaTeXHtml(item.latex, false) }}
                              />
                              <span className="text-[10px] text-slate-500 font-medium">
                                {item.label}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => void handleCopyLatex()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'کپی شد' : 'کپی کد فرمول'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              بستن
            </button>
            <button
              type="button"
              onClick={handleInsertClick}
              disabled={!activeLatex.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {isEditing ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isEditing ? 'به‌روزرسانی فرمول' : 'درج فرمول'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
