import { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_EXAM_DATA, generateCleanText } from './data/examData';
import {
  Exam2Data,
  INITIAL_EXAM2_DATA,
  generateExam2CleanText,
} from './data/exam2Data';
import {
  INITIAL_LISTENING_DATA,
  ListeningData,
  generateListeningCleanText,
} from './data/listeningData';
import { ExamPaperPreview } from './components/ExamPaperPreview';
import { Exam2PaperPreview } from './components/Exam2PaperPreview';
import { ListeningPaperPreview } from './components/ListeningPaperPreview';
import { ExamBuilderWorkspace } from './components/ExamBuilderWorkspace';
import { CleanTextBlock, CleanTextView } from './components/CleanTextView';
import { AnswerKeyView } from './components/AnswerKeyView';
import { Exam2AnswerKeyView } from './components/Exam2AnswerKeyView';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { AuthLoginPage } from './components/AuthLoginPage';
import { DashboardPanel, PanelViewId } from './components/DashboardPanel';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { AdminConsoleView, type AdminTab } from './components/AdminConsoleView';
import { LandingPageView } from './components/LandingPageView';
import { LandingSettingsAdminEditor } from './components/LandingSettingsAdminEditor';
import { BrandLogo } from './components/BrandLogo';
import { FoldText } from './components/FoldText';
import { ChangelogModal } from './components/ChangelogModal';
import { UserAvatar } from './data/avatars';
import type { AuthUser } from './types/auth';
import {
  DEFAULT_LANDING_SETTINGS,
  normalizeLandingSettings,
  type LandingSiteSettings,
} from './types/landingSettings';
import {
  UiThemeId,
  applyUiThemeToDocument,
  isDarkUiTheme,
  loadSavedUiTheme,
} from './types/examThemes';
import {
  apiJson,
  formatBytesPersian,
  formatJalaliTodayLabel,
  onUnauthorized,
  setAuthToken,
} from './utils/authClient';
import { initGlobalCustomSelects } from './utils/customSelectEnhancer';
import { downloadExamDocx } from './utils/docxExport';
import { downloadExam2Docx } from './utils/docxExport2';
import { downloadListeningDocx } from './utils/docxExportListening';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Globe,
  Layers,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Palette,
  PenLine,
  Printer,
  Shield,
  Sun,
  UserSquare2,
  Users,
  X,
} from 'lucide-react';

type ActiveSection =
  | PanelViewId
  | 'builder'
  | 'profile'
  | 'admin'
  | 'landing-themes'
  | 'landing-content'
  | 'landing-footer'
  | 'listening'
  | 'exam2'
  | 'exam1';

type ActiveTab = 'paper' | 'text' | 'answers';

function buildListeningBlocks(
  data: ListeningData,
  includeQ2: boolean,
  renumberSequentially: boolean
): CleanTextBlock[] {
  const num1 = '1';
  const num2 = '2';
  const num3 = includeQ2 ? '3' : renumberSequentially ? '2' : '3';
  const num4 = includeQ2 ? '4' : renumberSequentially ? '3' : '4';

  const blocks: CleanTextBlock[] = [
    {
      id: 'l-q1',
      title: `سوال ${num1} (${data.q1.score} نمره)`,
      content: `${num1}- ${data.q1.prompt}\n${data.q1.people
        .map((p, idx) => `${p}    ${data.q1.traits[idx]}`)
        .join('\n')}`,
    },
  ];

  if (includeQ2) {
    blocks.push({
      id: 'l-q2',
      title: `سوال ${num2} (${data.q2.score} نمره)`,
      content: `${num2}- ${data.q2.prompt}\n${data.q2.statements.join('\n')}`,
    });
  }

  blocks.push(
    {
      id: 'l-q3',
      title: `سوال ${num3} (${data.q3.score} نمره)`,
      content: `${num3}- ${data.q3.prompt}\n${data.q3.questions.join('\n')}`,
    },
    {
      id: 'l-q4',
      title: `سوال ${num4} (${data.q4.score} نمره)`,
      content: `${num4}- ${data.q4.prompt}\n| ${data.q4.headers[0]} | ${data.q4.headers[1]} |\n| ${data.q4.rowValues[0]} | ${data.q4.rowValues[1]} |`,
    }
  );

  return blocks;
}

function buildExam1Blocks(data: typeof INITIAL_EXAM_DATA): CleanTextBlock[] {
  return [
    {
      id: 'e1-header',
      title: 'سربرگ آزمون',
      content: `${data.header.bismillah}\n${data.header.organization}\n${data.header.subject} | ${data.header.grade} | ${data.header.term}`,
    },
    {
      id: 'e1-q1',
      title: `سوال ${data.q1.number} (${data.q1.score} نمره)`,
      content: `${data.q1.prompt}\n${data.q1.cards
        .map((c, i) => `${i + 1}. (${c.label}): ${c.options[0]} / ${c.options[1]}`)
        .join('\n')}`,
    },
    {
      id: 'e1-q2',
      title: `سوال ${data.q2.number} (${data.q2.score} نمره)`,
      content: `${data.q2.prompt}\n${data.q2.countries.join(' / ')}\nستون‌ها: ${data.q2.suffixes.join(' | ')}`,
    },
    {
      id: 'e1-q3',
      title: `سوال ${data.q3.number} (${data.q3.score} نمره)`,
      content: `${data.q3.prompt}\n${data.q3.data.questions
        .map((q) => `${q.num}. ${q.text}`)
        .join('\n')}\n---\n${data.q3.data.answers.map((a) => `${a.letter}) ${a.text}`).join('\n')}`,
    },
    {
      id: 'e1-q4',
      title: `سوال ${data.q4.number} (${data.q4.score} نمره)`,
      content: `${data.q4.prompt}\n${data.q4.items
        .map((item) => `${item.letter}) ${item.words.join(' – ')}`)
        .join('\n')}`,
    },
    {
      id: 'e1-q5',
      title: `سوال ${data.q5.number} (${data.q5.score} نمره)`,
      content: `${data.q5.prompt}\n${data.q5.items
        .map((item, i) =>
          item.missingSide === 'english'
            ? `${i + 1}. ${item.persian} ← ...................`
            : `${i + 1}. ${item.english} ← ...................`
        )
        .join('\n')}`,
    },
    {
      id: 'e1-q6',
      title: `سوال ${data.q6.number} (${data.q6.score} نمره)`,
      content: `${data.q6.prompt}\n${data.q6.incompleteWord} (${data.q6.meaning})\n${data.q6.options
        .map((o) => `${o.label}) ${o.letters}`)
        .join('    ')}`,
    },
    {
      id: 'e1-q7',
      title: `سوال ${data.q7.number} (${data.q7.score} نمره)`,
      content: `${data.q7.prompt}\n${data.q7.items
        .map((item, i) => `${i + 1}. ${item.before} (${item.options.join(' – ')})`)
        .join('\n')}`,
    },
    {
      id: 'e1-q8',
      title: `سوال ${data.q8.number} (${data.q8.score} نمره)`,
      content: `${data.q8.prompt}\n${data.q8.fields.join(' | ')}`,
    },
    {
      id: 'e1-q9',
      title: `سوال ${data.q9.number} (${data.q9.score} نمره)`,
      content: `${data.q9.prompt}\n${data.q9.letters.map((l) => `${l}: ...................`).join('\n')}`,
    },
    {
      id: 'e1-q10',
      title: `سوال ${data.q10.number} (${data.q10.score} نمره)`,
      content: `${data.q10.prompt}\n${data.q10.items
        .map(
          (item) =>
            `${item.num}. ${item.question}\n   ${item.options
              .map((o) => `${o.label}) ${o.text}`)
              .join('   ')}`
        )
        .join('\n')}`,
    },
    {
      id: 'e1-q11',
      title: `سوال ${data.q11.number} (${data.q11.score} نمره)`,
      content: `${data.q11.prompt}\n${data.q11.wordBank.join(' – ')}\nMy name is Jack William. I am originally from ………………. But now I live in England. I go to the office every weekday. In the afternoons I go …………….. . On Thursday evenings I ………….. TV. On Friday morning I …………….. a mountain.`,
    },
  ];
}

function buildExam2Blocks(data: Exam2Data): CleanTextBlock[] {
  return [
    {
      id: 'e2-q1',
      title: `سوال ${data.q1.number} (${data.q1.score} نمره)`,
      content: `${data.q1.prompt}\n${data.q1.cards
        .map((c) => `فلش‌کارت ${c.id}: ${c.options.join(' / ')}`)
        .join('\n')}`,
    },
    {
      id: 'e2-q2',
      title: `سوال ${data.q2.number} (${data.q2.score} نمره)`,
      content: `${data.q2.prompt}\nکلمات: ${data.q2.wordBank}\nPositive (+): ${data.q2.positiveRow.join(' | ')}\nNegative (-): ${data.q2.negativeRow.join(' | ')}`,
    },
    {
      id: 'e2-q3',
      title: `سوال ${data.q3.number} (${data.q3.score} نمره)`,
      content: `${data.q3.prompt}\n${data.q3.items
        .map((item) => `${item.num}. ${item.question}\n   ..............................................`)
        .join('\n')}`,
    },
    {
      id: 'e2-q4',
      title: `سوال ${data.q4.number} (${data.q4.score} نمره)`,
      content: `${data.q4.prompt}\n${data.q4.items
        .map((item) => `${item.letter}) ${item.words.join(' – ')}`)
        .join('\n')}`,
    },
    {
      id: 'e2-q5',
      title: `سوال ${data.q5.number} (${data.q5.score} نمره)`,
      content: `${data.q5.prompt}\n${data.q5.items
        .map((item) => `${item.letter}) ${item.text}`)
        .join('\n')}`,
    },
    {
      id: 'e2-q6',
      title: `سوال ${data.q6.number} (${data.q6.score} نمره)`,
      content: `${data.q6.prompt}\nکلمات: ${data.q6.wordBank}\n${data.q6.items
        .map((item) => `${item.num}. ${item.text}`)
        .join('\n')}`,
    },
    {
      id: 'e2-q7',
      title: `سوال ${data.q7.number} (${data.q7.score} نمره)`,
      content: `${data.q7.prompt}\n${data.q7.items
        .map((item) => `${item.num}. ${item.word} ≠ ……………………`)
        .join('\n')}`,
    },
    {
      id: 'e2-q8',
      title: `سوال ${data.q8.number} (${data.q8.score} نمره)`,
      content: `${data.q8.prompt}\n${data.q8.items
        .map(
          (item) =>
            `${item.num}) ${item.question}\n   ${item.options
              .map((o) => `${o.label}) ${o.text}`)
              .join('   ')}`
        )
        .join('\n')}`,
    },
    {
      id: 'e2-q9',
      title: `سوال ${data.q9.number} (${data.q9.score} نمره)`,
      content: `${data.q9.prompt}\n${data.q9.items
        .map((item) => `${item.num}) ${item.scrambled}\n   ……………………………………………………………………`)
        .join('\n')}`,
    },
    {
      id: 'e2-q10',
      title: `سوال ${data.q10.number} (${data.q10.score} نمره)`,
      content: `${data.q10.prompt}\n${data.q10.items
        .map((item) => `${item.num}. ${item.before} ……....… ${item.after}`)
        .join('\n')}`,
    },
    {
      id: 'e2-q11',
      title: `سوال ${data.q11.number} (${data.q11.score} نمره)`,
      content: `${data.q11.prompt}\n${data.q11.sentencesText.trim() || '(جملات آهنگ افتان و خیزان)'}`,
    },
    {
      id: 'e2-q12',
      title: `سوال ${data.q12.number} (${data.q12.score} نمره)`,
      content: `${data.q12.prompt}\n${data.q12.passage}\n${data.q12.tfPrompt}\n${data.q12.tfItems
        .map((i) => `${i.num}) ${i.statement}`)
        .join('\n')}\n${data.q12.qaPrompt}\n${data.q12.qaItems
        .map((i) => `${i.num}) ${i.question}`)
        .join('\n')}`,
    },
  ];
}

const SECTION_TITLES: Record<ActiveSection, string> = {
  dashboard: 'نمای کلی',
  builder: 'طراحی سوال',
  'public-bank': 'بانک سوالات عمومی',
  colleagues: 'همکاران و اشتراک‌گذاری',
  media: 'فایل‌ها',
  profile: 'پروفایل من',
  plans: 'خرید اشتراک',
  admin: 'پنل مدیریت کل',
  'landing-themes': 'تم صفحه اصلی',
  'landing-content': 'تغییر محتوا و بخش‌ها',
  'landing-footer': 'ویرایش صفحات و فوتر',
  listening: 'بخش شنیداری (Listening)',
  exam2: 'آزمون آماده نهم',
  exam1: 'آزمون آماده هشتم',
};

export default function App() {
  const [uiTheme, setUiTheme] = useState<UiThemeId>(() => loadSavedUiTheme());
  const [lastLightTheme, setLastLightTheme] = useState<UiThemeId>(() => {
    const saved = loadSavedUiTheme();
    return isDarkUiTheme(saved) ? 'aurora-lilac' : saved;
  });

  // Auth state
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  // Navigation state (restored per user from localStorage on refresh)
  const [activeSection, setActiveSection] = useState<ActiveSection>('dashboard');
  const [hasVisitedBuilder, setHasVisitedBuilder] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [requestedBuilderExamId, setRequestedBuilderExamId] = useState<string | null>(null);
  const [requestedBankExam, setRequestedBankExam] = useState<{ id: string; nonce: number } | null>(null);

  useEffect(() => {
    if (!authUser?.id) return;
    try {
      const saved = localStorage.getItem(`tarrah_soal_active_section_${authUser.id}`) as ActiveSection | null;
      if (saved && saved in SECTION_TITLES) {
        const isAdminOnly =
          saved === 'admin' ||
          saved === 'landing-themes' ||
          saved === 'landing-content' ||
          saved === 'landing-footer';
        if (!isAdminOnly || authUser.role === 'super_admin') {
          setActiveSection(saved);
        }
      }
    } catch {
      // ignore storage quota errors
    }
  }, [authUser?.id, authUser?.role]);

  useEffect(() => {
    if (!authUser?.id) return;
    try {
      localStorage.setItem(`tarrah_soal_active_section_${authUser.id}`, activeSection);
    } catch {
      // ignore storage quota errors
    }
  }, [authUser?.id, activeSection]);

  useEffect(() => {
    if (activeSection === 'builder' && !hasVisitedBuilder) {
      setHasVisitedBuilder(true);
    }
  }, [activeSection, hasVisitedBuilder]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  // Legacy preset exam states
  const [activeTab, setActiveTab] = useState<ActiveTab>('paper');
  const [showAnswersOnPaper, setShowAnswersOnPaper] = useState(false);
  const [includeAnswersInDocx, setIncludeAnswersInDocx] = useState(false);
  const [includeListeningQ2, setIncludeListeningQ2] = useState(false);
  const [renumberListening, setRenumberListening] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedQuick, setCopiedQuick] = useState(false);

  const [exam2Data, setExam2Data] = useState<Exam2Data>(INITIAL_EXAM2_DATA);
  const exam1Data = INITIAL_EXAM_DATA;
  const listeningData = INITIAL_LISTENING_DATA;

  const todayJalali = useMemo(() => formatJalaliTodayLabel(), []);

  useEffect(() => {
    initGlobalCustomSelects();
  }, []);

  useEffect(() => {
    applyUiThemeToDocument(uiTheme);
    if (!isDarkUiTheme(uiTheme)) {
      setLastLightTheme(uiTheme);
    }
  }, [uiTheme]);

  const refreshCurrentUser = useCallback(async () => {
    try {
      const res = await apiJson<{ user: AuthUser }>('/api/auth/me');
      setAuthUser(res.user);
    } catch {
      setAuthUser(null);
      setAuthToken(null);
    }
  }, []);

  // Landing page state (SEO home page + Admin CMS)
  const [landingSettings, setLandingSettings] = useState<LandingSiteSettings>(
    DEFAULT_LANDING_SETTINGS
  );
  const [guestView, setGuestView] = useState<'landing' | 'login'>('landing');
  const [showLandingPreview, setShowLandingPreview] = useState(false);
  const [inlineEditLanding, setInlineEditLanding] = useState(false);
  const [landingMenuOpen, setLandingMenuOpen] = useState(true);
  const [navGroupsOpen, setNavGroupsOpen] = useState<{ exams: boolean; collab: boolean; admin: boolean }>({
    exams: true,
    collab: false,
    admin: false,
  });
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('users');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/public/landing');
        if (res.ok) {
          const json = (await res.json()) as { settings?: unknown };
          if (active && json.settings) {
            setLandingSettings(normalizeLandingSettings(json.settings));
          }
        }
      } catch {
        // use default landing settings
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiJson<{ user: AuthUser }>('/api/auth/me');
        if (active) setAuthUser(res.user);
      } catch {
        if (active) setAuthUser(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    const unsub = onUnauthorized(() => {
      setAuthUser(null);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiJson('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setAuthUser(null);
    setShowLandingPreview(false);
    setGuestView('landing');
    setActiveSection('dashboard');
    setMobileMenuOpen(false);
  };

  const handleNavigate = (section: ActiveSection) => {
    setActiveSection(section);
    setActiveTab('paper');
    setMobileMenuOpen(false);
  };

  const handleOpenExamInBuilder = (examId: string) => {
    setRequestedBuilderExamId(examId);
    setActiveSection('builder');
    setMobileMenuOpen(false);
  };

  const handleOpenExamInBank = (examId: string) => {
    setRequestedBankExam({ id: examId, nonce: Date.now() });
    setActiveSection('builder');
    setMobileMenuOpen(false);
  };

  const handleUpdateExam2Field = (
    field: 'q2WordBank' | 'q6WordBank' | 'q11Sentences',
    value: string
  ) => {
    setExam2Data((prev) => {
      if (field === 'q2WordBank') {
        return { ...prev, q2: { ...prev.q2, wordBank: value } };
      }
      if (field === 'q6WordBank') {
        return { ...prev, q6: { ...prev.q6, wordBank: value } };
      }
      return { ...prev, q11: { ...prev.q11, sentencesText: value } };
    });
  };

  const isLegacyPreset =
    activeSection === 'listening' || activeSection === 'exam2' || activeSection === 'exam1';

  const fullCleanText = useMemo(() => {
    if (activeSection === 'listening') {
      return generateListeningCleanText(listeningData, includeListeningQ2, renumberListening);
    }
    if (activeSection === 'exam2') {
      return generateExam2CleanText(exam2Data, showAnswersOnPaper);
    }
    return generateCleanText(exam1Data, showAnswersOnPaper);
  }, [
    activeSection,
    listeningData,
    includeListeningQ2,
    renumberListening,
    exam2Data,
    exam1Data,
    showAnswersOnPaper,
  ]);

  const cleanBlocks = useMemo(() => {
    if (activeSection === 'listening') {
      return buildListeningBlocks(listeningData, includeListeningQ2, renumberListening);
    }
    if (activeSection === 'exam2') {
      return buildExam2Blocks(exam2Data);
    }
    return buildExam1Blocks(exam1Data);
  }, [activeSection, listeningData, includeListeningQ2, renumberListening, exam2Data, exam1Data]);

  const handleDownloadWord = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      if (activeSection === 'listening') {
        await downloadListeningDocx(listeningData, includeListeningQ2, renumberListening);
      } else if (activeSection === 'exam2') {
        await downloadExam2Docx(exam2Data, includeAnswersInDocx);
      } else {
        await downloadExamDocx(exam1Data, includeAnswersInDocx);
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'خطا در ساخت فایل Word. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleQuickCopyText = async () => {
    try {
      await navigator.clipboard.writeText(fullCleanText);
      setCopiedQuick(true);
      setTimeout(() => setCopiedQuick(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = fullCleanText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedQuick(true);
      setTimeout(() => setCopiedQuick(false), 1800);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[var(--ui-bg)] text-[var(--ui-text)] flex items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--ui-primary)]" />
        <span className="text-sm font-semibold">در حال بررسی نشست کاربری...</span>
      </div>
    );
  }

  if (!authUser) {
    if (guestView === 'landing') {
      return (
        <LandingPageView
          settings={landingSettings}
          isLoggedIn={false}
          onGoToDashboard={() => setGuestView('login')}
          onGoToLogin={() => setGuestView('login')}
        />
      );
    }
    return (
      <AuthLoginPage
        uiTheme={uiTheme}
        onChangeTheme={setUiTheme}
        onBackToHome={() => setGuestView('landing')}
        onAuthenticated={(user, token) => {
          setAuthToken(token);
          setAuthUser(user);
          setShowLandingPreview(false);
          let restored: ActiveSection = 'dashboard';
          try {
            const saved = localStorage.getItem(`tarrah_soal_active_section_${user.id}`) as ActiveSection | null;
            if (saved && saved in SECTION_TITLES) {
              const isAdminOnly =
                saved === 'admin' ||
                saved === 'landing-themes' ||
                saved === 'landing-content' ||
                saved === 'landing-footer';
              if (!isAdminOnly || user.role === 'super_admin') {
                restored = saved;
              }
            }
          } catch {
            // ignore
          }
          setActiveSection(restored);
        }}
      />
    );
  }

  if (showLandingPreview) {
    return (
      <LandingPageView
        settings={landingSettings}
        isLoggedIn={true}
        isAdmin={authUser.role === 'super_admin'}
        initialInlineEdit={inlineEditLanding && authUser.role === 'super_admin'}
        onSettingsUpdated={setLandingSettings}
        onGoToDashboard={() => {
          setShowLandingPreview(false);
          setInlineEditLanding(false);
        }}
        onGoToLogin={() => {
          setShowLandingPreview(false);
          setInlineEditLanding(false);
        }}
        onOpenAdminEditor={
          authUser.role === 'super_admin'
            ? () => {
                setShowLandingPreview(false);
                setInlineEditLanding(false);
                setActiveSection('landing-themes');
              }
            : undefined
        }
      />
    );
  }

  const isExamsGroupActive = activeSection === 'builder' || activeSection === 'public-bank' || activeSection === 'media';
  const isCollabGroupActive = activeSection === 'colleagues' || activeSection === 'plans';
  const isAdminGroupActive =
    activeSection === 'admin' ||
    activeSection === 'landing-themes' ||
    activeSection === 'landing-content' ||
    activeSection === 'landing-footer';
  const toggleNavGroup = (key: 'exams' | 'collab' | 'admin') => {
    setNavGroupsOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isUnlimitedStorage = authUser.role === 'super_admin';
  const sidebarStoragePct = isUnlimitedStorage
    ? 0
    : Math.min(100, Math.round((authUser.storageUsedBytes / Math.max(1, authUser.storageQuotaBytes)) * 100));
  const sidebarUsedLabel = formatBytesPersian(authUser.storageUsedBytes);
  const sidebarQuotaLabel = isUnlimitedStorage ? 'نامحدود' : formatBytesPersian(authUser.storageQuotaBytes);
  const sidebarStorageTooltip = isUnlimitedStorage
    ? `شما ${sidebarUsedLabel} از فضای نامحدود مدیر کل استفاده کرده‌اید`
    : `شما ${sidebarUsedLabel} از ${sidebarQuotaLabel} فضای خود را استفاده کرده‌اید`;
  const sidebarPlanLabel =
    authUser.role === 'super_admin'
      ? 'مدیر کل سامانه'
      : authUser.plan === 'vip'
        ? `${authUser.jobTitle} · ویژه`
        : authUser.plan === 'pro'
          ? `${authUser.jobTitle} · حرفه‌ای`
          : `${authUser.jobTitle} · رایگان`;

  const isAuroraTheme = uiTheme === 'aurora-lilac' || uiTheme === 'aurora-dusk';
  const sidebarActiveCls = isAuroraTheme
    ? 'ui-sidebar-active-item font-semibold'
    : 'bg-[#FDD835] text-slate-950 font-bold shadow-sm';
  const sidebarActiveStyle = isAuroraTheme
    ? {
        backgroundColor: 'var(--ui-sidebar-active-bg)',
        color: 'var(--ui-sidebar-active-text)',
        borderColor: 'var(--ui-border)',
      }
    : undefined;
  const sidebarIdleCls = isAuroraTheme
    ? 'font-medium hover:bg-[var(--ui-surface-hover)]'
    : 'font-medium hover:bg-white/10 hover:-translate-x-0.5';
  const sidebarSubBorderCls = isAuroraTheme ? 'border-[var(--ui-border-strong)]' : 'border-white/25';
  const sidebarSubActiveCls = isAuroraTheme
    ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] border border-[var(--ui-border)] shadow-xs font-semibold'
    : 'bg-white/18 text-white font-bold';
  const sidebarSubIdleCls = isAuroraTheme
    ? 'text-[var(--ui-text-muted)] font-medium hover:bg-[var(--ui-surface-hover)] hover:text-[var(--ui-text)]'
    : 'text-white/80 font-medium hover:bg-white/10 hover:text-white';

  const renderSidebarContent = (isDrawer = false) => (
    <div
      className="h-full flex flex-col justify-between select-none"
      style={{
        background: isAuroraTheme ? 'var(--ui-sidebar-gradient)' : 'var(--ui-sidebar-bg)',
        color: 'var(--ui-sidebar-text)',
      }}
    >
      <div className="px-3.5 py-5 space-y-5 overflow-y-auto">
        {/* Brand Block */}
        <div className="flex items-center justify-between gap-2.5 px-1.5 pb-4 border-b" style={{ borderColor: 'var(--ui-sidebar-border)' }}>
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo className="w-10 h-10 shrink-0 rounded-xl shadow-sm ring-1 ring-white/20" />
            <div className="min-w-0">
              <p className="text-[14.5px] font-bold truncate leading-tight tracking-tight">
                <FoldText text="سامانه طراح سوال" />
              </p>
              <p className="text-[11px] truncate opacity-70 mt-1 font-normal">
                {authUser.schoolName || 'مدیریت هوشمند آزمون‌ها'}
              </p>
            </div>
          </div>
          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="بستن منو"
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Main Panel Navigation — Smooth Collapsible Accordion Groups */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-medium opacity-70 mb-2">بخش‌های پنل آموزشی</p>

          {/* Direct link: Dashboard */}
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-200 text-right whitespace-nowrap cursor-pointer ${
              activeSection === 'dashboard' ? sidebarActiveCls : sidebarIdleCls
            }`}
            style={activeSection === 'dashboard' ? sidebarActiveStyle : { color: 'var(--ui-sidebar-text)' }}
          >
            <LayoutGrid
              className="w-[17px] h-[17px] shrink-0"
              strokeWidth={1.85}
              style={activeSection === 'dashboard' && isAuroraTheme ? { color: 'var(--ui-accent-warm)' } : undefined}
            />
            <span className="truncate">نمای کلی</span>
          </button>

          {/* Group: Exams & Builder */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => toggleNavGroup('exams')}
              aria-expanded={navGroupsOpen.exams || isExamsGroupActive}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-200 cursor-pointer ${
                isExamsGroupActive ? sidebarActiveCls : sidebarIdleCls
              }`}
              style={isExamsGroupActive ? sidebarActiveStyle : { color: 'var(--ui-sidebar-text)' }}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <PenLine className="w-[17px] h-[17px] shrink-0" strokeWidth={1.85} />
                <span className="truncate">آزمون‌ها و طراحی</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  navGroupsOpen.exams || isExamsGroupActive ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                navGroupsOpen.exams || isExamsGroupActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <div className={`mt-1 mr-[19px] pr-2.5 border-r ${sidebarSubBorderCls} space-y-0.5`}>
                  {(
                    [
                      { id: 'builder', label: 'طراحی سوال', icon: PenLine },
                      { id: 'public-bank', label: 'بانک سوالات عمومی', icon: BookOpen },
                      { id: 'media', label: 'فایل‌ها و تصاویر', icon: Folder },
                    ] as Array<{ id: ActiveSection; label: string; icon: typeof PenLine }>
                  ).map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = activeSection === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleNavigate(sub.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] transition-all duration-150 text-right whitespace-nowrap cursor-pointer ${
                          subActive ? sidebarSubActiveCls : sidebarSubIdleCls
                        }`}
                      >
                        <SubIcon className="w-[15px] h-[15px] shrink-0 opacity-90" strokeWidth={1.8} />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Group: Colleagues & Plan */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => toggleNavGroup('collab')}
              aria-expanded={navGroupsOpen.collab || isCollabGroupActive}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-200 cursor-pointer ${
                isCollabGroupActive ? sidebarActiveCls : sidebarIdleCls
              }`}
              style={isCollabGroupActive ? sidebarActiveStyle : { color: 'var(--ui-sidebar-text)' }}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Users className="w-[17px] h-[17px] shrink-0" strokeWidth={1.85} />
                <span className="truncate">همکاران و اشتراک</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  navGroupsOpen.collab || isCollabGroupActive ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                navGroupsOpen.collab || isCollabGroupActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <div className={`mt-1 mr-[19px] pr-2.5 border-r ${sidebarSubBorderCls} space-y-0.5`}>
                  <button
                    type="button"
                    onClick={() => handleNavigate('colleagues')}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] transition-all duration-150 text-right whitespace-nowrap cursor-pointer ${
                      activeSection === 'colleagues' ? sidebarSubActiveCls : sidebarSubIdleCls
                    }`}
                  >
                    <Users className="w-[15px] h-[15px] shrink-0 opacity-90" strokeWidth={1.8} />
                    <span className="truncate">همکاران و اشتراک‌گذاری</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('plans')}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] transition-all duration-150 text-right whitespace-nowrap cursor-pointer ${
                      activeSection === 'plans' ? sidebarSubActiveCls : sidebarSubIdleCls
                    }`}
                  >
                    <Award className="w-[15px] h-[15px] shrink-0 opacity-90" strokeWidth={1.8} />
                    <span className="truncate">خرید اشتراک</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setInlineEditLanding(false);
                      setShowLandingPreview(true);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] transition-all duration-150 text-right whitespace-nowrap cursor-pointer ${sidebarSubIdleCls}`}
                  >
                    <Globe className="w-[15px] h-[15px] shrink-0 opacity-90" strokeWidth={1.8} />
                    <span className="truncate">صفحه اصلی سایت</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Group: Super Admin & Landing CMS */}
          {authUser.role === 'super_admin' && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => {
                  toggleNavGroup('admin');
                  setLandingMenuOpen((v) => !v);
                }}
                aria-expanded={navGroupsOpen.admin || landingMenuOpen || isAdminGroupActive}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-200 cursor-pointer ${
                  isAdminGroupActive ? sidebarActiveCls : sidebarIdleCls
                }`}
                style={isAdminGroupActive ? sidebarActiveStyle : { color: 'var(--ui-sidebar-text)' }}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Shield className="w-[17px] h-[17px] shrink-0" strokeWidth={1.85} />
                  <span className="truncate">مدیریت سامانه و سایت</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                    navGroupsOpen.admin || landingMenuOpen || isAdminGroupActive ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                  navGroupsOpen.admin || landingMenuOpen || isAdminGroupActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className={`mt-1 mr-[19px] pr-2.5 border-r ${sidebarSubBorderCls} space-y-0.5`}>
                    {(
                      [
                        { id: 'admin', label: 'پنل مدیر کل', icon: Shield },
                        { id: 'landing-themes', label: 'تم صفحه اصلی', icon: Palette },
                        { id: 'landing-content', label: 'تغییر محتوا و بخش‌ها', icon: Layers },
                        { id: 'landing-footer', label: 'ویرایش صفحات و فوتر', icon: FileText },
                      ] as Array<{ id: ActiveSection; label: string; icon: typeof Palette }>
                    ).map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive = activeSection === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleNavigate(sub.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] transition-all duration-150 text-right whitespace-nowrap cursor-pointer ${
                            subActive ? sidebarSubActiveCls : sidebarSubIdleCls
                          }`}
                        >
                          <SubIcon className="w-[15px] h-[15px] shrink-0 opacity-90" strokeWidth={1.8} />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Direct link: Profile */}
          <button
            type="button"
            onClick={() => handleNavigate('profile')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-200 text-right whitespace-nowrap cursor-pointer mt-0.5 ${
              activeSection === 'profile' ? sidebarActiveCls : sidebarIdleCls
            }`}
            style={activeSection === 'profile' ? sidebarActiveStyle : { color: 'var(--ui-sidebar-text)' }}
          >
            <UserSquare2 className="w-[17px] h-[17px] shrink-0" strokeWidth={1.85} />
            <span className="truncate">پروفایل من</span>
          </button>
        </div>

        {/* Built-in Ready Samples */}
        <div className="pt-3 border-t space-y-1" style={{ borderColor: 'var(--ui-sidebar-border)' }}>
          <p className="px-3 text-[11px] font-medium opacity-60 mb-2">نمونه آزمون‌های آماده</p>
          {(
            [
              { id: 'listening', label: 'Listening (۱، ۳، ۴)' },
              { id: 'exam2', label: 'آزمون آماده نهم' },
              { id: 'exam1', label: 'آزمون آماده هشتم' },
            ] as Array<{ id: ActiveSection; label: string }>
          ).map((sample) => {
            const active = activeSection === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleNavigate(sample.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] transition-colors text-right whitespace-nowrap cursor-pointer ${
                  active ? 'font-semibold' : 'font-normal hover:bg-white/8'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--ui-sidebar-active-bg)',
                        color: 'var(--ui-sidebar-active-text)',
                      }
                    : { color: 'var(--ui-sidebar-muted)' }
                }
              >
                <FileText className="w-[16px] h-[16px] shrink-0 opacity-85" strokeWidth={1.75} />
                <span className="truncate">{sample.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Storage Meter + User Card + Logout */}
      <div className="p-3.5 border-t space-y-2.5" style={{ borderColor: 'var(--ui-sidebar-border)' }}>
        <button
          type="button"
          onClick={() => handleNavigate('media')}
          title={sidebarStorageTooltip}
          className={`group relative w-full px-3 py-2.5 rounded-xl text-right transition-colors cursor-pointer ${
            isAuroraTheme ? 'aurora-soft-panel hover:opacity-95' : 'hover:bg-white/10'
          }`}
          style={isAuroraTheme ? undefined : { backgroundColor: 'rgba(255,255,255,0.06)' }}
        >
          <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-full right-0 left-0 mb-2 px-2.5 py-1.5 rounded-lg bg-slate-950/95 text-white text-[11px] font-medium leading-relaxed shadow-lg border border-white/15 z-50 text-center">
            {sidebarStorageTooltip}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
            <span className="opacity-85 font-medium">فضای مصرفی</span>
            <span className="font-mono-num opacity-95 font-semibold truncate">
              {sidebarUsedLabel} / {sidebarQuotaLabel}
            </span>
          </div>
          <div className={`h-1.5 w-full rounded-full overflow-hidden ${isAuroraTheme ? 'bg-[var(--ui-border)]' : 'bg-white/15'}`}>
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: isUnlimitedStorage ? '18%' : `${Math.max(sidebarStoragePct, authUser.storageUsedBytes > 0 ? 3 : 0)}%`,
                background:
                  sidebarStoragePct >= 90
                    ? '#c93b4b'
                    : sidebarStoragePct >= 75
                      ? '#e88b53'
                      : isAuroraTheme
                        ? 'linear-gradient(90deg, #a792f5 0%, #e88b53 100%)'
                        : 'var(--ui-sidebar-active-bg)',
              }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('profile')}
          className={`w-full p-2.5 rounded-xl flex items-center gap-2.5 text-right transition-colors hover:opacity-95 cursor-pointer ${
            isAuroraTheme ? 'border border-[var(--ui-border)]' : ''
          }`}
          style={{ backgroundColor: 'var(--ui-sidebar-surface)' }}
        >
          <UserAvatar
            avatarId={authUser.avatarId}
            customAvatarUrl={authUser.customAvatarUrl}
            alt={authUser.fullName}
            className="w-10 h-10"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold truncate">{authUser.fullName}</p>
            <p className="text-[11px] opacity-80 truncate mt-0.5">{sidebarPlanLabel}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
            isAuroraTheme ? 'hover:bg-[var(--ui-surface-hover)]' : 'hover:bg-white/10'
          }`}
          style={{ borderColor: 'var(--ui-sidebar-border)' }}
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>خروج از حساب کاربری</span>
        </button>

        <button
          type="button"
          onClick={() => setShowChangelog(true)}
          className="w-full flex items-center justify-between text-[10px] opacity-80 hover:opacity-100 px-1 pt-0.5 cursor-pointer transition-opacity"
          title="مشاهده تاریخچه تغییرات (Changelog)"
        >
          <span>سامانه طراح سوال</span>
          <span dir="ltr" className="font-mono-num underline decoration-dotted">
            v0.111.0
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--ui-bg)] text-[var(--ui-text)] flex transition-colors">
      {/* Desktop Right Sidebar (RTL) */}
      {!sidebarCollapsed && (
        <aside className="no-print hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen border-l border-[var(--ui-border)] z-30">
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Mobile Slide-Over Sidebar Drawer */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`no-print fixed inset-0 z-[70] lg:hidden transition-opacity duration-200 ${
          mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        />
        <aside
          className={`absolute top-0 right-0 bottom-0 w-[280px] max-w-[84vw] h-[100dvh] shadow-2xl transition-transform duration-200 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {renderSidebarContent(true)}
        </aside>
      </div>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Clean Contextual Top Bar */}
        <header className="no-print app-chrome sticky top-0 z-30 bg-[var(--ui-surface)] border-b border-[var(--ui-border)] px-3 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-2.5 sm:gap-4">
            {/* Right Zone: Mobile Menu + Sidebar Toggle + Current Section Title */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="باز کردن منو"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-label={sidebarCollapsed ? 'نمایش نوار کناری' : 'مخفی کردن نوار کناری'}
                title={sidebarCollapsed ? 'نمایش نوار کناری' : 'فضای عریض‌تر (مخفی کردن نوار کناری)'}
                className="hidden lg:inline-flex p-2 rounded-lg border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[var(--ui-text)] truncate">
                  {SECTION_TITLES[activeSection]}
                </h1>
              </div>
            </div>

            {/* Left Zone: Date + Theme + Dark Quick Toggle + Contextual Primary CTA */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)] whitespace-nowrap pl-1">
                <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{todayJalali}</span>
              </span>

              <div>
                <ThemeSwitcher themeId={uiTheme} onChangeTheme={setUiTheme} />
              </div>

              <button
                type="button"
                onClick={() =>
                  setUiTheme((cur) => {
                    if (isDarkUiTheme(cur)) return lastLightTheme;
                    return cur === 'aurora-lilac' ? 'aurora-dusk' : 'midnight-slate';
                  })
                }
                aria-label="تغییر حالت شب و روز"
                title={isDarkUiTheme(uiTheme) ? 'حالت روشن' : 'حالت تاریک'}
                className="p-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer shrink-0"
              >
                {isDarkUiTheme(uiTheme) ? <Sun className="w-4 h-4" strokeWidth={1.75} /> : <Moon className="w-4 h-4" strokeWidth={1.75} />}
              </button>

              {activeSection === 'builder' ? (
                authUser.role === 'super_admin' ? (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span className="hidden sm:inline">چاپ A4</span>
                  </button>
                ) : null
              ) : isLegacyPreset ? (
                <button
                  type="button"
                  onClick={handleDownloadWord}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="hidden sm:inline">
                    {isExporting ? 'در حال ساخت...' : 'دانلود Word'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigate('builder')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PenLine className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="hidden sm:inline">طراحی سوال</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Subheader Toolbar for Legacy Preset Exams */}
        {isLegacyPreset && (
          <div className="no-print app-chrome bg-[var(--ui-surface)] border-b border-[var(--ui-border)] px-4 sm:px-6 py-4">
            <div className="max-w-[1380px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[var(--ui-text)]" style={{ textWrap: 'balance' }}>
                  {activeSection === 'listening'
                    ? 'بخش شنیداری (Listening) — سوالات ۱، ۳ و ۴'
                    : activeSection === 'exam2'
                      ? 'آزمون زبان انگلیسی پایه نهم — نوبت اول'
                      : 'آزمون زبان انگلیسی پایه هشتم — شهرستان الیگودرز'}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ui-text-muted)]">
                  {activeSection === 'listening' ? (
                    <>
                      <span>Listening</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {includeListeningQ2 ? '۴ سوال' : '۳ سوال (۱، ۳، ۴)'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        جمع بارم {includeListeningQ2 ? '۵' : '۴'} نمره
                      </span>
                    </>
                  ) : activeSection === 'exam2' ? (
                    <>
                      <span>پایه نهم</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">۱۲ سوال</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">جمع بارم ۲۰ نمره</span>
                    </>
                  ) : (
                    <>
                      <span>آذر ماه ۱۴۰۱</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">۱۱ سوال</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">جمع بارم ۲۰ نمره</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1 p-1 bg-[var(--ui-surface-muted)] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setActiveTab('paper')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'paper'
                        ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-sm'
                        : 'text-[var(--ui-text-muted)]'
                    }`}
                  >
                    برگه
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('text')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'text'
                        ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-sm'
                        : 'text-[var(--ui-text-muted)]'
                    }`}
                  >
                    متن تمیز
                  </button>
                  {activeSection !== 'listening' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('answers')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                        activeTab === 'answers'
                          ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-sm'
                          : 'text-[var(--ui-text-muted)]'
                      }`}
                    >
                      پاسخ‌نامه
                    </button>
                  )}
                </div>

                {activeSection === 'listening' ? (
                  <>
                    <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-muted)] rounded-lg cursor-pointer select-none whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={renumberListening}
                        onChange={(e) => setRenumberListening(e.target.checked)}
                        disabled={includeListeningQ2}
                        className="accent-sky-700 w-3.5 h-3.5"
                      />
                      <span>شماره‌گذاری ۱، ۲، ۳</span>
                    </label>
                    <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-muted)] rounded-lg cursor-pointer select-none whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={includeListeningQ2}
                        onChange={(e) => setIncludeListeningQ2(e.target.checked)}
                        className="accent-sky-700 w-3.5 h-3.5"
                      />
                      <span>شامل سوال ۲</span>
                    </label>
                  </>
                ) : (
                  <>
                    {activeTab !== 'answers' && (
                      <button
                        type="button"
                        onClick={() => setShowAnswersOnPaper((v) => !v)}
                        className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-hover)] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        {showAnswersOnPaper ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        <span>{showAnswersOnPaper ? 'مخفی کردن پاسخ‌ها' : 'نمایش پاسخ‌ها'}</span>
                      </button>
                    )}

                    <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-muted)] rounded-lg cursor-pointer select-none whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={includeAnswersInDocx}
                        onChange={(e) => setIncludeAnswersInDocx(e.target.checked)}
                        className="accent-sky-700 w-3.5 h-3.5"
                      />
                      <span>پاسخ‌نامه در Word</span>
                    </label>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleQuickCopyText}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-hover)] rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {copiedQuick ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedQuick ? 'کپی شد' : 'کپی متن تمیز'}</span>
                </button>

                {(activeSection === 'exam2' || activeSection === 'exam1') && (
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenExamInBuilder(
                        activeSection === 'exam2'
                          ? 'exam-ninth-english-std'
                          : 'exam-eighth-english-std'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>باز کردن در طراح استاندارد</span>
                  </button>
                )}

                {authUser.role === 'super_admin' && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-hover)] rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>چاپ / PDF</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {exportError && (
          <div
            role="alert"
            className="no-print max-w-[900px] mx-auto mt-4 px-4 py-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg"
          >
            {exportError}
          </div>
        )}

        {/* Main Viewport */}
        <main id="top" className="flex-1 px-4 sm:px-6 py-5 sm:py-6">
          {hasVisitedBuilder && (
            <div className={activeSection === 'builder' ? 'animate-panel-enter' : 'hidden no-print'}>
              <ExamBuilderWorkspace
                key={authUser.id}
                userId={authUser.id}
                requestedExamId={requestedBuilderExamId}
                onRequestedExamConsumed={() => setRequestedBuilderExamId(null)}
                requestedBankExamId={requestedBankExam?.id ?? null}
                requestedBankNonce={requestedBankExam?.nonce ?? 0}
                isSuperAdmin={authUser.role === 'super_admin'}
                themeControl={<ThemeSwitcher themeId={uiTheme} onChangeTheme={setUiTheme} />}
              />
            </div>
          )}

          {activeSection === 'dashboard' ||
          activeSection === 'public-bank' ||
          activeSection === 'colleagues' ||
          activeSection === 'media' ||
          activeSection === 'plans' ? (
            <div key={activeSection} className="animate-panel-enter">
              <DashboardPanel
                view={activeSection}
                user={authUser}
                onRefreshUser={refreshCurrentUser}
                onOpenExamInBuilder={handleOpenExamInBuilder}
                onOpenExamInBank={handleOpenExamInBank}
                onNavigateView={(next) => handleNavigate(next as ActiveSection)}
              />
            </div>
          ) : activeSection === 'profile' ? (
            <div key="profile" className="animate-panel-enter">
              <ProfileSettingsView user={authUser} onUserUpdated={setAuthUser} />
            </div>
          ) : activeSection === 'admin' && authUser.role === 'super_admin' ? (
            <div key="admin" className="animate-panel-enter">
              <AdminConsoleView
                onOpenExamInBuilder={handleOpenExamInBuilder}
                initialTab={adminInitialTab}
                onLandingSettingsSaved={setLandingSettings}
                onPreviewLanding={() => {
                  setInlineEditLanding(false);
                  setShowLandingPreview(true);
                }}
                onInlineEditLanding={() => {
                  setInlineEditLanding(true);
                  setShowLandingPreview(true);
                }}
              />
            </div>
          ) : (activeSection === 'landing-themes' ||
              activeSection === 'landing-content' ||
              activeSection === 'landing-footer') &&
            authUser.role === 'super_admin' ? (
            <div key={activeSection} className="animate-panel-enter">
              <LandingSettingsAdminEditor
                mode={
                  activeSection === 'landing-content'
                    ? 'content'
                    : activeSection === 'landing-footer'
                      ? 'footer'
                      : 'themes'
                }
                onSaved={setLandingSettings}
                onPreviewLanding={() => {
                  setInlineEditLanding(false);
                  setShowLandingPreview(true);
                }}
                onInlineEditLanding={() => {
                  setInlineEditLanding(true);
                  setShowLandingPreview(true);
                }}
              />
            </div>
          ) : activeSection === 'builder' ? null : activeTab === 'paper' ? (
            activeSection === 'listening' ? (
              <ListeningPaperPreview
                data={listeningData}
                includeQ2={includeListeningQ2}
                renumberSequentially={renumberListening}
              />
            ) : activeSection === 'exam2' ? (
              <Exam2PaperPreview
                data={exam2Data}
                showAnswers={showAnswersOnPaper}
                onUpdateField={handleUpdateExam2Field}
              />
            ) : (
              <ExamPaperPreview data={exam1Data} showAnswers={showAnswersOnPaper} />
            )
          ) : activeTab === 'text' ? (
            <CleanTextView fullText={fullCleanText} blocks={cleanBlocks} />
          ) : activeSection === 'exam2' ? (
            <Exam2AnswerKeyView data={exam2Data} />
          ) : (
            <AnswerKeyView data={exam1Data} />
          )}
        </main>
      </div>
      <ChangelogModal open={showChangelog} onClose={() => setShowChangelog(false)} />
    </div>
  );
}
