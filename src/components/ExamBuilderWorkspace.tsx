import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PRESET_SARBARG, parseBulkQuestions } from '../data/examBuilderPresets';
import {
  AfterImagesPosition,
  AnswerKeyConfig,
  DEFAULT_ENGLISH_FONT,
  DEFAULT_EXAM_INSTRUCTION,
  DEFAULT_HEADER_NOTICE_TEXT,
  DEFAULT_PERSIAN_FONT,
  ENGLISH_FONT_OPTIONS,
  EXAM_GRADE_OPTIONS,
  EXAM_HEADER_TEMPLATE_LIST,
  EXAM_TERM_OPTIONS,
  EXAM_TRACK_OPTIONS,
  ExamDensityPreset,
  ExamDigitMode,
  ExamHeaderConfig,
  ExamHeaderTemplate,
  ExamQuestion,
  GraderRowMode,
  HeaderRepeatMode,
  MatchingBlock,
  MatchingLabelStyle,
  OptionLayout,
  OptionStyle,
  PERSIAN_FONT_OPTIONS,
  QuestionAnswer,
  QuestionImage,
  QuestionImageLayout,
  QuestionTable,
  SavedBankPreset,
  StudentAnswerSheetConfig,
  formatMatchingLabel,
  getCurrentAcademicYear,
  getCurrentPersianDatePrefix,
  getCurrentPersianDateString,
} from '../types/examBuilder';
import {
  StandardExamSheet,
  downloadStandardExamDoc,
  generateStandaloneExamHtml,
} from './StandardExamSheet';
import { StandardAnswerKeySheet } from './StandardAnswerKeySheet';
import { AnswerKeyTabPanel } from './AnswerKeyTabPanel';
import { StandardStudentAnswerSheet } from './StandardStudentAnswerSheet';
import { StudentAnswerSheetTabPanel } from './StudentAnswerSheetTabPanel';
import { MathFormulaModal } from './MathFormulaModal';
import { MathDiagramModal } from './MathDiagramModal';
import { ShapeStudioModal } from './ShapeStudioModal';
import { InlineTableModal } from './InlineTableModal';
import { MatchingTableModal } from './MatchingTableModal';
import { ImageCropperModal, type ImageCropperResult } from './ImageCropperModal';
import { LocalLibraryImageInput, UserImageLibraryModal } from './UserImageLibraryModal';
import { JsonImportModal, type JsonImportProgress, type JsonImportTargetMode } from './JsonImportModal';
import { RubberSegment } from './RubberSegment';
import {
  type ParsedJsonImportResult,
  resolveImportedQuestionImages,
} from '../utils/jsonQuestionImport';
import { StyledSelect } from './StyledSelect';
import { ConfirmDialog } from './ConfirmDialog';
import { PaginationBar, usePagination } from './PaginationBar';
import {
  RandomBankPickerCard,
  type BankPickerItem,
  classifyQuestionCategory,
  getQuestionCategoryLabel,
} from './RandomBankPickerCard';
import { QuickScoreEditorPanel } from './QuickScoreEditorPanel';
import { downloadStandardExamDocx } from '../utils/docxExportStandard';
import { downloadAnswerKeyDocx } from '../utils/docxExportAnswerKey';
import { downloadStudentAnswerSheetDocx } from '../utils/docxExportStudentAnswerSheet';
import { exportStandardSheetsToPdf } from '../utils/pdfExportStandard';
import {
  buildAnswerKeyPlainText,
  detectBlankCount,
  ensureBlankSlots,
  generateStandaloneAnswerKeyHtml,
  getOptionLetter,
  getOptionLetters,
  hasQuestionAnswer,
  resolveAnswerKeyConfig,
  resolveEffectiveAnswerKind,
  updateQuestionAnswer,
} from '../utils/answerKeyHelpers';
import {
  generateStandaloneStudentAnswerSheetHtml,
  resolveStudentAnswerSheetConfig,
} from '../utils/studentAnswerSheetHelpers';
import {
  dataUrlToQuestionImage,
  formatKbPersian,
  isPlaceholderImageDataUrl,
  persistImageToUserLibrary,
  processUploadedQuestionImage,
} from '../utils/imageUploadHelper';
import {
  InlineTableSpec,
  clampSpacingOffset,
  computeTotalScore,
  findInlineTablesInText,
  formatPersianTitleDigits,
  getOptionLabels,
  isExamPureEnglish,
  isPrimarilyEnglish,
  isTrueFalseStyle,
  parsePersianInt,
  resolveExamDateDisplay,
  resolveGraderRowMode,
  resolveHeaderRepeatMode,
  splitMixedSegments,
  toPersianDigits,
} from '../utils/mixedTextHelpers';
import {
  extractFormulasInText,
  findFormulaSpanAtOffset,
  hasMathFormula,
  renderKaTeXHtml,
} from '../utils/richTextMath';
import { apiFetch } from '../utils/authClient';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  Bold,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Columns2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FileUp,
  FolderOpen,
  GripVertical,
  ImagePlus,
  Layers,
  LayoutGrid,
  Loader2,
  Minus,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  Redo2,
  Save,
  Scissors,
  Search,
  Shapes,
  Sigma,
  Smartphone,
  Table2,
  Trash2,
  TrendingUp,
  Underline,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { RichWysiwygEditor, type RichWysiwygHandle } from './RichWysiwygEditor';
import {
  A4ZoomToolbar,
  ZoomableA4Viewport,
  type A4ZoomMode,
} from './ZoomableA4Viewport';

type EditorTab = 'questions' | 'answers' | 'student-sheet' | 'header' | 'bank' | 'bulk';

interface ExamSummary {
  id: string;
  title: string;
  courseName: string;
  examGrade?: string;
  examTerm?: string;
  examTrack?: string;
  questionCount: number;
  updatedAt: string;
  accessType?: 'owner' | 'public' | 'shared';
  canEdit?: boolean;
  isPublic?: boolean;
  ownerName?: string;
  ownerUserId?: string;
}

interface BankSource {
  id: string;
  title: string;
  count: number;
  examGrade?: string;
  examTerm?: string;
  examTrack?: string;
}

interface BankQuestion extends ExamQuestion {
  rawId: string;
  sourceType: 'exam' | 'bank';
  examId: string;
  examTitle: string;
}

const EMPTY_DRAFT: Omit<ExamQuestion, 'id'> = {
  prompt: '',
  codeBlock: '',
  optionStyle: 'abcd_fa',
  optionLayout: 'auto',
  options: ['', '', '', ''],
  score: '۳',
  blankLines: 0,
  images: [],
  imageLayout: 'row',
  afterImagesText: '',
  afterImagesPosition: 'below',
  tables: [],
  matching: undefined,
  answer: undefined,
};

function cloneAnswer(ans?: QuestionAnswer): QuestionAnswer | undefined {
  if (!ans) return undefined;
  return {
    ...ans,
    blankAnswers: ans.blankAnswers ? [...ans.blankAnswers] : undefined,
  };
}

function cloneTables(tables?: QuestionTable[]): QuestionTable[] {
  return (tables ?? []).map((t) => ({
    ...t,
    cells: t.cells.map((row) => [...row]),
  }));
}

function cloneMatching(m?: MatchingBlock | null): MatchingBlock | undefined {
  if (!m) return undefined;
  return {
    ...m,
    rightItems: [...(m.rightItems ?? [])],
    leftItems: [...(m.leftItems ?? [])],
  };
}

function createDefaultMatching(): MatchingBlock {
  return {
    enabled: true,
    showTitles: false,
    outerBorder: false,
    innerBorder: false,
    direction: 'rtl',
    widthPercent: 0,
    align: 'right',
    rightTitle: 'ستون اول',
    leftTitle: 'ستون دوم',
    rightStyle: '1_dash',
    leftStyle: 'fa_paren_p',
    rightItems: ['مورد اول', 'مورد دوم', 'مورد سوم'],
    leftItems: ['گزینه اول', 'گزینه دوم', 'گزینه سوم'],
  };
}

function PreviewMixedInline({ text }: { text: string }) {
  const segments = splitMixedSegments(text);
  return (
    <>
      {segments.map((seg, i) =>
        seg.isEnglish ? (
          <bdi key={i} dir="ltr" className="font-courier font-semibold px-0.5">
            {seg.text}
          </bdi>
        ) : (
          <span key={i}>{toPersianDigits(seg.text)}</span>
        )
      )}
    </>
  );
}

interface ExamBuilderWorkspaceProps {
  userId?: string;
  requestedExamId?: string | null;
  onRequestedExamConsumed?: () => void;
  requestedBankExamId?: string | null;
  requestedBankNonce?: number;
  isSuperAdmin?: boolean;
  themeControl?: React.ReactNode;
}

interface CropTaskItem {
  source: File | string;
  sourceName?: string;
  mode: 'append' | 'replace';
  targetQuestionId: string;
  replaceImageId?: string;
  slot?: 'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3' | 'headerLogo';
}

export const ExamBuilderWorkspace: React.FC<ExamBuilderWorkspaceProps> = ({
  userId,
  requestedExamId,
  onRequestedExamConsumed,
  requestedBankExamId,
  requestedBankNonce,
  isSuperAdmin = false,
  themeControl,
}) => {
  const lastExamStorageKey = `tarrah_soal_last_exam_${userId || 'guest'}`;
  const tabStorageKey = `tarrah_soal_builder_tab_${userId || 'guest'}`;
  const previewStorageKey = `tarrah_soal_builder_preview_${userId || 'guest'}`;
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [activeExamId, setActiveExamId] = useState<string>('');
  const [examTitle, setExamTitle] = useState<string>('');
  const [header, setHeader] = useState<ExamHeaderConfig>(PRESET_SARBARG.header);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [isLoadingExam, setIsLoadingExam] = useState(true);
  const [activeExamCanEdit, setActiveExamCanEdit] = useState(true);
  const [activeExamAccessType, setActiveExamAccessType] = useState<'owner' | 'public' | 'shared'>('owner');
  const [activeExamOwnerName, setActiveExamOwnerName] = useState('');
  const [cloningActiveExam, setCloningActiveExam] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [dbError, setDbError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [newExamOpen, setNewExamOpen] = useState(false);
  const [examInfoOpen, setExamInfoOpen] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant?: 'danger' | 'warning';
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [isRenamingExam, setIsRenamingExam] = useState(false);
  const [renameExamDraft, setRenameExamDraft] = useState('');
  const [savingRenameExam, setSavingRenameExam] = useState(false);

  const [editorTab, setEditorTabState] = useState<EditorTab>(() => {
    try {
      const saved = localStorage.getItem(tabStorageKey);
      if (
        saved === 'questions' ||
        saved === 'answers' ||
        saved === 'student-sheet' ||
        saved === 'header' ||
        saved === 'bank' ||
        saved === 'bulk'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'questions';
  });
  const setEditorTab = useCallback(
    (next: EditorTab) => {
      setEditorTabState(next);
      try {
        localStorage.setItem(tabStorageKey, next);
      } catch {
        // ignore
      }
    },
    [tabStorageKey]
  );

  const [previewView, setPreviewViewState] = useState<
    'paper' | 'answer-print' | 'answer-mobile' | 'student-sheet'
  >(() => {
    try {
      const saved = localStorage.getItem(previewStorageKey);
      if (
        saved === 'paper' ||
        saved === 'answer-print' ||
        saved === 'answer-mobile' ||
        saved === 'student-sheet'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'paper';
  });
  const setPreviewView = useCallback(
    (next: 'paper' | 'answer-print' | 'answer-mobile' | 'student-sheet') => {
      setPreviewViewState(next);
      try {
        localStorage.setItem(previewStorageKey, next);
      } catch {
        // ignore
      }
    },
    [previewStorageKey]
  );
  const [showInlineKey, setShowInlineKey] = useState<boolean>(false);
  const [workspaceLayout, setWorkspaceLayout] = useState<'split' | 'stacked'>(() => {
    try {
      return localStorage.getItem('tarrah_soal_layout_v2') === 'stacked' ? 'stacked' : 'split';
    } catch {
      return 'split';
    }
  });
  const handleChangeWorkspaceLayout = (mode: 'split' | 'stacked') => {
    setWorkspaceLayout(mode);
    try {
      localStorage.setItem('tarrah_soal_layout_v2', mode);
    } catch {
      // ignore storage quota errors
    }
  };
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Omit<ExamQuestion, 'id'>>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bulkText, setBulkText] = useState('');

  // Bank state (exam-based + search + multi-select + Selected/Unselected tabs + preview modal)
  const [bankItems, setBankItems] = useState<BankQuestion[]>([]);
  const [bankSources, setBankSources] = useState<BankSource[]>([]);
  const [bankSearch, setBankSearch] = useState('');
  const [bankSourceSearch, setBankSourceSearch] = useState('');
  const [bankGradeFilter, setBankGradeFilter] = useState('');
  const [bankTermFilter, setBankTermFilter] = useState('');
  const [bankTrackFilter, setBankTrackFilter] = useState('');
  const [newExamGrade, setNewExamGrade] = useState('');
  const [newExamTerm, setNewExamTerm] = useState('');
  const [newExamTrack, setNewExamTrack] = useState('');
  const [bankExamFilter, setBankExamFilter] = useState('');
  const [bankAddedTab, setBankAddedTab] = useState<'unselected' | 'selected'>('unselected');
  const [bankLoading, setBankLoading] = useState(false);
  const [selectedBankIds, setSelectedBankIds] = useState<Set<string>>(new Set());
  const [previewBankItem, setPreviewBankItem] = useState<BankQuestion | null>(null);
  const bankItemsCacheRef = useRef<Map<string, BankQuestion[]>>(new Map());
  const bankSourcesLoadedRef = useRef(false);

  // Saved Bank Presets (template + questions saved for quick reuse in Bank tab)
  const [bankPresets, setBankPresets] = useState<SavedBankPreset[]>([]);
  const [bankPresetsLoading, setBankPresetsLoading] = useState(false);
  const [bankPresetName, setBankPresetName] = useState('');
  const [bankPresetSaving, setBankPresetSaving] = useState(false);
  const [bankPresetBusyId, setBankPresetBusyId] = useState<string | null>(null);
  const bankPresetsLoadedRef = useRef(false);

  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingAnswerDocx, setIsExportingAnswerDocx] = useState(false);
  const [isExportingStudentSheetDocx, setIsExportingStudentSheetDocx] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewZoomMode, setPreviewZoomMode] = useState<A4ZoomMode>('fit');
  const [previewManualScale, setPreviewManualScale] = useState<number>(1);
  const [previewEffectiveScale, setPreviewEffectiveScale] = useState<number>(1);
  const [previewFitScale, setPreviewFitScale] = useState<number>(1);
  const handlePreviewZoomChange = useCallback((mode: A4ZoomMode, scale: number) => {
    setPreviewZoomMode(mode);
    setPreviewManualScale(scale);
  }, []);
  const handlePreviewEffectiveScaleChange = useCallback((eff: number, fit: number) => {
    setPreviewEffectiveScale((prev) => (Math.abs(prev - eff) > 0.005 ? eff : prev));
    setPreviewFitScale((prev) => (Math.abs(prev - fit) > 0.005 ? fit : prev));
  }, []);
  const [isFormOpen, setIsFormOpen] = useState(true);
  const [questionsDrawerOpen, setQuestionsDrawerOpen] = useState(false);
  const [quickScoreOpen, setQuickScoreOpen] = useState(false);
  const [isDropzoneHover, setIsDropzoneHover] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const headerLogoInputRef = useRef<HTMLInputElement | null>(null);
  const [jsonImportModalOpen, setJsonImportModalOpen] = useState(false);
  const [isImportingExamJson, setIsImportingExamJson] = useState(false);
  const [jsonImportProgress, setJsonImportProgress] = useState<JsonImportProgress | null>(null);
  const cancelJsonImportRef = useRef(false);
  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfSelectedFile, setPdfSelectedFile] = useState<File | null>(null);
  const [pdfImportMode, setPdfImportMode] = useState<'new_exam' | 'append_exam'>('new_exam');
  const [pdfWithoutHeader, setPdfWithoutHeader] = useState<boolean>(true);
  const [pdfCustomTitle, setPdfCustomTitle] = useState<string>('');
  const [isImportingPdf, setIsImportingPdf] = useState<boolean>(false);
  const [pdfImportError, setPdfImportError] = useState<string | null>(null);
  const [pdfDropHover, setPdfDropHover] = useState<boolean>(false);
  const promptTextareaRef = useRef<RichWysiwygHandle | null>(null);
  const codeTextareaRef = useRef<RichWysiwygHandle | null>(null);
  const afterTextRef = useRef<RichWysiwygHandle | null>(null);
  const answerTextRef = useRef<RichWysiwygHandle | null>(null);
  const optionInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const editSnapshotRef = useRef<ExamQuestion | null>(null);
  const initialRequestedExamIdRef = useRef<string | null | undefined>(requestedExamId);

  type UndoFieldKey = 'prompt' | 'codeBlock' | 'afterImagesText' | 'answerText';
  const [wysiwygFormatState, setWysiwygFormatState] = useState<
    Record<'prompt' | 'codeBlock' | 'afterImagesText' | 'answerText', { bold: boolean; underline: boolean }>
  >({
    prompt: { bold: false, underline: false },
    codeBlock: { bold: false, underline: false },
    afterImagesText: { bold: false, underline: false },
    answerText: { bold: false, underline: false },
  });
  const historyMapRef = useRef<
    Record<UndoFieldKey, { stack: string[]; idx: number; lastTypingTs: number }>
  >({
    prompt: { stack: [''], idx: 0, lastTypingTs: 0 },
    codeBlock: { stack: [''], idx: 0, lastTypingTs: 0 },
    afterImagesText: { stack: [''], idx: 0, lastTypingTs: 0 },
    answerText: { stack: [''], idx: 0, lastTypingTs: 0 },
  });
  const [, setHistoryTick] = useState(0);

  const resetFieldHistoriesFrom = useCallback(
    (source?: {
      prompt?: string;
      codeBlock?: string;
      afterImagesText?: string;
      answer?: QuestionAnswer;
    }) => {
      historyMapRef.current = {
        prompt: { stack: [source?.prompt || ''], idx: 0, lastTypingTs: 0 },
        codeBlock: { stack: [source?.codeBlock || ''], idx: 0, lastTypingTs: 0 },
        afterImagesText: { stack: [source?.afterImagesText || ''], idx: 0, lastTypingTs: 0 },
        answerText: { stack: [source?.answer?.answerText || ''], idx: 0, lastTypingTs: 0 },
      };
      setHistoryTick((t) => t + 1);
    },
    []
  );

  const recordFieldHistory = useCallback(
    (field: UndoFieldKey, nextValue: string, isTyping = false) => {
      const h = historyMapRef.current[field];
      const val = String(nextValue || '');
      if (h.stack[h.idx] === val) return;
      const now = Date.now();
      if (isTyping && h.idx === h.stack.length - 1 && h.idx > 0 && now - h.lastTypingTs < 480) {
        h.stack[h.idx] = val;
      } else {
        if (h.idx < h.stack.length - 1) h.stack = h.stack.slice(0, h.idx + 1);
        h.stack.push(val);
        if (h.stack.length > 80) h.stack.shift();
        h.idx = h.stack.length - 1;
      }
      h.lastTypingTs = isTyping ? now : 0;
      setHistoryTick((t) => t + 1);
    },
    []
  );

  const [formulaModalTarget, setFormulaModalTarget] = useState<{
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText';
    optIdx?: number;
    questionId?: string;
    editRange?: { start: number; end: number };
    initialLatex?: string;
    initialDisplayMode?: boolean;
    initialAlign?: 'left' | 'center' | 'right';
  } | null>(null);
  const [tableModalTarget, setTableModalTarget] = useState<{
    field:
      | 'prompt'
      | 'codeBlock'
      | 'afterImagesText'
      | 'option'
      | 'answerText'
      | 'questionAnswer'
      | 'structuredTable';
    optIdx?: number;
    questionId?: string;
    tableId?: string;
    editRange?: { start: number; end: number };
    initialSpec?: InlineTableSpec | null;
  } | null>(null);
  const [diagramModalOpen, setDiagramModalOpen] = useState(false);
  const [shapeModalOpen, setShapeModalOpen] = useState(false);
  const [matchingModalOpen, setMatchingModalOpen] = useState(false);
  const [matchingInsertTarget, setMatchingInsertTarget] = useState<
    'prompt' | 'codeBlock' | 'afterImagesText'
  >('prompt');
  const [visualTargetSlot, setVisualTargetSlot] = useState<
    'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3'
  >('question');
  const [cropQueue, setCropQueue] = useState<CropTaskItem[]>([]);
  const [libraryTarget, setLibraryTarget] = useState<{
    mode: 'append' | 'replace';
    targetQuestionId: string;
    replaceImageId?: string;
    slot?: 'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3' | 'headerLogo';
  } | null>(null);
  const pendingDeviceUploadRef = useRef<{
    mode: 'append' | 'replace';
    targetQuestionId: string;
    replaceImageId?: string;
    slot?: 'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3' | 'headerLogo';
  } | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uniformWidthValue, setUniformWidthValue] = useState<number>(140);

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    index: number;
    position: 'before' | 'after';
  } | null>(null);
  const dragPointerYRef = useRef<number | null>(null);

  const skipNextAutoSaveRef = useRef(true);
  const sidebarScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollRestoreRef = useRef<{
    sidebarTop: number;
    windowX: number;
    windowY: number;
  } | null>(null);

  useLayoutEffect(() => {
    const snap = pendingScrollRestoreRef.current;
    if (!snap) return;
    pendingScrollRestoreRef.current = null;

    const applyRestore = () => {
      if (sidebarScrollRef.current) {
        sidebarScrollRef.current.scrollTop = snap.sidebarTop;
      }
      if (window.scrollY !== snap.windowY || window.scrollX !== snap.windowX) {
        window.scrollTo(snap.windowX, snap.windowY);
      }
    };

    applyRestore();
    const rafId = requestAnimationFrame(applyRestore);
    return () => cancelAnimationFrame(rafId);
  }, [questions]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const fetchExamsList = useCallback(async () => {
    const res = await apiFetch('/api/exams?scope=accessible');
    if (!res.ok) throw new Error('خطا در دریافت لیست آزمون‌ها از دیتابیس');
    const json = (await res.json()) as { exams: ExamSummary[] };
    const rankExam = (ex: ExamSummary): number => {
      if (userId && ex.ownerUserId) {
        if (ex.ownerUserId === userId) return 0;
        if (ex.accessType === 'shared') return 1;
        if (ex.isPublic || ex.accessType === 'public') return 2;
        return 3;
      }
      if (ex.accessType === 'owner') return 0;
      if (ex.accessType === 'shared') return 1;
      return 2;
    };
    const sorted = [...(json.exams || [])].sort((a, b) => rankExam(a) - rankExam(b));
    setExams(sorted);
    return sorted;
  }, [userId]);

  const fetchBankItems = useCallback(async (q = '', examId = '', forceRefresh = false) => {
    const trimmedExamId = examId.trim();
    const params = new URLSearchParams();
    if (!trimmedExamId) {
      if (!forceRefresh && bankSourcesLoadedRef.current) return;
      params.set('sourcesOnly', '1');
      const res = await apiFetch(`/api/question-bank?${params.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as { items: BankQuestion[]; sources: BankSource[] };
      bankSourcesLoadedRef.current = true;
      setBankItems([]);
      setBankSources(json.sources);
      return;
    }
    const trimmedQ = q.trim();
    if (!forceRefresh && !trimmedQ && bankItemsCacheRef.current.has(trimmedExamId)) {
      setBankItems(bankItemsCacheRef.current.get(trimmedExamId) ?? []);
      return;
    }
    if (trimmedQ) params.set('q', trimmedQ);
    params.set('examId', trimmedExamId);
    setBankLoading(true);
    try {
      const res = await apiFetch(`/api/question-bank?${params.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as { items: BankQuestion[]; sources: BankSource[] };
      bankSourcesLoadedRef.current = true;
      if (!trimmedQ) {
        bankItemsCacheRef.current.set(trimmedExamId, json.items);
      }
      setBankItems(json.items);
      setBankSources(json.sources);
    } finally {
      setBankLoading(false);
    }
  }, []);

  const fetchBankPresets = useCallback(async (force = false) => {
    if (!force && bankPresetsLoadedRef.current) return;
    setBankPresetsLoading(true);
    try {
      const res = await apiFetch('/api/bank-presets');
      if (!res.ok) return;
      const json = (await res.json()) as { presets: SavedBankPreset[] };
      bankPresetsLoadedRef.current = true;
      setBankPresets(json.presets || []);
    } finally {
      setBankPresetsLoading(false);
    }
  }, []);

  const loadExamById = useCallback(async (id: string) => {
    setIsLoadingExam(true);
    setDbError(null);
    try {
      const res = await apiFetch(`/api/exams/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error('خطا در بارگذاری آزمون');
      const data = (await res.json()) as {
        id: string;
        title: string;
        header: ExamHeaderConfig;
        questions: ExamQuestion[];
        canEdit?: boolean;
        accessType?: 'owner' | 'public' | 'shared';
        ownerName?: string;
      };
      skipNextAutoSaveRef.current = true;
      setActiveExamId(data.id);
      setExamTitle(data.title);
      setHeader({
        ...data.header,
        examDate: resolveExamDateDisplay(data.header.examDate),
      });
      setQuestions(data.questions);
      setActiveExamCanEdit(data.canEdit !== false);
      setActiveExamAccessType(data.accessType || 'owner');
      setActiveExamOwnerName(data.ownerName || '');
      setSelectedQuestionId(data.questions[0]?.id ?? null);
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
      resetFieldHistoriesFrom(EMPTY_DRAFT);
      setSaveState('saved');
      try {
        localStorage.setItem(lastExamStorageKey, data.id);
      } catch {
        // ignore storage quota errors
      }
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطای ارتباط با دیتابیس');
    } finally {
      setIsLoadingExam(false);
    }
  }, [lastExamStorageKey, resetFieldHistoriesFrom]);

  const handleCloneActiveExamToMine = async () => {
    if (!activeExamId) return;
    setCloningActiveExam(true);
    setDbError(null);
    try {
      const res = await apiFetch(`/api/exams/${encodeURIComponent(activeExamId)}/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: `${examTitle} (کپی من)` }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'خطا در کپی کردن آزمون');
      }
      await fetchExamsList();
      await loadExamById(data.id);
      showToast('نسخه اختصاصی آزمون در حساب شما ساخته شد؛ اکنون قابل ویرایش است.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در کپی آزمون');
    } finally {
      setCloningActiveExam(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await fetchExamsList();
        if (list.length > 0) {
          let lastSavedId: string | null = null;
          try {
            lastSavedId = localStorage.getItem(lastExamStorageKey);
          } catch {
            lastSavedId = null;
          }
          const firstMine = list.find((ex) =>
            userId && ex.ownerUserId ? ex.ownerUserId === userId : ex.accessType === 'owner'
          );
          const initialReq = initialRequestedExamIdRef.current;
          const usedInitialReq = Boolean(initialReq && list.some((ex) => ex.id === initialReq));
          const preferred = usedInitialReq
            ? (initialReq as string)
            : lastSavedId && list.some((ex) => ex.id === lastSavedId)
              ? lastSavedId
              : (firstMine?.id ?? list[0].id);
          await loadExamById(preferred);
          if (usedInitialReq) {
            onRequestedExamConsumed?.();
          }
        } else {
          setIsLoadingExam(false);
        }
        await fetchBankItems();
      } catch (err) {
        setDbError(err instanceof Error ? err.message : 'خطا در اتصال به دیتابیس لوکال');
        setIsLoadingExam(false);
      }
    })();
  }, [fetchExamsList, loadExamById, fetchBankItems, lastExamStorageKey, userId, onRequestedExamConsumed]);

  useEffect(() => {
    if (!requestedExamId || !exams.length) return;
    if (exams.some((ex) => ex.id === requestedExamId)) {
      if (requestedExamId !== activeExamId) {
        void loadExamById(requestedExamId);
      }
      onRequestedExamConsumed?.();
    }
  }, [requestedExamId, exams, activeExamId, loadExamById, onRequestedExamConsumed]);

  useEffect(() => {
    if (!requestedBankExamId) return;
    setEditorTab('bank');
    setBankExamFilter(requestedBankExamId);
    setBankSearch('');
    setBankAddedTab('unselected');
    setSelectedBankIds(new Set());
    void fetchBankItems('', requestedBankExamId);
    if (!bankPresetsLoadedRef.current) {
      void fetchBankPresets();
    }
  }, [requestedBankExamId, requestedBankNonce, fetchBankItems, fetchBankPresets]);

  // Smooth edge auto-scroll while dragging a question near top/bottom of viewport
  useEffect(() => {
    if (draggedIndex === null) {
      dragPointerYRef.current = null;
      return;
    }

    const onWindowDragOver = (e: DragEvent) => {
      dragPointerYRef.current = e.clientY;
    };
    const onWindowDragEnd = () => {
      dragPointerYRef.current = null;
    };

    window.addEventListener('dragover', onWindowDragOver);
    window.addEventListener('dragend', onWindowDragEnd);
    window.addEventListener('drop', onWindowDragEnd);

    let rafId = 0;
    const tick = () => {
      const y = dragPointerYRef.current;
      if (y !== null) {
        const edge = 95;
        if (y < edge) {
          const speed = Math.ceil(((edge - y) / edge) * 18);
          window.scrollBy(0, -speed);
        } else if (y > window.innerHeight - edge) {
          const speed = Math.ceil(((y - (window.innerHeight - edge)) / edge) * 18);
          window.scrollBy(0, speed);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('dragover', onWindowDragOver);
      window.removeEventListener('dragend', onWindowDragEnd);
      window.removeEventListener('drop', onWindowDragEnd);
    };
  }, [draggedIndex]);

  // Close preview dialog on Escape
  useEffect(() => {
    if (!previewBankItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewBankItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewBankItem]);

  const persistExamNow = useCallback(
    async (
      targetId: string,
      nextTitle: string,
      nextHeader: ExamHeaderConfig,
      nextQuestions: ExamQuestion[]
    ) => {
      if (!targetId || !activeExamCanEdit) return;
      setSaveState('saving');
      setDbError(null);
      try {
        const res = await apiFetch(`/api/exams/${encodeURIComponent(targetId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: nextTitle,
            header: nextHeader,
            questions: nextQuestions,
          }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || 'ذخیره در دیتابیس با خطا مواجه شد.');
        }
        const savedData = (await res.json().catch(() => ({}))) as {
          id?: string;
          forkedFromPublic?: boolean;
        };
        if (savedData.forkedFromPublic && savedData.id && savedData.id !== targetId) {
          skipNextAutoSaveRef.current = true;
          setActiveExamId(savedData.id);
          setActiveExamAccessType('owner');
          setActiveExamCanEdit(true);
          try {
            localStorage.setItem(lastExamStorageKey, savedData.id);
          } catch {
            // ignore
          }
        }
        setSaveState('saved');
        await fetchExamsList();
      } catch (err) {
        setSaveState('error');
        setDbError(err instanceof Error ? err.message : 'خطا در ذخیره دیتابیس');
      }
    },
    [fetchExamsList, activeExamCanEdit, lastExamStorageKey]
  );

  const handleQuickRenameExam = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeExamId) return;
    const trimmed = renameExamDraft.trim();
    if (!trimmed) return;
    setSavingRenameExam(true);
    setDbError(null);
    try {
      if (activeExamAccessType === 'owner') {
        const res = await apiFetch(`/api/exams/${encodeURIComponent(activeExamId)}/rename`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: trimmed }),
        });
        const data = (await res.json().catch(() => ({}))) as { title?: string; error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'خطا در تغییر نام آزمون');
        }
        skipNextAutoSaveRef.current = true;
        setExamTitle(data.title || trimmed);
        setIsRenamingExam(false);
        await fetchExamsList();
        showToast('نام آزمون تغییر یافت.');
      } else {
        setExamTitle(trimmed);
        setIsRenamingExam(false);
        await persistExamNow(activeExamId, trimmed, header, questions);
        showToast('نام آزمون تغییر یافت.');
      }
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در تغییر نام آزمون');
    } finally {
      setSavingRenameExam(false);
    }
  };

  // Debounced auto-save to SQLite on changes
  useEffect(() => {
    if (!activeExamId || isLoadingExam || !activeExamCanEdit) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void persistExamNow(activeExamId, examTitle, header, questions);
    }, 500);
    return () => clearTimeout(timer);
  }, [activeExamId, activeExamCanEdit, examTitle, header, questions, isLoadingExam, persistExamNow]);

  const handleCreateNewExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newExamTitle.trim() || 'آزمون جدید';
    try {
      const res = await apiFetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          header: {
            ...PRESET_SARBARG.header,
            courseName: '',
            gradeLevel: '',
            fieldOfStudy: '',
            examGrade: newExamGrade,
            examTerm: newExamTerm,
            examTrack: newExamTrack,
            examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${getCurrentAcademicYear()}`,
            examDate: getCurrentPersianDatePrefix(),
            persianFont: DEFAULT_PERSIAN_FONT,
            englishFont: DEFAULT_ENGLISH_FONT,
          },
          questions: [],
        }),
      });
      if (!res.ok) throw new Error('خطا در ایجاد آزمون جدید');
      const created = (await res.json()) as { id: string };
      setNewExamTitle('');
      setNewExamGrade('');
      setNewExamTerm('');
      setNewExamTrack('');
      setNewExamOpen(false);
      await fetchExamsList();
      await loadExamById(created.id);
      showToast(`آزمون «${title}» ایجاد شد.`);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در ایجاد آزمون');
    }
  };

  const handleDeleteCurrentExam = async () => {
    if (!activeExamId) return;
    try {
      const res = await apiFetch(`/api/exams/${encodeURIComponent(activeExamId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'خطا در حذف آزمون');
      }
      const list = await fetchExamsList();
      if (list.length > 0) {
        await loadExamById(list[0].id);
      } else {
        setActiveExamId('');
        setQuestions([]);
        try {
          localStorage.removeItem(lastExamStorageKey);
        } catch {
          // ignore
        }
      }
      showToast('آزمون حذف شد.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در حذف آزمون');
    }
  };

  const handleEditQuestion = (q: ExamQuestion) => {
    editSnapshotRef.current = {
      ...q,
      options: [...q.options] as [string, string, string, string],
      images: (q.images ?? []).map((img) => ({ ...img })),
      tables: cloneTables(q.tables),
      matching: cloneMatching(q.matching),
      answer: cloneAnswer(q.answer),
    };
    setEditingId(q.id);
    setSelectedQuestionId(q.id);
    setIsFormOpen(true);
    setImageError(null);
    const mainImgs = (q.images ?? []).filter((im) => !im.slot || im.slot === 'question');
    if (mainImgs.length > 0) {
      setUniformWidthValue(mainImgs[0].width || 140);
    }
    const nextDraftObj: Omit<ExamQuestion, 'id'> = {
      prompt: q.prompt,
      codeBlock: q.codeBlock,
      optionStyle: q.optionStyle,
      optionLayout: q.optionLayout,
      options: [...q.options] as [string, string, string, string],
      score: q.score,
      rowLabel: q.rowLabel || '',
      blankLines: q.blankLines,
      images: (q.images ?? []).map((img) => ({ ...img })),
      imageLayout: q.imageLayout || (mainImgs.length >= 2 ? 'row' : 'stack'),
      afterImagesText: q.afterImagesText || '',
      afterImagesPosition: q.afterImagesPosition || 'below',
      tables: cloneTables(q.tables),
      matching: cloneMatching(q.matching),
      answer: cloneAnswer(q.answer),
    };
    setDraft(nextDraftObj);
    resetFieldHistoriesFrom(nextDraftObj);
    setEditorTab('questions');
    if (previewView !== 'paper') {
      setPreviewView('paper');
    }
    const targetQId = q.id;
    requestAnimationFrame(() => {
      const isSideBySideDesktop =
        workspaceLayout !== 'stacked' && typeof window !== 'undefined' && window.innerWidth >= 1280;
      if (isSideBySideDesktop && sidebarScrollRef.current) {
        sidebarScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        document
          .getElementById('exam-question-form-anchor')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setTimeout(() => {
        const sheetRow = document.querySelector(
          `[data-q-row-id="${CSS.escape(targetQId)}"]`
        ) as HTMLElement | null;
        if (sheetRow && isSideBySideDesktop) {
          sheetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);
    });
  };

  const handleStartNewQuestion = () => {
    editSnapshotRef.current = null;
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    resetFieldHistoriesFrom(EMPTY_DRAFT);
    setIsFormOpen(true);
    setImageError(null);
    requestAnimationFrame(() => {
      document
        .getElementById('exam-question-form-anchor')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleDuplicateQuestion = (q: ExamQuestion) => {
    const cloned: ExamQuestion = {
      ...q,
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      options: [...q.options] as [string, string, string, string],
      images: (q.images ?? []).map((img, i) => ({
        ...img,
        id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      })),
      tables: cloneTables(q.tables),
      matching: cloneMatching(q.matching),
      answer: cloneAnswer(q.answer),
    };
    setQuestions((prev) => {
      const idx = prev.findIndex((item) => item.id === q.id);
      if (idx === -1) return [...prev, cloned];
      const next = [...prev];
      next.splice(idx + 1, 0, cloned);
      return next;
    });
    setSelectedQuestionId(cloned.id);
    showToast('کپی سوال با موفقیت ایجاد شد.');
  };

  const handleCancelEdit = () => {
    if (editingId && editSnapshotRef.current && editSnapshotRef.current.id === editingId) {
      const snap = editSnapshotRef.current;
      setQuestions((prev) => prev.map((q) => (q.id === editingId ? snap : q)));
    }
    editSnapshotRef.current = null;
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    resetFieldHistoriesFrom(EMPTY_DRAFT);
    setImageError(null);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const hasImages = (draft.images ?? []).length > 0;
    const hasTables = (draft.tables ?? []).length > 0;
    const hasMatching = Boolean(
      draft.matching?.enabled &&
        ((draft.matching.rightItems?.length ?? 0) > 0 || (draft.matching.leftItems?.length ?? 0) > 0)
    );
    if (
      !draft.prompt.trim() &&
      !draft.codeBlock.trim() &&
      !(draft.afterImagesText || '').trim() &&
      !hasImages &&
      !hasTables &&
      !hasMatching
    ) {
      return;
    }

    if (editingId) {
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === editingId
            ? {
                ...draft,
                id: editingId,
                images: (draft.images ?? []).map((img) => ({ ...img })),
                imageLayout: draft.imageLayout,
                afterImagesText: draft.afterImagesText || '',
                afterImagesPosition: draft.afterImagesPosition || 'below',
                tables: cloneTables(draft.tables),
                matching: cloneMatching(draft.matching),
                answer: cloneAnswer(draft.answer),
              }
            : q
        )
      );
      editSnapshotRef.current = null;
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
      resetFieldHistoriesFrom(EMPTY_DRAFT);
      setImageError(null);
      showToast('تغییرات سوال ذخیره شد.');
    } else {
      const newQ: ExamQuestion = {
        ...draft,
        images: (draft.images ?? []).map((img) => ({ ...img })),
        imageLayout: draft.imageLayout,
        afterImagesText: draft.afterImagesText || '',
        afterImagesPosition: draft.afterImagesPosition || 'below',
        tables: cloneTables(draft.tables),
        matching: cloneMatching(draft.matching),
        answer: cloneAnswer(draft.answer),
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setQuestions((prev) => [...prev, newQ]);
      setSelectedQuestionId(newQ.id);
      setDraft(EMPTY_DRAFT);
      resetFieldHistoriesFrom(EMPTY_DRAFT);
      setImageError(null);
      showToast('سوال جدید به آزمون اضافه شد.');
    }
  };

  const handleSaveBankPreset = async () => {
    const trimmed = bankPresetName.trim() || formatPersianTitleDigits(examTitle) || 'قالب و سوالات ذخیره‌شده';
    setBankPresetSaving(true);
    setDbError(null);
    try {
      const pendingFromBank = bankItems
        .filter((it) => selectedBankIds.has(it.id))
        .map((it, idx) => cloneBankQuestion(it, idx));
      const payloadQuestions =
        pendingFromBank.length > 0 ? [...questions, ...pendingFromBank] : questions;
      const res = await apiFetch('/api/bank-presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          header,
          questions: payloadQuestions,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'خطا در ذخیره قالب و سوالات');
      }
      setBankPresetName('');
      await fetchBankPresets(true);
      showToast(`قالب و ${toPersianDigits(payloadQuestions.length)} سوال با نام «${trimmed}» ذخیره شد.`);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در ذخیره قالب');
    } finally {
      setBankPresetSaving(false);
    }
  };

  const handleApplyBankPreset = (preset: SavedBankPreset, mode: 'all' | 'header_only') => {
    const nextHeader: ExamHeaderConfig = {
      ...header,
      ...(preset.header || {}),
      examDate: resolveExamDateDisplay(preset.header?.examDate || header.examDate),
    };
    setHeader(nextHeader);
    if (mode === 'all') {
      const cloned: ExamQuestion[] = (preset.questions || []).map((q, idx) => ({
        ...q,
        id: `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        options: [...(q.options || ['', '', '', ''])] as [string, string, string, string],
        images: (q.images ?? []).map((img, i) => ({
          ...img,
          id: `img-${Date.now()}-${idx}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        })),
        tables: cloneTables(q.tables),
        matching: cloneMatching(q.matching),
      }));
      setQuestions(cloned);
      setSelectedQuestionId(cloned[0]?.id ?? null);
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
      setSelectedBankIds(new Set());
      showToast(
        `قالب «${preset.name}» همراه با ${toPersianDigits(cloned.length)} سوال روی آزمون اعمال شد.`
      );
    } else {
      showToast(`تنظیمات سربرگ قالب «${preset.name}» اعمال شد.`);
    }
  };

  const handleUpdateBankPreset = async (preset: SavedBankPreset) => {
    setBankPresetBusyId(preset.id);
    setDbError(null);
    try {
      const pendingFromBank = bankItems
        .filter((it) => selectedBankIds.has(it.id))
        .map((it, idx) => cloneBankQuestion(it, idx));
      const payloadQuestions =
        pendingFromBank.length > 0 ? [...questions, ...pendingFromBank] : questions;
      const res = await apiFetch(`/api/bank-presets/${encodeURIComponent(preset.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: preset.name,
          header,
          questions: payloadQuestions,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'خطا در بروزرسانی قالب');
      }
      await fetchBankPresets(true);
      showToast(`قالب «${preset.name}» با سربرگ و سوالات فعلی بروزرسانی شد.`);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در بروزرسانی قالب');
    } finally {
      setBankPresetBusyId(null);
    }
  };

  const handleDeleteBankPreset = async (presetId: string) => {
    setBankPresetBusyId(presetId);
    setDbError(null);
    try {
      const res = await apiFetch(`/api/bank-presets/${encodeURIComponent(presetId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('خطا در حذف قالب ذخیره‌شده');
      setBankPresets((prev) => prev.filter((p) => p.id !== presetId));
      showToast('قالب ذخیره‌شده حذف شد.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در حذف قالب');
    } finally {
      setBankPresetBusyId(null);
    }
  };

  const cloneBankQuestion = (item: BankQuestion, idx = 0): ExamQuestion => ({
    id: `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    prompt: item.prompt,
    codeBlock: item.codeBlock,
    optionStyle: item.optionStyle,
    optionLayout: item.optionLayout,
    options: [...item.options] as [string, string, string, string],
    score: item.score,
    blankLines: item.blankLines,
    images: (item.images ?? []).map((img, i) => ({
      ...img,
      id: `qimg-${Date.now()}-${idx}-${i}-${Math.random().toString(36).slice(2, 5)}`,
    })),
    imageLayout: item.imageLayout,
    afterImagesText: item.afterImagesText || '',
    afterImagesPosition: item.afterImagesPosition || 'below',
    tables: (item.tables ?? []).map((t, ti) => ({
      ...t,
      id: `qtbl-${Date.now()}-${idx}-${ti}-${Math.random().toString(36).slice(2, 5)}`,
      cells: t.cells.map((r) => [...r]),
    })),
    matching: cloneMatching(item.matching),
    answer: cloneAnswer(item.answer),
  });

  const trackBankUsage = (items: BankQuestion[]) => {
    const bankIds: string[] = [];
    const examIds: string[] = [];
    for (const item of items) {
      if (item.sourceType === 'bank') {
        bankIds.push(item.rawId || item.id);
      } else if (item.examId && item.examId !== '__bank__' && item.examId !== activeExamId) {
        examIds.push(item.examId);
      }
    }
    if (bankIds.length === 0 && examIds.length === 0) return;
    void apiFetch('/api/question-bank/track-usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bankIds, examIds, currentExamId: activeExamId }),
    }).catch(() => undefined);
  };

  const handleAddFromBank = (bankItem: BankQuestion) => {
    const cloned = cloneBankQuestion(bankItem);
    setQuestions((prev) => [...prev, cloned]);
    setSelectedQuestionId(cloned.id);
    trackBankUsage([bankItem]);
    showToast('۱ سوال به آزمون فعلی اضافه شد.');
  };

  const handleAddManyFromBank = (itemsToAdd: BankQuestion[]) => {
    if (itemsToAdd.length === 0) return;
    const cloned = itemsToAdd.map((item, idx) => cloneBankQuestion(item, idx));
    setQuestions((prev) => [...prev, ...cloned]);
    setSelectedQuestionId(cloned[0].id);
    setSelectedBankIds(new Set());
    trackBankUsage(itemsToAdd);
    showToast(`${toPersianDigits(cloned.length)} سوال به آزمون فعلی اضافه شد.`);
  };

  const handleAddRandomFromBank = (
    picked: Array<{ item: BankPickerItem; assignedScore: string }>,
    summaryMessage: string
  ) => {
    if (picked.length === 0) {
      showToast(summaryMessage);
      return;
    }
    const cloned = picked.map(({ item, assignedScore }, idx) => ({
      ...cloneBankQuestion(item, idx),
      score: assignedScore,
    }));
    setQuestions((prev) => [...prev, ...cloned]);
    setSelectedQuestionId(cloned[0].id);
    setSelectedBankIds(new Set());
    trackBankUsage(picked.map((p) => p.item));
    setEditorTab('questions');
    setIsFormOpen(false);
    setQuickScoreOpen(true);
    showToast(summaryMessage);
  };

  const handleQuickScoreChange = (questionId: string, nextScore: string) => {
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? { ...q, score: nextScore } : q)));
    if (editingId === questionId) {
      setDraft((prev) => ({ ...prev, score: nextScore }));
    }
  };

  const handleBulkScoreUpdate = (
    updater: (prev: ExamQuestion[]) => ExamQuestion[],
    toastMsg: string
  ) => {
    setQuestions((prev) => updater(prev));
    showToast(toastMsg);
  };

  const handleToggleBankSelection = (id: string) => {
    setSelectedBankIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const getQuestionFingerprint = useCallback(
    (item: { prompt?: string; codeBlock?: string; options?: string[] }): string => {
      const norm = (s: string) =>
        (s || '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
      return [
        norm(item.prompt || ''),
        norm(item.codeBlock || ''),
        ...(item.options || []).map((o) => norm(o)),
      ].join('||');
    },
    []
  );

  const activeExamFingerprints = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      set.add(getQuestionFingerprint(q));
    }
    return set;
  }, [questions, getQuestionFingerprint]);

  const filteredBankSources = useMemo(() => {
    const sq = bankSourceSearch.trim().toLowerCase();
    return bankSources.filter((src) => {
      if (bankGradeFilter && (src.examGrade || '') !== bankGradeFilter) return false;
      if (bankTermFilter && (src.examTerm || '') !== bankTermFilter) return false;
      if (bankTrackFilter && (src.examTrack || '') !== bankTrackFilter) return false;
      if (sq) {
        const hay = `${src.title} ${src.examGrade || ''} ${src.examTerm || ''} ${src.examTrack || ''}`.toLowerCase();
        if (!hay.includes(sq)) return false;
      }
      return true;
    });
  }, [bankSources, bankSourceSearch, bankGradeFilter, bankTermFilter, bankTrackFilter]);

  const { unselectedBankItems, selectedInExamBankItems } = useMemo(() => {
    const qNorm = bankSearch.trim().toLowerCase();
    const unselected: BankQuestion[] = [];
    const selected: BankQuestion[] = [];
    for (const item of bankItems) {
      if (qNorm) {
        const hay = [item.prompt, item.codeBlock, item.examTitle, ...(item.options || [])]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(qNorm)) continue;
      }
      if (activeExamFingerprints.has(getQuestionFingerprint(item))) {
        selected.push(item);
      } else {
        unselected.push(item);
      }
    }
    return { unselectedBankItems: unselected, selectedInExamBankItems: selected };
  }, [bankItems, bankSearch, activeExamFingerprints, getQuestionFingerprint]);

  const selectedBankItems = useMemo(
    () => (selectedBankIds.size === 0 ? [] : bankItems.filter((item) => selectedBankIds.has(item.id))),
    [bankItems, selectedBankIds]
  );

  const sheetQuestions = useMemo(() => {
    const hasDraft =
      !editingId &&
      Boolean(
        draft.prompt.trim() ||
          draft.codeBlock.trim() ||
          (draft.afterImagesText || '').trim() ||
          (draft.images ?? []).length > 0 ||
          (draft.tables ?? []).length > 0 ||
          draft.matching?.enabled
      );
    const hasBankPreview = editorTab === 'bank' && selectedBankItems.length > 0;
    if (!hasDraft && !hasBankPreview) return questions;

    const base: ExamQuestion[] = hasDraft
      ? [
          ...questions,
          {
            ...draft,
            id: '__draft_new__',
            images: draft.images ?? [],
            tables: draft.tables ?? [],
            matching: draft.matching,
          },
        ]
      : [...questions];

    if (hasBankPreview) {
      selectedBankItems.forEach((b) => {
        base.push({
          id: `__bank_preview__${b.id}`,
          prompt: b.prompt,
          codeBlock: b.codeBlock,
          optionStyle: b.optionStyle,
          optionLayout: b.optionLayout,
          options: [...b.options] as [string, string, string, string],
          score: b.score,
          blankLines: b.blankLines,
          images: b.images ?? [],
          imageLayout: b.imageLayout,
          afterImagesText: b.afterImagesText,
          afterImagesPosition: b.afterImagesPosition,
          tables: b.tables ?? [],
          matching: b.matching,
          answer: b.answer,
        });
      });
    }
    return base;
  }, [questions, editingId, draft, editorTab, selectedBankItems]);

  const displayedBankItems =
    bankAddedTab === 'unselected' ? unselectedBankItems : selectedInExamBankItems;

  const bankPg = usePagination(displayedBankItems, 50);

  const allVisibleSelected =
    bankPg.pageItems.length > 0 &&
    bankPg.pageItems.every((item) => selectedBankIds.has(item.id));

  const handleToggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedBankIds((prev) => {
        const next = new Set(prev);
        bankPg.pageItems.forEach((i) => next.delete(i.id));
        return next;
      });
    } else {
      setSelectedBankIds((prev) => {
        const next = new Set(prev);
        bankPg.pageItems.forEach((i) => next.add(i.id));
        return next;
      });
    }
  };

  const handleDeleteFromBank = async (rawId: string) => {
    await apiFetch(`/api/question-bank/${encodeURIComponent(rawId)}`, { method: 'DELETE' });
    bankItemsCacheRef.current.delete('__bank__');
    await fetchBankItems('', bankExamFilter, true);
    showToast('سوال از بانک شخصی حذف شد.');
  };

  const snapshotScrollPosition = () => {
    pendingScrollRestoreRef.current = {
      sidebarTop: sidebarScrollRef.current?.scrollTop ?? 0,
      windowX: window.scrollX,
      windowY: window.scrollY,
    };
  };

  const handleDeleteQuestion = (id: string) => {
    snapshotScrollPosition();
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
    }
    if (selectedQuestionId === id) {
      setSelectedQuestionId(null);
    }
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    snapshotScrollPosition();
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleReorderQuestion = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= questions.length ||
      toIndex >= questions.length
    ) {
      return;
    }
    snapshotScrollPosition();
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleDragStartQuestion = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    setDraggedIndex(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
    const qId = questions[idx]?.id;
    if (qId) {
      e.dataTransfer.setData('application/x-exam-question-id', qId);
    }
  };

  const handleDragOverQuestion = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndex === null || draggedIndex === idx) {
      if (dropTarget !== null) setDropTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const pos: 'before' | 'after' = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (!dropTarget || dropTarget.index !== idx || dropTarget.position !== pos) {
      setDropTarget({ index: idx, position: pos });
    }
  };

  const handleDropQuestion = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    e.preventDefault();
    const fromIdx =
      draggedIndex !== null ? draggedIndex : Number(e.dataTransfer.getData('text/plain'));
    if (!Number.isNaN(fromIdx)) {
      const rect = e.currentTarget.getBoundingClientRect();
      const pos: 'before' | 'after' = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      let targetIndex = pos === 'after' ? idx + 1 : idx;
      if (fromIdx < targetIndex) targetIndex -= 1;
      handleReorderQuestion(fromIdx, targetIndex);
    }
    setDraggedIndex(null);
    setDropTarget(null);
  };

  const handleDragEndQuestion = () => {
    setDraggedIndex(null);
    setDropTarget(null);
  };

  const handleApplyBulk = (mode: 'append' | 'replace') => {
    const parsed = parseBulkQuestions(bulkText);
    if (parsed.length === 0) return;
    if (mode === 'replace') {
      setQuestions(parsed);
      setSelectedQuestionId(parsed[0].id);
    } else {
      setQuestions((prev) => [...prev, ...parsed]);
      setSelectedQuestionId(parsed[0].id);
    }
    setBulkText('');
    setEditorTab('questions');
    showToast(`${toPersianDigits(parsed.length)} سوال وارد شد.`);
  };

  const handleDownloadDocx = async () => {
    setIsExportingDocx(true);
    setDbError(null);
    try {
      await downloadStandardExamDocx(header, questions, showInlineKey);
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'خطا در ساخت فایل Word. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleDownloadDoc = () => {
    downloadStandardExamDoc(header, questions, showInlineKey);
  };

  const handleDownloadHtml = () => {
    const html = generateStandaloneExamHtml(header, questions, showInlineKey);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = showInlineKey ? 'exam-paper-with-key.html' : 'exam-paper.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const updateDraftLive = (
    updater: (prev: Omit<ExamQuestion, 'id'>) => Omit<ExamQuestion, 'id'>
  ) => {
    setDraft((prev) => {
      const next = updater(prev);
      if (editingId) {
        setQuestions((qs) =>
          qs.map((q) =>
            q.id === editingId
              ? {
                  ...q,
                  prompt: next.prompt,
                  codeBlock: next.codeBlock,
                  optionStyle: next.optionStyle,
                  optionLayout: next.optionLayout,
                  options: [...next.options] as [string, string, string, string],
                  score: next.score,
                  rowLabel: next.rowLabel || '',
                  blankLines: next.blankLines,
                  images: (next.images ?? []).map((img) => ({ ...img })),
                  imageLayout: next.imageLayout,
                  afterImagesText: next.afterImagesText || '',
                  afterImagesPosition: next.afterImagesPosition || 'below',
                  tables: cloneTables(next.tables),
                  matching: cloneMatching(next.matching),
                  answer: cloneAnswer(next.answer),
                }
              : q
          )
        );
      }
      return next;
    });
  };

  const canUndoField = (field: UndoFieldKey) => historyMapRef.current[field].idx > 0;
  const canRedoField = (field: UndoFieldKey) => {
    const h = historyMapRef.current[field];
    return h.idx < h.stack.length - 1;
  };

  const stepFieldHistory = (field: UndoFieldKey, delta: -1 | 1) => {
    const h = historyMapRef.current[field];
    const nextIdx = h.idx + delta;
    if (nextIdx < 0 || nextIdx >= h.stack.length) return;
    h.idx = nextIdx;
    h.lastTypingTs = 0;
    const nextVal = h.stack[nextIdx];
    updateDraftLive((prev) => {
      if (field === 'answerText') {
        return {
          ...prev,
          answer: {
            ...(prev.answer ?? {}),
            kind: 'descriptive',
            answerText: nextVal,
          },
        };
      }
      return { ...prev, [field]: nextVal };
    });
    setHistoryTick((t) => t + 1);
    requestAnimationFrame(() => {
      if (field === 'prompt') promptTextareaRef.current?.focus();
      else if (field === 'afterImagesText') afterTextRef.current?.focus();
      else if (field === 'answerText') answerTextRef.current?.focus();
      else codeTextareaRef.current?.focus();
    });
  };

  const toggleWysiwygFormat = (
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'answerText',
    cmd: 'bold' | 'underline'
  ) => {
    const handle =
      field === 'prompt'
        ? promptTextareaRef.current
        : field === 'codeBlock'
          ? codeTextareaRef.current
          : field === 'afterImagesText'
            ? afterTextRef.current
            : answerTextRef.current;
    handle?.toggleFormat(cmd);
  };

  const insertSnippetAtField = (
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    snippet: string,
    optIdx?: number
  ) => {
    if (field === 'option' && typeof optIdx === 'number') {
      const el = optionInputRefs.current[optIdx];
      const current = draft.options[optIdx] || '';
      const start = el?.selectionStart ?? current.length;
      const end = el?.selectionEnd ?? current.length;
      const nextVal = current.slice(0, start) + snippet + current.slice(end);
      updateDraftLive((prev) => {
        const nextOpts = [...prev.options] as [string, string, string, string];
        nextOpts[optIdx] = nextVal;
        return { ...prev, options: nextOpts };
      });
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(start + snippet.length, start + snippet.length);
      });
      return;
    }
    if (field === 'option') return;

    const handle =
      field === 'prompt'
        ? promptTextareaRef.current
        : field === 'codeBlock'
          ? codeTextareaRef.current
          : field === 'afterImagesText'
            ? afterTextRef.current
            : answerTextRef.current;
    if (handle) {
      handle.insertText(snippet);
    } else if (field === 'answerText') {
      const nextVal = (draft.answer?.answerText || '') + snippet;
      recordFieldHistory('answerText', nextVal, false);
      updateDraftLive((prev) => ({
        ...prev,
        answer: { ...(prev.answer ?? {}), kind: 'descriptive', answerText: nextVal },
      }));
    } else {
      const nextVal =
        ((field === 'prompt'
          ? draft.prompt
          : field === 'codeBlock'
            ? draft.codeBlock
            : draft.afterImagesText) || '') + snippet;
      recordFieldHistory(field, nextVal, false);
      updateDraftLive((prev) => ({ ...prev, [field]: nextVal }));
    }
  };

  const handleInsertOrUpdateTableToken = (token: string, spec?: InlineTableSpec) => {
    if (!tableModalTarget) return;
    const { field, optIdx, questionId, tableId, editRange } = tableModalTarget;

    if (field === 'structuredTable' && tableId && spec) {
      updateDraftLive((prev) => ({
        ...prev,
        tables: (prev.tables ?? []).map((t) =>
          t.id === tableId
            ? {
                ...t,
                rows: spec.rows,
                cols: spec.cols,
                widthPercent: spec.widthPercent,
                align: spec.align,
                headerRow: spec.headerRow,
                direction: spec.direction || 'rtl',
                outerBorder: spec.outerBorder !== false,
                innerBorder: spec.innerBorder !== false,
                cells: spec.cells.map((row) => [...row]),
              }
            : t
        ),
      }));
      setTableModalTarget(null);
      showToast('سلول‌ها، فرمول‌ها و تصاویر جدول به‌روزرسانی شد.');
      return;
    }

    const applyToString = (current: string, cursorPos?: number) => {
      if (editRange) {
        return current.slice(0, editRange.start) + token + current.slice(editRange.end);
      }
      const pos = typeof cursorPos === 'number' ? cursorPos : current.length;
      const before = current.slice(0, pos);
      const after = current.slice(pos);
      const needsLead = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
      const needsTrail = after.length > 0 && !after.startsWith('\n') ? '\n' : '';
      return `${before}${needsLead}${token}${needsTrail}${after}`;
    };

    if (field === 'questionAnswer' && questionId) {
      const targetQ = questions.find((q) => q.id === questionId);
      const current = targetQ?.answer?.answerText || '';
      handleUpdateQuestionAnswerById(questionId, {
        kind: 'descriptive',
        answerText: applyToString(current),
      });
      setTableModalTarget(null);
      showToast('جدول بردردار در پاسخ تشریحی درج شد.');
      return;
    }

    // If table was clicked directly on a saved question in A4 preview (other than current draft)
    if (questionId && questionId !== '__draft_new__' && editingId !== questionId) {
      setQuestions((prev) =>
        prev.map((q) => {
          if (q.id !== questionId) return q;
          if (field === 'option' && typeof optIdx === 'number') {
            const nextOpts = [...q.options] as [string, string, string, string];
            nextOpts[optIdx] = applyToString(nextOpts[optIdx] || '');
            return { ...q, options: nextOpts };
          }
          if (field === 'answerText') {
            return {
              ...q,
              answer: {
                ...(q.answer ?? {}),
                kind: 'descriptive',
                answerText: applyToString(q.answer?.answerText || ''),
              },
            };
          }
          const curVal =
            field === 'prompt'
              ? q.prompt
              : field === 'codeBlock'
                ? q.codeBlock
                : q.afterImagesText || '';
          return { ...q, [field]: applyToString(curVal) };
        })
      );
      setTableModalTarget(null);
      showToast('تغییرات جدول بلافاصله روی برگه اعمال و ذخیره شد.');
      return;
    }

    if (field === 'answerText') {
      if (!editRange && answerTextRef.current) {
        answerTextRef.current.insertTokenBlock(token);
        setTableModalTarget(null);
        showToast('جدول بردردار در محل نشانگر پاسخ تشریحی درج شد.');
        return;
      }
      const current = draft.answer?.answerText || '';
      const nextVal = applyToString(current, current.length);
      recordFieldHistory('answerText', nextVal, false);
      updateDraftLive((prev) => ({
        ...prev,
        answer: {
          ...(prev.answer ?? {}),
          kind: 'descriptive',
          answerText: nextVal,
        },
      }));
      setTableModalTarget(null);
      showToast(editRange ? 'تغییرات جدول ذخیره شد.' : 'جدول بردردار در پاسخ تشریحی درج شد.');
      return;
    }

    if (field === 'option' && typeof optIdx === 'number') {
      const el = optionInputRefs.current[optIdx];
      const current = draft.options[optIdx] || '';
      const nextVal = editRange
        ? current.slice(0, editRange.start) + token + current.slice(editRange.end)
        : current.slice(0, el?.selectionStart ?? current.length) +
          token +
          current.slice(el?.selectionEnd ?? current.length);
      updateDraftLive((prev) => {
        const nextOpts = [...prev.options] as [string, string, string, string];
        nextOpts[optIdx] = nextVal;
        return { ...prev, options: nextOpts };
      });
      setTableModalTarget(null);
      showToast(editRange ? 'تغییرات جدول گزینه ذخیره شد.' : 'جدول بردردار در گزینه درج شد.');
      return;
    }

    // Insert NEW table right at the saved caret position inside the active WYSIWYG editor!
    if (!editRange) {
      const targetRef =
        field === 'prompt'
          ? promptTextareaRef.current
          : field === 'codeBlock'
            ? codeTextareaRef.current
            : afterTextRef.current;
      if (targetRef) {
        targetRef.insertTokenBlock(token);
        setTableModalTarget(null);
        showToast('جدول بردردار دقیقاً در محل نشانگر درج شد.');
        return;
      }
    }

    const current =
      field === 'prompt'
        ? draft.prompt
        : field === 'codeBlock'
          ? draft.codeBlock
          : draft.afterImagesText || '';
    const nextVal = applyToString(current, current.length);
    if (field === 'prompt' || field === 'codeBlock' || field === 'afterImagesText') {
      recordFieldHistory(field, nextVal, false);
    }
    updateDraftLive((prev) => ({ ...prev, [field]: nextVal }));
    setTableModalTarget(null);
    showToast(editRange ? 'تغییرات جدول بلافاصله اعمال شد.' : 'جدول بردردار با موفقیت درج شد.');
  };

  const handleOpenInlineTableFromSheet = (
    questionId: string,
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    tableIndex: number,
    spec: InlineTableSpec,
    optIdx?: number
  ) => {
    if (questionId.startsWith('__bank_preview__')) return;
    const isDraftTarget = questionId === '__draft_new__' || editingId === questionId;
    const sourceQ = isDraftTarget ? draft : questions.find((q) => q.id === questionId);
    if (!sourceQ) return;

    const fieldText =
      field === 'option' && typeof optIdx === 'number'
        ? sourceQ.options[optIdx] || ''
        : field === 'answerText'
          ? sourceQ.answer?.answerText || ''
          : field === 'prompt'
            ? sourceQ.prompt
            : field === 'codeBlock'
              ? sourceQ.codeBlock
              : sourceQ.afterImagesText || '';

    const found = findInlineTablesInText(fieldText);
    const matched = found[tableIndex];
    setSelectedQuestionId(questionId === '__draft_new__' ? null : questionId);
    setTableModalTarget({
      field,
      optIdx,
      questionId,
      editRange: matched ? { start: matched.startIndex, end: matched.endIndex } : undefined,
      initialSpec: matched?.spec ?? spec,
    });
  };

  const getDraftFieldText = (
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    optIdx?: number
  ): string => {
    if (field === 'option') {
      return typeof optIdx === 'number' ? draft.options[optIdx] || '' : '';
    }
    if (field === 'answerText') {
      return draft.answer?.answerText || '';
    }
    return draft[field] || '';
  };

  const expandFormulaAlignWrapper = (
    text: string,
    start: number,
    end: number
  ): { start: number; end: number; align: 'left' | 'center' | 'right' } => {
    const before = text.slice(0, start);
    const after = text.slice(end);
    const mOpen = before.match(/\[\[(CENTER|RIGHT|LEFT)\]\]\s*$/);
    if (mOpen) {
      const tag = mOpen[1];
      const mClose = after.match(new RegExp(`^\\s*\\[\\[\\/${tag}\\]\\]`));
      if (mClose) {
        return {
          start: start - mOpen[0].length,
          end: end + mClose[0].length,
          align: tag === 'CENTER' ? 'center' : tag === 'RIGHT' ? 'right' : 'left',
        };
      }
    }
    return { start, end, align: 'left' };
  };

  const handleOpenFormulaModal = (
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    optIdx?: number
  ) => {
    const raw = getDraftFieldText(field, optIdx);
    if (field === 'option' && typeof optIdx === 'number') {
      const el = optionInputRefs.current[optIdx];
      if (el && typeof el.selectionStart === 'number') {
        const span = findFormulaSpanAtOffset(raw, el.selectionStart);
        if (span) {
          const wr = expandFormulaAlignWrapper(raw, span.startIndex, span.endIndex);
          setFormulaModalTarget({
            field,
            optIdx,
            editRange: { start: wr.start, end: wr.end },
            initialLatex: span.latex,
            initialDisplayMode: span.display,
            initialAlign: wr.align,
          });
          return;
        }
      }
    } else {
      const selStr = typeof window !== 'undefined' ? (window.getSelection()?.toString() || '').trim() : '';
      if (selStr) {
        const cleanSel = selStr.replace(/^\$\$?|\$\$?$/g, '').trim();
        const spans = extractFormulasInText(raw);
        const matched = spans.find(
          (sp) => sp.raw.trim() === selStr || sp.latex === cleanSel
        );
        if (matched) {
          const wr = expandFormulaAlignWrapper(raw, matched.startIndex, matched.endIndex);
          setFormulaModalTarget({
            field,
            editRange: { start: wr.start, end: wr.end },
            initialLatex: matched.latex,
            initialDisplayMode: matched.display,
            initialAlign: wr.align,
          });
          return;
        }
      }
    }
    setFormulaModalTarget({ field, optIdx, initialAlign: 'left' });
  };

  const handleOpenFormulaFromSheet = (
    questionId: string,
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    formulaIndex: number,
    latex: string,
    display: boolean,
    optIdx?: number
  ) => {
    if (questionId.startsWith('__bank_preview__')) return;
    const isDraftTarget = questionId === '__draft_new__' || editingId === questionId;
    const foundQ = !isDraftTarget ? questions.find((q) => q.id === questionId) : undefined;
    const sourceQ = isDraftTarget ? draft : foundQ;
    if (!sourceQ) return;
    if (foundQ) {
      handleEditQuestion(foundQ);
    } else {
      setSelectedQuestionId(questionId === '__draft_new__' ? null : questionId);
    }

    const fieldText =
      field === 'option' && typeof optIdx === 'number'
        ? sourceQ.options[optIdx] || ''
        : field === 'answerText'
          ? sourceQ.answer?.answerText || ''
          : field === 'prompt'
            ? sourceQ.prompt
            : field === 'codeBlock'
              ? sourceQ.codeBlock
              : sourceQ.afterImagesText || '';

    const found = extractFormulasInText(fieldText);
    const byIdx = found[formulaIndex];
    const matched =
      byIdx && byIdx.latex === latex.trim()
        ? byIdx
        : found.find((f) => f.latex === latex.trim() && f.display === display) ||
          found.find((f) => f.latex === latex.trim()) ||
          byIdx;

    const wr = matched
      ? expandFormulaAlignWrapper(fieldText, matched.startIndex, matched.endIndex)
      : null;

    setFormulaModalTarget({
      field,
      optIdx,
      questionId,
      editRange: wr ? { start: wr.start, end: wr.end } : undefined,
      initialLatex: matched?.latex ?? latex,
      initialDisplayMode: matched?.display ?? display,
      initialAlign: wr?.align ?? 'left',
    });
  };

  const handleInsertOrUpdateFormula = (wrappedFormula: string) => {
    if (!formulaModalTarget) return;
    const { field, optIdx, editRange } = formulaModalTarget;
    if (!editRange) {
      insertSnippetAtField(field, wrappedFormula, optIdx);
      showToast('فرمول درج شد (در برگه و Word به‌صورت استاندارد نمایش داده می‌شود).');
      return;
    }

    const replacement = wrappedFormula.trim();
    const applyReplace = (raw: string) =>
      raw.slice(0, editRange.start) + replacement + raw.slice(editRange.end);

    if (field === 'option') {
      if (typeof optIdx === 'number') {
        updateDraftLive((prev) => {
          const nextOpts = [...prev.options] as [string, string, string, string];
          nextOpts[optIdx] = applyReplace(nextOpts[optIdx] || '');
          return { ...prev, options: nextOpts };
        });
      }
    } else if (field === 'answerText') {
      const nextVal = applyReplace(draft.answer?.answerText || '');
      recordFieldHistory('answerText', nextVal, false);
      updateDraftLive((prev) => ({
        ...prev,
        answer: { ...(prev.answer ?? {}), kind: 'descriptive', answerText: nextVal },
      }));
    } else {
      const nextVal = applyReplace(draft[field] || '');
      recordFieldHistory(field, nextVal, false);
      updateDraftLive((prev) => ({ ...prev, [field]: nextVal }));
    }
    showToast('فرمول با موفقیت ویرایش و به‌روزرسانی شد.');
  };

  const removeInlineFormulaToken = (
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    startIndex: number,
    endIndex: number,
    optIdx?: number
  ) => {
    const stripRange = (raw: string) =>
      (raw.slice(0, startIndex) + raw.slice(endIndex)).replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (field === 'answerText') {
      recordFieldHistory('answerText', stripRange(draft.answer?.answerText || ''), false);
    } else if (field !== 'option') {
      recordFieldHistory(field, stripRange(draft[field] || ''), false);
    }
    updateDraftLive((prev) => {
      if (field === 'option') {
        if (typeof optIdx !== 'number') return prev;
        const nextOpts = [...prev.options] as [string, string, string, string];
        nextOpts[optIdx] = stripRange(nextOpts[optIdx] || '');
        return { ...prev, options: nextOpts };
      }
      if (field === 'answerText') {
        return {
          ...prev,
          answer: {
            ...(prev.answer ?? {}),
            answerText: stripRange(prev.answer?.answerText || ''),
          },
        };
      }
      return {
        ...prev,
        [field]: stripRange(prev[field] || ''),
      };
    });
    showToast('فرمول از متن حذف شد.');
  };

  const handleOpenMatchingFromSheet = (questionId: string) => {
    if (questionId.startsWith('__bank_preview__')) return;
    const isDraftTarget = questionId === '__draft_new__' || editingId === questionId;
    if (!isDraftTarget) {
      const found = questions.find((q) => q.id === questionId);
      if (found) handleEditQuestion(found);
    }
    setMatchingModalOpen(true);
  };

  const renderQuickLineSpacingBar = (
    key: 'questionLineSpacing' | 'optionLineSpacing' | 'codeLineSpacing',
    label: string
  ) => {
    const val = clampSpacingOffset(header[key]);
    const step = (delta: number) =>
      setHeader((prev) => ({
        ...prev,
        [key]: clampSpacingOffset(clampSpacingOffset(prev[key]) + delta),
      }));
    return (
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[10.5px]">
        <span className="text-slate-500 font-semibold">فاصله عمودی {label}:</span>
        <div className="inline-flex items-center gap-1" dir="ltr">
          <button
            type="button"
            onClick={() => step(-0.5)}
            className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
          >
            -0.5
          </button>
          <button
            type="button"
            onClick={() => step(-0.1)}
            className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
          >
            -0.1
          </button>
          <span
            className={`min-w-[34px] text-center font-mono font-bold ${
              val > 0 ? 'text-emerald-700' : val < 0 ? 'text-amber-700' : 'text-slate-500'
            }`}
          >
            {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
          </span>
          <button
            type="button"
            onClick={() => step(0.1)}
            className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer"
          >
            +0.1
          </button>
          <button
            type="button"
            onClick={() => step(0.5)}
            className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer"
          >
            +0.5
          </button>
          {val !== 0 && (
            <button
              type="button"
              onClick={() => setHeader((prev) => ({ ...prev, [key]: 0 }))}
              className="px-1.5 py-0.5 rounded text-sky-700 hover:underline font-semibold cursor-pointer"
            >
              0
            </button>
          )}
        </div>
      </div>
    );
  };

  const removeInlineTableToken = (
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    startIndex: number,
    endIndex: number,
    optIdx?: number
  ) => {
    const stripRange = (raw: string) =>
      (raw.slice(0, startIndex) + raw.slice(endIndex)).replace(/\n{3,}/g, '\n\n').trim();
    if (field === 'answerText') {
      recordFieldHistory('answerText', stripRange(draft.answer?.answerText || ''), false);
    } else if (field !== 'option') {
      recordFieldHistory(field, stripRange(draft[field] || ''), false);
    }
    updateDraftLive((prev) => {
      if (field === 'option') {
        if (typeof optIdx !== 'number') return prev;
        const nextOpts = [...prev.options] as [string, string, string, string];
        nextOpts[optIdx] = stripRange(nextOpts[optIdx] || '');
        return { ...prev, options: nextOpts };
      }
      if (field === 'answerText') {
        return {
          ...prev,
          answer: {
            ...(prev.answer ?? {}),
            answerText: stripRange(prev.answer?.answerText || ''),
          },
        };
      }
      return {
        ...prev,
        [field]: stripRange(prev[field] || ''),
      };
    });
    showToast('جدول از متن حذف شد.');
  };

  const renderInlineTableChips = (
    text: string | undefined,
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    optIdx?: number
  ) => {
    const found = findInlineTablesInText(text || '');
    const foundFormulas = extractFormulasInText(text || '');
    const isTextareaField = field !== 'option';
    const supportsMatching =
      field === 'prompt' || field === 'codeBlock' || field === 'afterImagesText';
    const hasMatching = Boolean(draft.matching?.enabled);
    if (!isTextareaField && found.length === 0 && foundFormulas.length === 0) return null;

    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {isTextareaField && (
          <button
            type="button"
            onClick={() => setTableModalTarget({ field })}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10.5px] font-bold transition-colors cursor-pointer"
            title="ساخت و درج جدول بردردار زیر همین بخش"
          >
            <Table2 className="w-3 h-3" />
            <span>+ افزودن جدول</span>
          </button>
        )}

        {supportsMatching && !hasMatching && (
          <button
            type="button"
            onClick={() => {
              if (field === 'prompt' || field === 'codeBlock' || field === 'afterImagesText') {
                setMatchingInsertTarget(field);
              }
              setMatchingModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[10.5px] font-bold transition-colors cursor-pointer"
            title="ساخت جدول دو ستونی وصل‌کردنی با نقاط هم‌تراز ● در محل نشانگر"
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>+ جدول وصل‌کردنی</span>
          </button>
        )}

        {field === 'prompt' && (
          <button
            type="button"
            onClick={() =>
              updateDraftLive((prev) => ({
                ...prev,
                prompt: prev.prompt.trim()
                  ? `${prev.prompt.replace(/\s+$/, '')}\n[[TF]] متن عبارت...`
                  : '[[TF]] متن عبارت...',
              }))
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[10.5px] font-bold transition-colors cursor-pointer"
            title="درج عبارت صحیح/غلط خطی با کادر تیک در سمت چپ"
          >
            <span>+ صحیح/غلط خطی</span>
          </button>
        )}

        {supportsMatching &&
          hasMatching &&
          (field === 'prompt' || field === 'codeBlock') &&
          !(
            (draft.prompt || '').includes('[[MATCHING]]') ||
            (draft.codeBlock || '').includes('[[MATCHING]]') ||
            (draft.afterImagesText || '').includes('[[MATCHING]]')
          ) && (() => {
          const m = draft.matching!;
          const isLtr = m.direction === 'ltr';
          const rItems = m.rightItems || [];
          const lItems = m.leftItems || [];
          const maxRows = Math.max(rItems.length, lItems.length);
          return (
            <div
              onClick={() => setMatchingModalOpen(true)}
              title="برای ویرایش ویژوال جدول وصل‌کردنی کلیک کنید"
              className="w-full mt-1.5 rounded-xl border border-teal-300 bg-teal-50/70 overflow-hidden cursor-pointer hover:border-teal-500 transition-colors"
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 bg-teal-100/80 border-b border-teal-200 text-[11px] font-bold text-teal-900 flex-wrap gap-1">
                <span className="inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700" />
                  جدول وصل‌کردنی ({toPersianDigits(maxRows)} ردیف) — خارج از متن
                </span>
                <span className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const ref = field === 'codeBlock' ? codeTextareaRef.current : promptTextareaRef.current;
                      if (ref) ref.insertTokenBlock('[[MATCHING]]');
                      showToast('جدول وصل‌کردنی به داخل ویرایشگر منتقل شد.');
                    }}
                    className="px-2 py-0.5 rounded-md border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer"
                  >
                    انتقال به داخل متن
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMatchingModalOpen(true);
                    }}
                    className="px-2 py-0.5 rounded-md border border-teal-400 bg-white hover:bg-teal-50 text-teal-800 text-[10px] font-bold cursor-pointer"
                  >
                    ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateDraftLive((prev) => ({ ...prev, matching: undefined }));
                      showToast('جدول وصل‌کردنی حذف شد.');
                    }}
                    className="px-2 py-0.5 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer"
                  >
                    حذف
                  </button>
                </span>
              </div>
              <div className="p-2 bg-white">
                <table
                  dir={isLtr ? 'ltr' : 'rtl'}
                  className="w-full border-collapse text-[11.5px] text-slate-900"
                >
                  <tbody>
                    {m.showTitles !== false && m.showHeaders !== false && (
                      <tr>
                        <th
                          colSpan={2}
                          className="border border-slate-300 bg-slate-50 px-2 py-1 text-center font-bold"
                        >
                          {m.rightTitle || (isLtr ? 'A' : 'ستون اول')}
                        </th>
                        <th className="w-[14%] border-0" />
                        <th
                          colSpan={2}
                          className="border border-slate-300 bg-slate-50 px-2 py-1 text-center font-bold"
                        >
                          {m.leftTitle || (isLtr ? 'B' : 'ستون دوم')}
                        </th>
                      </tr>
                    )}
                    {Array.from({ length: maxRows }).map((_, rIdx) => (
                      <tr key={`mp-${rIdx}`}>
                        <td
                          className={`border border-slate-300 px-2 py-1 ${isLtr ? 'text-left' : 'text-right'}`}
                        >
                          {rItems[rIdx] || ''}
                        </td>
                        <td className="w-5 border border-slate-300 text-center text-teal-700">
                          {rIdx < rItems.length ? '●' : ''}
                        </td>
                        <td className="w-[14%] border-0" />
                        <td className="w-5 border border-slate-300 text-center text-teal-700">
                          {rIdx < lItems.length ? '●' : ''}
                        </td>
                        <td
                          className={`border border-slate-300 px-2 py-1 ${isLtr ? 'text-left' : 'text-right'}`}
                        >
                          {lItems[rIdx] || ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {found.map((tbl, idx) => (
          <span
            key={`${tbl.startIndex}-${tbl.endIndex}`}
            className="inline-flex items-center rounded-md border border-emerald-300 bg-emerald-50 text-emerald-900 overflow-hidden"
          >
            <button
              type="button"
              onClick={() =>
                setTableModalTarget({
                  field,
                  optIdx,
                  editRange: { start: tbl.startIndex, end: tbl.endIndex },
                  initialSpec: tbl.spec,
                })
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 hover:bg-emerald-100 text-[10.5px] font-bold transition-colors cursor-pointer"
              title="ویرایش سلول‌ها و ابعاد این جدول"
            >
              <Table2 className="w-3 h-3" />
              <span>
                ویرایش جدول {toPersianDigits(idx + 1)} ({toPersianDigits(tbl.spec.rows)}×
                {toPersianDigits(tbl.spec.cols)})
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                removeInlineTableToken(field, tbl.startIndex, tbl.endIndex, optIdx)
              }
              className="px-1.5 py-0.5 border-r border-emerald-200 text-rose-700 hover:bg-rose-100 text-[11px] font-bold cursor-pointer"
              title="حذف این جدول"
            >
              ×
            </button>
          </span>
        ))}

        {foundFormulas.map((fm, fIdx) => (
          <span
            key={`fm-${fm.startIndex}-${fm.endIndex}-${fIdx}`}
            className="inline-flex items-center rounded-md border border-sky-300 bg-sky-50 text-sky-900 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => {
                const rawFieldTxt = getDraftFieldText(field, optIdx);
                const wr = expandFormulaAlignWrapper(rawFieldTxt, fm.startIndex, fm.endIndex);
                setFormulaModalTarget({
                  field,
                  optIdx,
                  editRange: { start: wr.start, end: wr.end },
                  initialLatex: fm.latex,
                  initialDisplayMode: fm.display,
                  initialAlign: wr.align,
                });
              }}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 hover:bg-sky-100 text-[10.5px] font-bold transition-colors cursor-pointer max-w-[230px]"
              title="کلیک برای ویرایش این فرمول در استودیو فرمول"
            >
              <Sigma className="w-3 h-3 shrink-0 text-sky-700" />
              <span
                dir="ltr"
                className="truncate inline-flex items-center text-[11px] font-normal text-slate-900"
                dangerouslySetInnerHTML={{ __html: renderKaTeXHtml(fm.latex, false) }}
              />
            </button>
            <button
              type="button"
              onClick={() =>
                removeInlineFormulaToken(field, fm.startIndex, fm.endIndex, optIdx)
              }
              className="px-1.5 py-0.5 border-r border-sky-200 text-rose-700 hover:bg-rose-100 text-[11px] font-bold cursor-pointer"
              title="حذف این فرمول"
            >
              ×
            </button>
          </span>
        ))}
      </div>
    );
  };

  const handleUnifyDraftImageWidths = (targetWidth: number) => {
    const clamped = Math.min(540, Math.max(40, Math.round(targetWidth) || 140));
    setUniformWidthValue(clamped);
    updateDraftLive((prev) => ({
      ...prev,
      images: (prev.images ?? []).map((img) =>
        !img.slot || img.slot === 'question' ? { ...img, width: clamped } : img
      ),
    }));
    showToast(`عرض همه تصاویر این سوال به ${toPersianDigits(clamped)} پیکسل یکسان شد.`);
  };

  const handleUpdateDraftTableMeta = (
    tableId: string,
    patch: Partial<
      Pick<QuestionTable, 'widthPercent' | 'align' | 'headerRow' | 'direction' | 'outerBorder' | 'innerBorder'>
    >
  ) => {
    updateDraftLive((prev) => ({
      ...prev,
      tables: (prev.tables ?? []).map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
    }));
  };

  const handleResizeDraftTable = (
    tableId: string,
    deltaRows: number,
    deltaCols: number
  ) => {
    updateDraftLive((prev) => ({
      ...prev,
      tables: (prev.tables ?? []).map((t) => {
        if (t.id !== tableId) return t;
        const nextRows = Math.min(20, Math.max(1, t.cells.length + deltaRows));
        const currCols = t.cells[0]?.length || t.cols || 2;
        const nextCols = Math.min(12, Math.max(1, currCols + deltaCols));
        const nextCells = Array.from({ length: nextRows }, (_, r) =>
          Array.from({ length: nextCols }, (_, c) => t.cells[r]?.[c] ?? '')
        );
        return { ...t, rows: nextRows, cols: nextCols, cells: nextCells };
      }),
    }));
  };

  const handleRemoveDraftTable = (tableId: string) => {
    updateDraftLive((prev) => ({
      ...prev,
      tables: (prev.tables ?? []).filter((t) => t.id !== tableId),
    }));
    showToast('جدول از سوال حذف شد.');
  };

  const handleUpdateQuestionTableCell = (
    questionId: string,
    tableId: string,
    rowIdx: number,
    colIdx: number,
    value: string
  ) => {
    const patchTables = (tables?: QuestionTable[]) =>
      (tables ?? []).map((t) => {
        if (t.id !== tableId) return t;
        const nextCells = t.cells.map((row, r) =>
          r === rowIdx ? row.map((cell, c) => (c === colIdx ? value : cell)) : row
        );
        return { ...t, cells: nextCells };
      });

    if (questionId === '__draft_new__') {
      setDraft((prev) => ({ ...prev, tables: patchTables(prev.tables) }));
      return;
    }

    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, tables: patchTables(q.tables) } : q))
    );
    if (editingId === questionId) {
      setDraft((prev) => ({ ...prev, tables: patchTables(prev.tables) }));
    }
  };

  const handleInsertDiagramImage = (img: QuestionImage) => {
    const target = visualTargetSlot;
    const stamped: QuestionImage = {
      ...img,
      slot: target,
      width: target === 'question' ? img.width : Math.min(200, Math.max(80, img.width || 160)),
    };
    updateDraftLive((prev) => {
      const existing = prev.images ?? [];
      if (target !== 'question') {
        const filtered = existing.filter((it) => it.slot !== target);
        return { ...prev, images: [...filtered, stamped] };
      }
      const nextImgs = [...existing, stamped];
      const mainCount = nextImgs.filter((im) => !im.slot || im.slot === 'question').length;
      const nextLayout: QuestionImageLayout =
        prev.imageLayout === 'free'
          ? 'free'
          : mainCount >= 2
            ? 'row'
            : prev.imageLayout || 'stack';
      return { ...prev, images: nextImgs, imageLayout: nextLayout };
    });
    if (target === 'question') {
      showToast('شکل / نمودار علمی با موفقیت به سوال اضافه شد.');
    } else {
      const optIdx = Number(target.replace('opt', '')) || 0;
      const lbls = draft.optionStyle === 'abcd_en' ? ['a', 'b', 'c', 'd'] : ['الف', 'ب', 'ج', 'د'];
      showToast(`شکل / نمودار به گزینه ${lbls[optIdx]} اضافه شد.`);
    }
  };

  const insertOrReplaceQuestionImages = (
    targetQuestionId: string,
    incomingImages: QuestionImage[],
    mode: 'append' | 'replace',
    replaceImageId?: string,
    slot: 'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3' = 'question'
  ) => {
    if (incomingImages.length === 0) return;

    const applyImagesPatch = (
      existing: QuestionImage[],
      currentLayout?: QuestionImageLayout
    ): { images: QuestionImage[]; imageLayout: QuestionImageLayout } => {
      if (mode === 'replace' && replaceImageId) {
        const rep = incomingImages[0];
        let matched = false;
        const nextImgs = existing.map((im) => {
          if (im.id !== replaceImageId) return im;
          matched = true;
          return {
            ...im,
            name: rep.name,
            dataUrl: rep.dataUrl,
            sizeBytes: rep.sizeBytes,
          };
        });
        const finalImgs = matched ? nextImgs : [...existing, { ...rep, slot }];
        return {
          images: finalImgs,
          imageLayout: currentLayout || (finalImgs.length >= 2 ? 'row' : 'stack'),
        };
      }

      if (slot !== 'question') {
        const rep = { ...incomingImages[0], slot, width: Math.min(200, Math.max(80, incomingImages[0].width || 160)) };
        const filtered = existing.filter((it) => it.slot !== slot);
        return {
          images: [...filtered, rep],
          imageLayout: currentLayout || 'row',
        };
      }

      const willBeMulti = existing.length + incomingImages.length >= 2;
      const normalized = incomingImages.map((img) => ({
        ...img,
        slot: 'question' as const,
        width: willBeMulti ? Math.min(img.width, 160) : img.width,
      }));
      const nextImgs = [...existing, ...normalized];
      const nextLayout: QuestionImageLayout =
        currentLayout === 'free'
          ? 'free'
          : nextImgs.length >= 2
            ? 'row'
            : currentLayout || 'stack';
      return { images: nextImgs, imageLayout: nextLayout };
    };

    if (targetQuestionId === '__draft_new__' || targetQuestionId === editingId) {
      updateDraftLive((prev) => {
        const res = applyImagesPatch(prev.images ?? [], prev.imageLayout);
        return { ...prev, images: res.images, imageLayout: res.imageLayout };
      });
    } else {
      setQuestions((prev) =>
        prev.map((q) => {
          if (q.id !== targetQuestionId) return q;
          const res = applyImagesPatch(q.images ?? [], q.imageLayout);
          return { ...q, images: res.images, imageLayout: res.imageLayout };
        })
      );
    }

    showToast(
      mode === 'replace'
        ? 'تصویر سوال با تصویر جدید جایگزین شد.'
        : incomingImages.length === 1
          ? 'تصویر با موفقیت به سوال اضافه شد.'
          : `${toPersianDigits(incomingImages.length)} تصویر با موفقیت به سوال اضافه شد.`
    );
  };

  const enqueueFilesForCrop = (
    files: FileList | File[],
    targetQuestionId: string,
    mode: 'append' | 'replace' = 'append',
    replaceImageId?: string,
    slot: 'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3' = 'question'
  ) => {
    setImageError(null);
    const list = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name));
    if (list.length === 0) {
      setImageError('لطفاً فقط فایل تصویری (PNG, JPG, WebP, GIF) انتخاب کنید.');
      return;
    }
    setCropQueue((prev) => [
      ...prev,
      ...list.map((file) => ({
        source: file,
        sourceName: file.name,
        mode,
        targetQuestionId,
        replaceImageId,
        slot,
      })),
    ]);
  };

  const handleCropConfirm = async (result: ImageCropperResult) => {
    const task = cropQueue[0];
    if (!task) return;
    void persistImageToUserLibrary(result.dataUrl, result.file.name);
    if (task.slot === 'headerLogo') {
      handleUpdateHeaderLogo(result.dataUrl);
      setCropQueue((prev) => prev.slice(1));
      return;
    }
    const img = await dataUrlToQuestionImage(result.dataUrl, result.file.name, {
      align: 'center',
      width: task.slot && task.slot !== 'question' ? 140 : 220,
      slot: task.slot || 'question',
    });
    insertOrReplaceQuestionImages(
      task.targetQuestionId,
      [img],
      task.mode,
      task.replaceImageId,
      task.slot || 'question'
    );
    setCropQueue((prev) => prev.slice(1));
  };

  const handleCropSkipOriginal = async (file: File) => {
    const task = cropQueue[0];
    if (!task) return;
    try {
      const processed = await processUploadedQuestionImage(file);
      void persistImageToUserLibrary(processed.dataUrl, processed.name);
      if (task.slot === 'headerLogo') {
        handleUpdateHeaderLogo(processed.dataUrl);
        setCropQueue((prev) => prev.slice(1));
        return;
      }
      insertOrReplaceQuestionImages(
        task.targetQuestionId,
        [processed],
        task.mode,
        task.replaceImageId,
        task.slot || 'question'
      );
      setCropQueue((prev) => prev.slice(1));
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : 'خطا در آپلود تصویر. حداکثر حجم مجاز ۲۰۰ کیلوبایت است.'
      );
    }
  };

  const handleRequestReplaceImage = (questionId: string, imageId: string) => {
    const isDraftTarget = questionId === '__draft_new__' || questionId === editingId;
    const pool = isDraftTarget
      ? draft.images ?? []
      : questions.find((q) => q.id === questionId)?.images ?? [];
    const targetImg = pool.find((im) => im.id === imageId);
    setLibraryTarget({
      mode: 'replace',
      targetQuestionId: questionId,
      replaceImageId: imageId,
      slot: targetImg?.slot || 'question',
    });
  };

  const handleAddDraftImages = async (files: FileList | File[]) => {
    enqueueFilesForCrop(files, editingId || '__draft_new__', 'append', undefined, 'question');
  };

  const handleUpdateDraftImage = (imgId: string, patch: Partial<QuestionImage>) => {
    updateDraftLive((prev) => ({
      ...prev,
      images: (prev.images ?? []).map((img) =>
        img.id === imgId ? { ...img, ...patch } : img
      ),
    }));
  };

  const handleMoveDraftImage = (mainIndex: number, direction: -1 | 1) => {
    updateDraftLive((prev) => {
      const all = prev.images ?? [];
      const mainImgs = all.filter((im) => !im.slot || im.slot === 'question');
      const optImgs = all.filter((im) => im.slot && im.slot !== 'question');
      const target = mainIndex + direction;
      if (target < 0 || target >= mainImgs.length) return prev;
      const [moved] = mainImgs.splice(mainIndex, 1);
      mainImgs.splice(target, 0, moved);
      return { ...prev, images: [...mainImgs, ...optImgs] };
    });
  };

  const handleApplyDraftCaptions = (mode: 'blank' | 'numbered') => {
    updateDraftLive((prev) => {
      let mainIdx = 0;
      return {
        ...prev,
        images: (prev.images ?? []).map((img) => {
          if (img.slot && img.slot !== 'question') return img;
          const idx = mainIdx++;
          return {
            ...img,
            caption: mode === 'numbered' ? `${idx + 1}. ..........` : '..........',
          };
        }),
      };
    });
  };

  const handleRemoveDraftImage = (imgId: string) => {
    updateDraftLive((prev) => ({
      ...prev,
      images: (prev.images ?? []).filter((img) => img.id !== imgId),
    }));
  };

  const handleAddFilesToQuestionRow = async (questionId: string, files: FileList | File[]) => {
    enqueueFilesForCrop(files, questionId, 'append', undefined, 'question');
  };

  const handleDropImageOnQuestionRow = async (questionId: string, file: File) => {
    enqueueFilesForCrop([file], questionId, 'append', undefined, 'question');
  };

  const handleUpdateQuestionImage = (
    questionId: string,
    imageId: string,
    patch: Partial<QuestionImage>
  ) => {
    if (questionId === '__draft_new__') {
      handleUpdateDraftImage(imageId, patch);
      return;
    }
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? {
              ...q,
              images: (q.images ?? []).map((img) =>
                img.id === imageId ? { ...img, ...patch } : img
              ),
            }
          : q
      )
    );
    if (editingId === questionId) {
      setDraft((prev) => ({
        ...prev,
        images: (prev.images ?? []).map((img) =>
          img.id === imageId ? { ...img, ...patch } : img
        ),
      }));
    }
  };

  const handleReorderQuestionImages = (questionId: string, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    const reorderArr = (arr: QuestionImage[]) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length) {
        return arr;
      }
      const next = [...arr];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    };

    if (questionId === '__draft_new__') {
      setDraft((prev) => ({ ...prev, images: reorderArr(prev.images ?? []) }));
      return;
    }
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, images: reorderArr(q.images ?? []) } : q))
    );
    if (editingId === questionId) {
      setDraft((prev) => ({ ...prev, images: reorderArr(prev.images ?? []) }));
    }
  };

  const handleUpdateQuestionMeta = (
    questionId: string,
    patch: Partial<
      Pick<ExamQuestion, 'imageLayout' | 'images' | 'afterImagesText' | 'afterImagesPosition' | 'tables'>
    >
  ) => {
    if (questionId === '__draft_new__') {
      setDraft((prev) => ({ ...prev, ...patch }));
      return;
    }
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, ...patch } : q))
    );
    if (editingId === questionId) {
      setDraft((prev) => ({ ...prev, ...patch }));
    }
  };

  const handleDeleteQuestionImage = (questionId: string, imageId: string) => {
    if (questionId === '__draft_new__') {
      handleRemoveDraftImage(imageId);
      return;
    }
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? { ...q, images: (q.images ?? []).filter((img) => img.id !== imageId) }
          : q
      )
    );
    if (editingId === questionId) {
      setDraft((prev) => ({
        ...prev,
        images: (prev.images ?? []).filter((img) => img.id !== imageId),
      }));
    }
    showToast('تصویر از سوال حذف شد.');
  };

  const handleDeleteLegacyPageImage = (id: string) => {
    setHeader((prev) => ({
      ...prev,
      pageImages: (prev.pageImages ?? []).filter((img) => img.id !== id),
    }));
    showToast('تصویر قدیمی صفحه حذف شد.');
  };

  const answerKeyConfig: AnswerKeyConfig = resolveAnswerKeyConfig(header);
  const studentAnswerSheetConfig: StudentAnswerSheetConfig =
    resolveStudentAnswerSheetConfig(header);

  const handleChangeAnswerKeyConfig = (nextCfg: AnswerKeyConfig) => {
    setHeader((prev) => ({ ...prev, answerKeyConfig: nextCfg }));
  };

  const handleChangeStudentAnswerSheetConfig = (nextCfg: StudentAnswerSheetConfig) => {
    setHeader((prev) => ({ ...prev, studentAnswerSheetConfig: nextCfg }));
  };

  const handleUpdateHeaderLogo = (logoDataUrl: string | undefined) => {
    setHeader((prev) => ({ ...prev, logoDataUrl }));
    showToast(logoDataUrl ? 'لوگو با موفقیت روی سربرگ قرار گرفت.' : 'لوگو از سربرگ حذف شد.');
  };

  const handleUpdateHeaderMeta = (patch: Partial<ExamHeaderConfig>) => {
    setHeader((prev) => ({ ...prev, ...patch }));
  };

  const handleHeaderLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setDbError('حجم فایل لوگو نباید بیشتر از ۵۱۲ کیلوبایت باشد.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDbError(null);
        void persistImageToUserLibrary(reader.result, file.name);
        handleUpdateHeaderLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const localLibraryImages = React.useMemo<LocalLibraryImageInput[]>(() => {
    const out: LocalLibraryImageInput[] = [];
    const seen = new Set<string>();
    const examLabel = examTitle || 'آزمون فعلی';
    const pushItem = (key: string, name: string, subtitle: string, dataUrl?: string, sizeBytes?: number) => {
      if (!dataUrl || !dataUrl.startsWith('data:image/') || isPlaceholderImageDataUrl(dataUrl)) return;
      if (seen.has(dataUrl)) return;
      seen.add(dataUrl);
      out.push({ key, name, subtitle, dataUrl, sizeBytes });
    };
    if (header.logoDataUrl) {
      pushItem('local:logo', 'لوگوی سربرگ آزمون', examLabel, header.logoDataUrl);
    }
    questions.forEach((q, qIdx) => {
      const sub = `${examLabel} · سوال ${toPersianDigits(qIdx + 1)}`;
      (q.images ?? []).forEach((im, idx) => {
        pushItem(`local:q:${q.id}:${im.id || idx}`, im.name || `تصویر سوال ${toPersianDigits(idx + 1)}`, sub, im.dataUrl, im.sizeBytes);
      });
    });
    (draft.images ?? []).forEach((im, idx) => {
      pushItem(`local:draft:${im.id || idx}`, im.name || `تصویر پیش‌نویس ${toPersianDigits(idx + 1)}`, `${examLabel} · ویرایش فعلی`, im.dataUrl, im.sizeBytes);
    });
    return out;
  }, [header.logoDataUrl, questions, draft.images, examTitle]);

  const handleUpdateQuestionAnswerById = (questionId: string, patch: Partial<QuestionAnswer>) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? updateQuestionAnswer(q, patch) : q))
    );
    if (editingId === questionId) {
      setDraft((prev) => ({
        ...prev,
        answer: {
          ...(prev.answer ?? {}),
          ...patch,
        },
      }));
    }
  };

  const handleDownloadAnswerKeyDocx = async () => {
    setIsExportingAnswerDocx(true);
    setDbError(null);
    try {
      await downloadAnswerKeyDocx(
        header,
        questions,
        answerKeyConfig,
        examTitle || header.courseName || 'exam'
      );
      showToast('فایل Word کلید سوالات دانلود شد.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در ساخت فایل Word کلید سوالات');
    } finally {
      setIsExportingAnswerDocx(false);
    }
  };

  const handleDownloadAnswerKeyHtml = () => {
    const html = generateStandaloneAnswerKeyHtml(header, questions, answerKeyConfig);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = (examTitle || header.courseName || 'exam')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .trim()
      .slice(0, 60);
    a.href = url;
    a.download = `${safeTitle || 'exam'}-کلید-سوالات.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('فایل HTML کلید سوالات دانلود شد.');
  };

  const handleDownloadPdf = async (
    targetView?: 'paper' | 'answer-print' | 'student-sheet'
  ) => {
    if (isExportingPdf) return;
    const effectiveView = targetView ?? (previewView === 'answer-mobile' ? 'answer-print' : previewView);
    if (previewView !== effectiveView) {
      setPreviewView(effectiveView);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    setIsExportingPdf(true);
    setDbError(null);
    try {
      const baseTitle = (examTitle || header.courseName || 'exam')
        .replace(/[\\/:*?"<>|]+/g, '_')
        .trim()
        .slice(0, 65) || 'exam';
      const suffix =
        effectiveView === 'answer-print'
          ? '-کلید-سوالات'
          : effectiveView === 'student-sheet'
            ? '-پاسخنامه'
            : showInlineKey
              ? '-با-کلید'
              : '';
      await exportStandardSheetsToPdf({
        container: previewContainerRef.current,
        fileName: `${baseTitle}${suffix}.pdf`,
      });
      showToast('فایل PDF استاندارد A4 با موفقیت دانلود شد.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در ساخت فایل PDF');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintAnswerKey = () => {
    void handleDownloadPdf('answer-print');
  };

  const handleCopyAnswerKeyPlainText = () => {
    const text = buildAnswerKeyPlainText(header, questions, answerKeyConfig);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast('متن کلید سوالات (مناسب موبایل و پیام‌رسان) کپی شد.');
  };

  const handleDownloadStudentSheetDocx = async () => {
    setIsExportingStudentSheetDocx(true);
    setDbError(null);
    try {
      await downloadStudentAnswerSheetDocx(
        header,
        questions,
        studentAnswerSheetConfig,
        examTitle || header.courseName || 'exam'
      );
      showToast('فایل Word پاسخ‌نامه دانلود شد.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در ساخت فایل Word پاسخ‌نامه');
    } finally {
      setIsExportingStudentSheetDocx(false);
    }
  };

  const handleDownloadStudentSheetHtml = () => {
    const html = generateStandaloneStudentAnswerSheetHtml(
      header,
      questions,
      studentAnswerSheetConfig
    );
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = (examTitle || header.courseName || 'exam')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .trim()
      .slice(0, 60);
    a.href = url;
    a.download = `${safeTitle || 'exam'}-پاسخنامه.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('فایل HTML پاسخ‌نامه دانلود شد.');
  };

  const handlePrintStudentSheet = () => {
    void handleDownloadPdf('student-sheet');
  };

  const handleExportExamJson = () => {
    const payload = {
      format: 'school-exam-v1',
      editor: 'tarrah-soal-0.79.0',
      exportedAt: new Date().toISOString(),
      title: examTitle || header.courseName || 'آزمون',
      examGrade: header.examGrade || '',
      examTerm: header.examTerm || '',
      examTrack: header.examTrack || '',
      header,
      questions,
    };
    const jsonText = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = (examTitle || header.courseName || 'exam')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .trim()
      .slice(0, 60);
    a.href = url;
    a.download = `${safeTitle || 'exam'}.exam.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`فایل اشتراک‌گذاری آزمون «${examTitle || 'آزمون'}» دانلود شد.`);
  };

  const handleConfirmJsonImport = async ({
    parsed,
    targetMode,
    targetExamId,
    newExamTitle,
  }: {
    parsed: ParsedJsonImportResult;
    targetMode: JsonImportTargetMode;
    targetExamId: string | null;
    newExamTitle?: string;
  }) => {
    setIsImportingExamJson(true);
    setDbError(null);
    try {
      if (parsed.mode === 'multi_exam' && parsed.exams && parsed.exams.length > 0) {
        const total = parsed.exams.length;
        cancelJsonImportRef.current = false;
        let doneExams = 0;
        let doneQuestions = 0;
        let errors = 0;
        let firstCreatedId: string | null = null;
        setJsonImportProgress({
          current: 0,
          total,
          label: `شروع ساخت ${toPersianDigits(total)} آزمون...`,
          doneExams: 0,
          doneQuestions: 0,
          errors: 0,
        });

        for (let i = 0; i < total; i++) {
          if (cancelJsonImportRef.current) break;
          const entry = parsed.exams[i];
          setJsonImportProgress({
            current: i,
            total,
            label: `آزمون ${toPersianDigits(i + 1)} از ${toPersianDigits(total)}: ${entry.title}`,
            doneExams,
            doneQuestions,
            errors,
          });
          try {
            const hasRemoteUrls = entry.questions.some((q) =>
              q.images?.some((im) => Boolean(im.pendingRemoteUrl))
            );
            const resolvedQuestions = hasRemoteUrls
              ? await resolveImportedQuestionImages(entry.questions, apiFetch)
              : entry.questions.map((q) => ({
                  ...q,
                  images: q.images?.map(({ pendingRemoteUrl: _discard, ...cleanImg }) => cleanImg),
                }));
            const rawHeader = entry.header ?? {};
            const mergedHeader: ExamHeaderConfig = {
              ...PRESET_SARBARG.header,
              examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${getCurrentAcademicYear()}`,
              examDate: getCurrentPersianDateString(),
              persianFont: DEFAULT_PERSIAN_FONT,
              englishFont: DEFAULT_ENGLISH_FONT,
              ...rawHeader,
            };
            const batchRes = await apiFetch('/api/exams/import-batch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                exams: [
                  {
                    title: entry.title,
                    header: mergedHeader,
                    questions: resolvedQuestions,
                  },
                ],
              }),
            });
            const batchData = (await batchRes.json().catch(() => ({}))) as {
              ok?: boolean;
              count?: number;
              firstExamId?: string | null;
            };
            if (batchRes.ok && batchData.firstExamId) {
              if (!firstCreatedId) firstCreatedId = batchData.firstExamId;
              doneExams += batchData.count ?? 1;
              doneQuestions += resolvedQuestions.length;
            } else {
              errors += 1;
            }
          } catch {
            errors += 1;
          }
          setJsonImportProgress({
            current: i + 1,
            total,
            label: `آزمون ${toPersianDigits(i + 1)} از ${toPersianDigits(total)} پردازش شد`,
            doneExams,
            doneQuestions,
            errors,
          });
          if (i < total - 1) {
            await new Promise((r) => window.setTimeout(r, 15));
          }
        }

        if (!firstCreatedId) {
          throw new Error('هیچ آزمونی در دیتابیس ثبت نشد. لطفاً ساختار JSON را بررسی کنید.');
        }
        await fetchExamsList();
        await loadExamById(firstCreatedId);
        setEditorTab('questions');
        setJsonImportModalOpen(false);
        showToast(
          `${toPersianDigits(doneExams)} آزمون مجزا با مجموع ${toPersianDigits(doneQuestions)} سؤال ساخته شد${errors > 0 ? ` (${toPersianDigits(errors)} خطا)` : ''}.`
        );
        return;
      }

      setJsonImportProgress({
        current: 1,
        total: 3,
        label: 'در حال آماده‌سازی و دریافت تصاویر...',
        doneExams: 0,
        doneQuestions: 0,
        errors: 0,
      });
      const normalizedQuestions = await resolveImportedQuestionImages(parsed.questions, apiFetch);

      setJsonImportProgress({
        current: 2,
        total: 3,
        label: 'در حال ذخیره سؤالات در دیتابیس...',
        doneExams: 0,
        doneQuestions: normalizedQuestions.length,
        errors: 0,
      });

      if (targetMode === 'new_exam' || !targetExamId) {
        const rawHeader = parsed.header ?? {};
        const mergedHeader: ExamHeaderConfig = {
          ...PRESET_SARBARG.header,
          examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${getCurrentAcademicYear()}`,
          examDate: getCurrentPersianDateString(),
          persianFont: DEFAULT_PERSIAN_FONT,
          englishFont: DEFAULT_ENGLISH_FONT,
          ...rawHeader,
        };
        const importedTitle =
          (newExamTitle || parsed.title || mergedHeader.courseName || 'آزمون ایمپورت‌شده').trim() ||
          'آزمون ایمپورت‌شده';

        const res = await apiFetch('/api/exams', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: importedTitle,
            header: mergedHeader,
            questions: normalizedQuestions,
          }),
        });
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'خطا در ثبت آزمون ایمپورت‌شده در دیتابیس');
        }
        const created = (await res.json()) as { id: string };
        setJsonImportProgress({
          current: 3,
          total: 3,
          label: 'تکمیل شد! در حال باز کردن آزمون...',
          doneExams: 1,
          doneQuestions: normalizedQuestions.length,
          errors: 0,
        });
        await fetchExamsList();
        await loadExamById(created.id);
        setEditorTab('questions');
        setJsonImportModalOpen(false);
        showToast(
          `آزمون «${importedTitle}» با ${toPersianDigits(normalizedQuestions.length)} سؤال ایجاد شد.`
        );
        return;
      }

      if (targetExamId === activeExamId && activeExamCanEdit) {
        const nextQuestions =
          targetMode === 'replace' ? normalizedQuestions : [...questions, ...normalizedQuestions];
        const parsedHdr = parsed.header ?? {};
        const nextHeader: ExamHeaderConfig = {
          ...header,
          examGrade: header.examGrade || parsedHdr.examGrade || '',
          examTerm: header.examTerm || parsedHdr.examTerm || '',
          examTrack: header.examTrack || parsedHdr.examTrack || '',
        };
        setHeader(nextHeader);
        setQuestions(nextQuestions);
        await persistExamNow(activeExamId, examTitle, nextHeader, nextQuestions);
        setJsonImportProgress({
          current: 3,
          total: 3,
          label: 'تکمیل شد!',
          doneExams: 1,
          doneQuestions: normalizedQuestions.length,
          errors: 0,
        });
        setEditorTab('questions');
        setJsonImportModalOpen(false);
        showToast(
          targetMode === 'replace'
            ? `${toPersianDigits(normalizedQuestions.length)} سؤال در آزمون فعلی جایگزین شد.`
            : `${toPersianDigits(normalizedQuestions.length)} سؤال با موفقیت به آزمون اضافه شد.`
        );
        return;
      }

      // Import into another editable exam selected in the dropdown
      const getRes = await apiFetch(`/api/exams/${encodeURIComponent(targetExamId)}`);
      if (!getRes.ok) {
        throw new Error('خطا در دریافت اطلاعات آزمون مقصد');
      }
      const targetData = (await getRes.json()) as {
        title: string;
        header: ExamHeaderConfig;
        questions: ExamQuestion[];
      };
      const existingQs = Array.isArray(targetData.questions) ? targetData.questions : [];
      const mergedQs =
        targetMode === 'replace' ? normalizedQuestions : [...existingQs, ...normalizedQuestions];
      const putRes = await apiFetch(`/api/exams/${encodeURIComponent(targetExamId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: targetData.title,
          header: targetData.header,
          questions: mergedQs,
        }),
      });
      if (!putRes.ok) {
        const errData = (await putRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'خطا در ذخیره سؤالات در آزمون مقصد');
      }
      setJsonImportProgress({
        current: 3,
        total: 3,
        label: 'تکمیل شد! در حال باز کردن آزمون...',
        doneExams: 1,
        doneQuestions: normalizedQuestions.length,
        errors: 0,
      });
      await fetchExamsList();
      await loadExamById(targetExamId);
      setEditorTab('questions');
      setJsonImportModalOpen(false);
      showToast(
        `${toPersianDigits(normalizedQuestions.length)} سؤال با موفقیت به آزمون «${targetData.title}» اضافه شد.`
      );
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'خطا در ورود سؤالات JSON');
    } finally {
      setIsImportingExamJson(false);
      setJsonImportProgress(null);
      cancelJsonImportRef.current = false;
    }
  };

  const handleSelectPdfFile = (file: File | null) => {
    setPdfImportError(null);
    if (!file) {
      setPdfSelectedFile(null);
      return;
    }
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setPdfImportError('لطفاً فقط فایل با پسوند PDF انتخاب کنید.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setPdfImportError('حجم فایل PDF نباید بیشتر از ۱۲ مگابایت باشد.');
      return;
    }
    setPdfSelectedFile(file);
  };

  const handleImportPdfSubmit = async () => {
    if (!pdfSelectedFile) {
      setPdfImportError('ابتدا یک فایل PDF انتخاب کنید.');
      return;
    }
    setIsImportingPdf(true);
    setPdfImportError(null);
    setDbError(null);
    try {
      const pdfBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result);
          } else {
            reject(new Error('خواندن فایل PDF ناموفق بود.'));
          }
        };
        reader.onerror = () => reject(new Error('خطا در خواندن فایل PDF.'));
        reader.readAsDataURL(pdfSelectedFile);
      });

      const res = await apiFetch('/api/exams/import-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdfBase64,
          fileName: pdfSelectedFile.name,
          mode: pdfImportMode,
          targetExamId: activeExamId,
          includeHeader: !pdfWithoutHeader,
          examTitle: pdfCustomTitle.trim(),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        title?: string;
        extractedCount?: number;
        error?: string;
      };

      if (!res.ok || !data.id) {
        throw new Error(data.error || 'خطا در استخراج خودکار سوالات از فایل PDF.');
      }

      await fetchExamsList();
      await loadExamById(data.id);
      await fetchBankItems();

      setPdfSelectedFile(null);
      setPdfCustomTitle('');
      if (pdfFileInputRef.current) pdfFileInputRef.current.value = '';
      setEditorTab('questions');
      setPreviewView('paper');
      showToast(
        `${toPersianDigits(data.extractedCount ?? 0)} سوال از فایل PDF استخراج و در دیتابیس ذخیره شد.`
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'خطا در استخراج سوالات از فایل PDF.';
      setPdfImportError(message);
    } finally {
      setIsImportingPdf(false);
    }
  };

  const totalScore = computeTotalScore(questions);
  const selectedSourceObj = bankSources.find((s) => s.id === bankExamFilter) ?? null;

  return (
    <div
      className={`${
        workspaceLayout === 'stacked' ? 'max-w-[1360px]' : 'max-w-[1480px]'
      } mx-auto space-y-5 transition-[max-width] duration-200`}
    >
      {!activeExamCanEdit && activeExamAccessType === 'shared' && activeExamId && (
        <div className="no-print app-chrome rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <span>
            این آزمون از{' '}
            <strong>آزمون‌های اشتراکی همکار ({activeExamOwnerName})</strong>{' '}
            است. برای ویرایش و ذخیره تغییرات، یک کپی در حساب خودتان بسازید.
          </span>
          <button
            type="button"
            disabled={cloningActiveExam}
            onClick={handleCloneActiveExamToMine}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {cloningActiveExam ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>کپی در آزمون‌های من برای ویرایش</span>
          </button>
        </div>
      )}

      {/* Clean 2-Row Command Bar (60-30-10 Neutral Surfaces + Single Accent CTA) */}
      <div className="no-print app-chrome app-chrome-surface bg-white border border-slate-200 rounded-xl px-4 py-3.5 space-y-3">
        {/* Row 1: Exam Document Context, Utilities & Workspace View Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0">
              <Database className="w-3.5 h-3.5 text-slate-400" />
              <span>آزمون:</span>
            </span>

            {isRenamingExam ? (
              <form
                onSubmit={(e) => void handleQuickRenameExam(e)}
                className="inline-flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={renameExamDraft}
                  onChange={(e) => setRenameExamDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setIsRenamingExam(false);
                  }}
                  autoFocus
                  maxLength={160}
                  placeholder="نام جدید آزمون..."
                  className="px-2.5 py-1.5 text-xs font-semibold border border-sky-400 rounded-lg bg-white text-slate-900 min-w-[200px] max-w-[300px] focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
                <button
                  type="submit"
                  disabled={savingRenameExam || !renameExamDraft.trim()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>ذخیره</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsRenamingExam(false)}
                  className="inline-flex items-center px-2 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <>
                <StyledSelect
                  ariaLabel="انتخاب آزمون از دیتابیس"
                  searchable
                  searchPlaceholder="جستجوی نام آزمون، درس یا مقطع..."
                  emptyText="آزمونی با این نام یافت نشد"
                  value={activeExamId}
                  onChange={(val) => {
                    setIsRenamingExam(false);
                    void loadExamById(val);
                  }}
                  options={exams.map((ex) => {
                    const tag = isSuperAdmin
                      ? !ex.isPublic
                        ? '[خصوصی] '
                        : ''
                      : ex.accessType === 'shared'
                        ? '[اشتراکی] '
                        : ex.accessType === 'public'
                          ? '[عمومی] '
                          : '';
                    return {
                      value: ex.id,
                      label: `${tag}${formatPersianTitleDigits(ex.title)} (${toPersianDigits(ex.questionCount)} سوال)`,
                      searchText: [
                        ex.title,
                        ex.courseName,
                        ex.examGrade ? `پایه ${ex.examGrade}` : '',
                        ex.examTerm,
                        ex.examTrack,
                        ex.ownerName,
                      ]
                        .filter(Boolean)
                        .join(' '),
                    };
                  })}
                  className="font-semibold min-w-[210px] max-w-[340px]"
                  menuMinWidth={300}
                />

                {activeExamAccessType === 'public' && (
                  <span className="inline-flex items-center px-2 py-1 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
                    عمومی
                  </span>
                )}

                {activeExamId && activeExamCanEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setRenameExamDraft(examTitle);
                      setIsRenamingExam(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title="تغییر نام این آزمون"
                  >
                    <PenTool className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    <span>تغییر نام</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setExamInfoOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                examInfoOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title="ویرایش نام آزمون، نام درس، پایه، کلاس، رشته و تاریخ (قابل استفاده در تمام بخش‌ها)"
            >
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>مشخصات آزمون</span>
            </button>

            <button
              type="button"
              onClick={() => setNewExamOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>آزمون جدید</span>
            </button>

            {activeExamId && (
              <button
                type="button"
                disabled={saveState === 'saving'}
                onClick={() => void persistExamNow(activeExamId, examTitle, header, questions)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  saveState === 'saved'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : saveState === 'saving'
                      ? 'bg-sky-50 border-sky-300 text-sky-800 opacity-90 cursor-wait'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                {saveState === 'saving' ? (
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-sky-700" />
                ) : saveState === 'saved' ? (
                  <Check className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                ) : (
                  <Save className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                )}
                <span>
                  {saveState === 'saving'
                    ? 'در حال ذخیره...'
                    : saveState === 'saved'
                      ? 'ذخیره شده'
                      : 'ذخیره'}
                </span>
              </button>
            )}

            <span className="hidden sm:inline-block h-4 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setEditorTab('bulk')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="آپلود فایل PDF و استخراج و ذخیره خودکار تمام سوالات در دیتابیس"
            >
              <FileUp className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              <span>ورود PDF</span>
            </button>

            {isSuperAdmin && activeExamId && (
              <button
                type="button"
                onClick={handleExportExamJson}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="دانلود فایل آزمون (.exam.json) برای ارسال به همکار یا ایمپورت در سیستم دیگر"
              >
                <Download className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                <span>خروجی JSON</span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                disabled={isImportingExamJson}
                onClick={() => setJsonImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                title="ورود سؤالات با فرمت JSON (پرامپت آماده هوش مصنوعی، کپی-پیست و آپلود فایل)"
              >
                <Upload className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                <span>{isImportingExamJson ? 'در حال ورود...' : 'ورود JSON'}</span>
              </button>
            )}

            {exams.length > 1 && activeExamId && activeExamAccessType === 'owner' && (
              <button
                type="button"
                onClick={() =>
                  setConfirmAction({
                    title: `حذف آزمون «${formatPersianTitleDigits(examTitle || 'فعلی')}»؟`,
                    description:
                      'تمام سوالات، تصاویر و تنظیمات این آزمون به‌صورت کامل حذف خواهند شد و این عملیات قابل بازگشت نیست.',
                    confirmLabel: 'حذف آزمون',
                    onConfirm: () => handleDeleteCurrentExam(),
                  })
                }
                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                title="حذف آزمون فعلی"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {themeControl}
            <div
              className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0"
              role="group"
              aria-label="حالت چیدمان صفحه"
            >
              <button
                type="button"
                onClick={() => handleChangeWorkspaceLayout('split')}
                title="نمای کنار هم (ویرایشگر راست و برگه چپ)"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  workspaceLayout === 'split'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 shrink-0" />
                <span>کنار هم</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeWorkspaceLayout('stacked')}
                title="اول سوالات منظم (چندستونه) در بالا، سپس خروجی نمایشی در پایین"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  workspaceLayout === 'stacked'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>سوالات بالا + خروجی پایین</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Exam Classification (for Bank Search) + Quiet Document Summary & Export Actions */}
        <div className="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-mono-num text-slate-500">
              {toPersianDigits(questions.length)} سوال · جمع بارم {totalScore} نمره
            </span>

            {activeExamId && (
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-200/90 rounded-lg px-2 py-1">
                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">دسته‌بندی:</span>
                <StyledSelect
                  ariaLabel="مقطع آزمون"
                  value={header.examGrade ?? ''}
                  onChange={(val) => setHeader({ ...header, examGrade: val })}
                  options={[
                    { value: '', label: 'مقطع (اول تا دوازدهم)' },
                    ...EXAM_GRADE_OPTIONS.map((g) => ({ value: g, label: `پایه ${g}` })),
                  ]}
                  className="text-[11.5px] py-1 px-2 min-w-[130px] bg-white"
                />
                <StyledSelect
                  ariaLabel="نوع آزمون"
                  value={header.examTerm ?? ''}
                  onChange={(val) => setHeader({ ...header, examTerm: val })}
                  options={[
                    { value: '', label: 'نوع آزمون' },
                    ...EXAM_TERM_OPTIONS.map((t) => ({ value: t, label: t })),
                  ]}
                  className="text-[11.5px] py-1 px-2 min-w-[115px] bg-white"
                />
                <StyledSelect
                  ariaLabel="دوره یا رشته آزمون"
                  value={header.examTrack ?? ''}
                  onChange={(val) => setHeader({ ...header, examTrack: val })}
                  options={[
                    { value: '', label: 'دوره / رشته' },
                    ...EXAM_TRACK_OPTIONS.map((tr) => ({ value: tr, label: tr })),
                  ]}
                  className="text-[11.5px] py-1 px-2 min-w-[135px] bg-white"
                />
              </div>
            )}

            <label
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap"
              title="با فعال کردن این گزینه، سربرگ مدرسه حذف و فقط جدول سوالات چاپ و خروجی گرفته می‌شود"
            >
              <input
                type="checkbox"
                checked={header.showHeader === false}
                onChange={(e) => setHeader({ ...header, showHeader: !e.target.checked })}
                className="accent-sky-700 w-3.5 h-3.5"
              />
              <span>چاپ بدون سربرگ</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={isExportingDocx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{isExportingDocx ? 'در حال ساخت Word...' : 'خروجی Word (.docx)'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadDoc}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Word (.doc)</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                <span>HTML</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="ساخت و دانلود مستقیم فایل PDF استاندارد A4"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isExportingPdf ? 'در حال ساخت PDF...' : 'خروجی PDF'}</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="چاپ مستقیم روی پرینتر"
              >
                <Printer className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                <span>چاپ</span>
              </button>
            )}
          </div>
        </div>

        {examInfoOpen && activeExamId && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800">
                مشخصات اصلی آزمون (به‌صورت خودکار در برگه سوال، کلید سوالات، پاسخ‌نامه و جستجوی بانک سوالات اعمال می‌شود)
              </div>
              <button
                type="button"
                onClick={() => setExamInfoOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                title="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
              <div className="col-span-2 space-y-1">
                <label className="block font-semibold text-slate-700">نام آزمون (قابل ویرایش)</label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setExamTitle(nextTitle);
                    setExams((prev) =>
                      prev.map((ex) =>
                        ex.id === activeExamId ? { ...ex, title: nextTitle || ex.title } : ex
                      )
                    );
                  }}
                  placeholder="مثلاً: امتحان نوبت اول ریاضی دهم"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">مقطع (اول تا دوازدهم)</label>
                <StyledSelect
                  ariaLabel="مقطع آزمون"
                  value={header.examGrade ?? ''}
                  onChange={(val) => setHeader({ ...header, examGrade: val })}
                  options={[
                    { value: '', label: 'انتخاب مقطع...' },
                    ...EXAM_GRADE_OPTIONS.map((g) => ({ value: g, label: `پایه ${g}` })),
                  ]}
                  className="w-full bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">نوع آزمون</label>
                <StyledSelect
                  ariaLabel="نوع آزمون"
                  value={header.examTerm ?? ''}
                  onChange={(val) => setHeader({ ...header, examTerm: val })}
                  options={[
                    { value: '', label: 'انتخاب نوع آزمون...' },
                    ...EXAM_TERM_OPTIONS.map((t) => ({ value: t, label: t })),
                  ]}
                  className="w-full bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">دوره / رشته</label>
                <StyledSelect
                  ariaLabel="دوره یا رشته"
                  value={header.examTrack ?? ''}
                  onChange={(val) => setHeader({ ...header, examTrack: val })}
                  options={[
                    { value: '', label: 'انتخاب دوره / رشته...' },
                    ...EXAM_TRACK_OPTIONS.map((tr) => ({ value: tr, label: tr })),
                  ]}
                  className="w-full bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">نام درس</label>
                <input
                  type="text"
                  value={header.courseName}
                  onChange={(e) => setHeader({ ...header, courseName: e.target.value })}
                  placeholder="مثلاً: فیزیک (۳)"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">پایه (چاپی سربرگ)</label>
                <input
                  type="text"
                  value={toPersianDigits(header.gradeLevel ?? '')}
                  onChange={(e) =>
                    setHeader({ ...header, gradeLevel: toPersianDigits(e.target.value) })
                  }
                  placeholder="مثلاً: دوازدهم"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">کلاس</label>
                <input
                  type="text"
                  value={toPersianDigits(header.className ?? '')}
                  onChange={(e) =>
                    setHeader({ ...header, className: toPersianDigits(e.target.value) })
                  }
                  placeholder="مثلاً: ۳۰۱ یا الف"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">رشته (چاپی سربرگ)</label>
                <input
                  type="text"
                  value={header.fieldOfStudy ?? ''}
                  onChange={(e) => setHeader({ ...header, fieldOfStudy: e.target.value })}
                  placeholder="مثلاً: علوم تجربی"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">نام دبیر</label>
                <input
                  type="text"
                  value={header.teacherName}
                  onChange={(e) => setHeader({ ...header, teacherName: e.target.value })}
                  placeholder="نام دبیر"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">تاریخ آزمون</label>
                <input
                  type="text"
                  value={toPersianDigits(header.examDate)}
                  onChange={(e) =>
                    setHeader({ ...header, examDate: toPersianDigits(e.target.value) })
                  }
                  placeholder="۱۴۰۵/۰۹/۱۸"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">ساعت شروع</label>
                <input
                  type="text"
                  value={toPersianDigits(header.startTime)}
                  onChange={(e) =>
                    setHeader({ ...header, startTime: toPersianDigits(e.target.value) })
                  }
                  placeholder="مثلاً: ۸:۳۰"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">مدت امتحان</label>
                <input
                  type="text"
                  value={toPersianDigits(header.duration)}
                  onChange={(e) =>
                    setHeader({ ...header, duration: toPersianDigits(e.target.value) })
                  }
                  placeholder="مثلاً: ۹۰ دقیقه"
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                />
              </div>
            </div>
          </div>
        )}

        {newExamOpen && (
          <form
            onSubmit={handleCreateNewExam}
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100"
          >
            <input
              type="text"
              value={newExamTitle}
              onChange={(e) => setNewExamTitle(e.target.value)}
              placeholder="عنوان آزمون جدید (مثلاً: امتحان میان‌ترم طراحی وب)..."
              className="flex-1 min-w-[200px] border border-slate-300 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-sky-700"
            />
            <StyledSelect
              ariaLabel="مقطع آزمون جدید"
              value={newExamGrade}
              onChange={setNewExamGrade}
              options={[
                { value: '', label: 'مقطع (اول تا دوازدهم)' },
                ...EXAM_GRADE_OPTIONS.map((g) => ({ value: g, label: `پایه ${g}` })),
              ]}
              className="text-xs min-w-[135px] bg-white"
            />
            <StyledSelect
              ariaLabel="نوع آزمون جدید"
              value={newExamTerm}
              onChange={setNewExamTerm}
              options={[
                { value: '', label: 'نوع آزمون' },
                ...EXAM_TERM_OPTIONS.map((t) => ({ value: t, label: t })),
              ]}
              className="text-xs min-w-[120px] bg-white"
            />
            <StyledSelect
              ariaLabel="دوره یا رشته آزمون جدید"
              value={newExamTrack}
              onChange={setNewExamTrack}
              options={[
                { value: '', label: 'دوره / رشته' },
                ...EXAM_TRACK_OPTIONS.map((tr) => ({ value: tr, label: tr })),
              ]}
              className="text-xs min-w-[140px] bg-white"
            />
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold bg-sky-700 text-white rounded-md cursor-pointer"
            >
              ساخت و ذخیره در دیتابیس
            </button>
            <button
              type="button"
              onClick={() => setNewExamOpen(false)}
              className="px-3 py-1.5 text-xs bg-slate-100 text-slate-700 rounded-md cursor-pointer"
            >
              بستن
            </button>
          </form>
        )}
      </div>

      {dbError && (
        <div
          role="alert"
          className="no-print bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-4 py-3"
        >
          {dbError}
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-5 z-40 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg px-4 py-2.5 shadow-lg flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Floating Persistent Save & Quick Jump Bar */}
      <div className="no-print fixed bottom-5 left-5 z-40 flex items-center gap-2">
        {workspaceLayout === 'stacked' && (
          <button
            type="button"
            onClick={() =>
              document
                .getElementById('exam-live-output-anchor')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl shadow-lg transition-colors cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5 text-sky-700" />
            <span>پیش‌نمایش خروجی</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            const formEl = document.getElementById('exam-question-form') as HTMLFormElement | null;
            const hasDraftData = Boolean(
              draft.prompt.trim() ||
                draft.codeBlock.trim() ||
                (draft.afterImagesText || '').trim() ||
                (draft.images ?? []).length > 0 ||
                (draft.tables ?? []).length > 0 ||
                draft.matching?.enabled
            );
            if (editorTab === 'questions' && isFormOpen && formEl && (editingId || hasDraftData)) {
              formEl.requestSubmit();
              return;
            }
            if (activeExamId) {
              void persistExamNow(activeExamId, examTitle, header, questions).then(() => {
                showToast('همه تغییرات با موفقیت ذخیره شد.');
              });
            }
          }}
          disabled={saveState === 'saving'}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white rounded-xl shadow-lg ring-1 ring-black/5 transition-all cursor-pointer ${
            saveState === 'saving'
              ? 'bg-sky-600 animate-pulse cursor-wait'
              : saveState === 'saved'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-sky-700 hover:bg-sky-800'
          }`}
        >
          {saveState === 'saving' ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
          ) : saveState === 'saved' ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <Save className="w-4 h-4 shrink-0" />
          )}
          <span>
            {saveState === 'saving'
              ? 'در حال ذخیره...'
              : editorTab === 'questions' && editingId
                ? 'ذخیره ویرایش سوال'
                : editorTab === 'questions' &&
                    isFormOpen &&
                    (draft.prompt.trim() || draft.codeBlock.trim() || (draft.images ?? []).length > 0)
                  ? 'ثبت و ذخیره سوال'
                  : saveState === 'saved'
                    ? 'ذخیره شد'
                    : 'ذخیره تغییرات'}
          </span>
        </button>
      </div>

      {/* Two-Zone Studio Grid (Side-by-side OR Stacked Multi-Column + Output Below) */}
      <div
        className={
          workspaceLayout === 'stacked'
            ? 'flex flex-col gap-6'
            : 'grid grid-cols-1 xl:grid-cols-[540px_1fr] gap-6 items-start'
        }
      >
        <aside
          className={`no-print app-chrome app-chrome-surface bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col ${
            workspaceLayout === 'stacked'
              ? 'w-full'
              : 'min-h-[calc(100vh-140px)] xl:sticky xl:top-3 xl:max-h-[calc(100vh-24px)]'
          }`}
        >
          <RubberSegment
            ariaLabel="بخش‌های ویرایشگر آزمون"
            value={editorTab}
            onChange={(nextTab) => {
              setEditorTab(nextTab);
              if (nextTab === 'questions' || nextTab === 'header') {
                if (previewView !== 'paper') setPreviewView('paper');
              } else if (nextTab === 'answers') {
                if (previewView !== 'answer-print' && previewView !== 'answer-mobile') {
                  setPreviewView('answer-print');
                }
              } else if (nextTab === 'student-sheet') {
                setPreviewView('student-sheet');
              } else if (nextTab === 'bank') {
                if (!bankSourcesLoadedRef.current) {
                  void fetchBankItems('', bankExamFilter);
                }
                if (!bankPresetsLoadedRef.current) {
                  void fetchBankPresets();
                }
              }
            }}
            className="grid grid-cols-6 border-b border-slate-200 bg-slate-50 p-1 gap-0.5 shrink-0"
            thumbClassName="rounded-md bg-white shadow-sm"
            itemClassName="py-2 px-0.5 text-[10.5px] font-semibold rounded-md"
            activeItemClassName="text-slate-900"
            inactiveItemClassName="text-slate-600 hover:text-slate-900"
            items={[
              { value: 'questions', label: 'سوالات' },
              { value: 'answers', label: 'کلید سوالات' },
              { value: 'student-sheet', label: 'پاسخ‌نامه' },
              { value: 'header', label: 'سربرگ' },
              { value: 'bank', label: 'بانک' },
              { value: 'bulk', label: 'PDF / دسته‌ای' },
            ]}
          />

          <div
            ref={sidebarScrollRef}
            className={`p-4 space-y-4 flex-1 [overflow-anchor:none] ${
              workspaceLayout === 'stacked' ? '' : 'xl:overflow-y-auto'
            }`}
          >
            {editorTab === 'answers' && (
              <div className="animate-tab-slide">
                <AnswerKeyTabPanel
                  header={header}
                  questions={questions}
                  config={answerKeyConfig}
                  previewView={previewView}
                  isExportingDocx={isExportingAnswerDocx}
                  stackedLayout={workspaceLayout === 'stacked'}
                  isSuperAdmin={isSuperAdmin}
                  onChangeConfig={handleChangeAnswerKeyConfig}
                  onUpdateQuestionAnswer={handleUpdateQuestionAnswerById}
                  onOpenTableForAnswer={(qId) =>
                    setTableModalTarget({ field: 'questionAnswer', questionId: qId })
                  }
                  onDownloadDocx={() => void handleDownloadAnswerKeyDocx()}
                  onDownloadHtml={handleDownloadAnswerKeyHtml}
                  onPrintAnswerKey={handlePrintAnswerKey}
                  onCopyPlainText={handleCopyAnswerKeyPlainText}
                  onSwitchPreview={setPreviewView}
                />
              </div>
            )}

            {editorTab === 'student-sheet' && (
              <div className="animate-tab-slide">
                <StudentAnswerSheetTabPanel
                  header={header}
                  questions={questions}
                  config={studentAnswerSheetConfig}
                  isExportingDocx={isExportingStudentSheetDocx}
                  stackedLayout={workspaceLayout === 'stacked'}
                  isSuperAdmin={isSuperAdmin}
                  onChangeConfig={handleChangeStudentAnswerSheetConfig}
                  onUpdateHeaderLogo={handleUpdateHeaderLogo}
                  onOpenLogoLibrary={() =>
                    setLibraryTarget({
                      mode: 'append',
                      targetQuestionId: '__header_logo__',
                      slot: 'headerLogo',
                    })
                  }
                  onUpdateHeaderMeta={handleUpdateHeaderMeta}
                  onDownloadDocx={() => void handleDownloadStudentSheetDocx()}
                  onDownloadHtml={handleDownloadStudentSheetHtml}
                  onPrintSheet={handlePrintStudentSheet}
                />
              </div>
            )}

            {editorTab === 'header' && (
              <div className="animate-tab-slide space-y-3 text-xs">
                {/* Header Template Switcher (including بدون سربرگ + Official & Classic Templates) */}
                <div className="space-y-2 pb-2.5 border-b border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-bold text-slate-800">نوع قالب سربرگ و طرح برگه امتحان</label>
                    <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                      {toPersianDigits(EXAM_HEADER_TEMPLATE_LIST.length)} قالب
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {EXAM_HEADER_TEMPLATE_LIST.map((tplItem) => {
                      const effectiveTpl: ExamHeaderTemplate =
                        header.showHeader === false ? 'none' : (header.headerTemplate ?? 'classic');
                      const isActive = effectiveTpl === tplItem.id;
                      const isFullSpan = tplItem.id === 'logo_exam' || tplItem.id === 'none';
                      return (
                        <button
                          key={tplItem.id}
                          type="button"
                          onClick={() => {
                            if (tplItem.id === 'none') {
                              setHeader({
                                ...header,
                                headerTemplate: 'none',
                                showHeader: false,
                              });
                            } else if (tplItem.id === 'highschool') {
                              setHeader({
                                ...header,
                                headerTemplate: 'highschool',
                                showHeader: true,
                                examShift: header.examShift ?? 'صبح / عصر',
                                answerSheetText: header.answerSheetText ?? 'دارد / ندارد',
                                stampText:
                                  header.stampText === 'محل مهر مدرسه'
                                    ? 'مهر دبیرستان'
                                    : header.stampText,
                              });
                            } else if (tplItem.id === 'logo_exam') {
                              setHeader({
                                ...header,
                                headerTemplate: 'logo_exam',
                                showHeader: true,
                                logoBrandTitle:
                                  header.logoBrandTitle || header.schoolAndShift || 'نام مدرسه یا آموزشگاه',
                                examBadgeText: header.examBadgeText || 'امتحان شماره ۱',
                                headerNoticeText: header.headerNoticeText ?? DEFAULT_HEADER_NOTICE_TEXT,
                              });
                            } else {
                              setHeader({
                                ...header,
                                headerTemplate: tplItem.id as ExamHeaderTemplate,
                                showHeader: true,
                                examInstruction:
                                  header.examInstruction !== undefined
                                    ? header.examInstruction
                                    : DEFAULT_EXAM_INSTRUCTION,
                              });
                            }
                          }}
                          className={`${
                            isFullSpan ? 'col-span-2' : ''
                          } text-right p-2.5 rounded-lg border transition-all cursor-pointer ${
                            isActive
                              ? 'border-sky-700 bg-sky-50/80 ring-1 ring-sky-700/30'
                              : tplItem.id === 'none'
                                ? 'border-dashed border-slate-300 bg-slate-50/70 hover:border-slate-400'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-slate-900 text-[11px] leading-4">
                              {tplItem.title}
                            </span>
                            {tplItem.badge && (
                              <span className="text-[9.5px] font-bold text-sky-700 shrink-0">
                                {tplItem.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5 leading-4">
                            {tplItem.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Instruction line editor for the 7 official modern templates */}
                  {header.headerTemplate &&
                    !['none', 'classic', 'highschool', 'logo_exam'].includes(header.headerTemplate) && (
                      <div className="mt-2 pt-2 border-t border-slate-200 space-y-1">
                        <label className="block font-semibold text-slate-700 text-[11px]">
                          توضیح / دستورالعمل بالای برگه (برای قالب‌های رسمی جدید)
                        </label>
                        <input
                          type="text"
                          value={
                            header.examInstruction !== undefined
                              ? header.examInstruction
                              : DEFAULT_EXAM_INSTRUCTION
                          }
                          onChange={(e) =>
                            setHeader({ ...header, examInstruction: e.target.value })
                          }
                          placeholder={DEFAULT_EXAM_INSTRUCTION}
                          className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                        />
                      </div>
                    )}

                  {header.headerTemplate === 'logo_exam' && (
                    <div className="mt-3 pt-3 border-t border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 text-[11.5px]">
                          لوگو و تنظیمات سربرگ رسمی
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            ref={headerLogoInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleHeaderLogoFileChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setLibraryTarget({
                                mode: 'append',
                                targetQuestionId: '__header_logo__',
                                slot: 'headerLogo',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:border-sky-600 text-slate-800 rounded-md cursor-pointer"
                          >
                            <ImagePlus className="w-3.5 h-3.5 text-sky-700" />
                            <span>{header.logoDataUrl ? 'تغییر لوگو' : 'آپلود لوگو'}</span>
                          </button>
                          {header.logoDataUrl && (
                            <button
                              type="button"
                              onClick={() => handleUpdateHeaderLogo(undefined)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-red-50 border border-red-200 text-red-700 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {header.logoDataUrl && (
                        <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-md p-2">
                          <img
                            src={header.logoDataUrl}
                            alt="پیش‌نمایش لوگو"
                            loading="lazy"
                            decoding="async"
                            className="h-10 w-10 object-contain shrink-0"
                          />
                          <div className="text-[11px] text-slate-600 leading-4">
                            لوگوی اختصاصی روی برگه سوال، کلید سوالات و پاسخ‌نامه اعمال می‌شود.
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="block font-semibold text-slate-700">نام مجموعه / مدرسه</label>
                          <input
                            type="text"
                            value={header.logoBrandTitle ?? ''}
                            onChange={(e) => setHeader({ ...header, logoBrandTitle: e.target.value })}
                            placeholder="مثلاً: دبیرستان نمونه"
                            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block font-semibold text-slate-700">زیرعنوان برند</label>
                          <input
                            type="text"
                            value={header.logoBrandSubtitle ?? ''}
                            onChange={(e) => setHeader({ ...header, logoBrandSubtitle: e.target.value })}
                            placeholder="مثلاً: امتحانیوم دوازدهم"
                            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block font-semibold text-slate-700">عنوان کادر مشکی وسط</label>
                          <input
                            type="text"
                            value={header.examBadgeText ?? ''}
                            onChange={(e) =>
                              setHeader({ ...header, examBadgeText: toPersianDigits(e.target.value) })
                            }
                            placeholder="مثلاً: امتحان شماره ۴"
                            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block font-semibold text-slate-700">پایه تحصیلی</label>
                          <input
                            type="text"
                            value={toPersianDigits(header.gradeLevel ?? '')}
                            onChange={(e) =>
                              setHeader({ ...header, gradeLevel: toPersianDigits(e.target.value) })
                            }
                            placeholder="مثلاً: دوازدهم"
                            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                        </div>
                        <div className="col-span-2 space-y-1">
                          <label className="block font-semibold text-slate-700">رشته تحصیلی</label>
                          <input
                            type="text"
                            value={header.fieldOfStudy ?? ''}
                            onChange={(e) => setHeader({ ...header, fieldOfStudy: e.target.value })}
                            placeholder="مثلاً: علوم تجربی"
                            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                        </div>
                        <div className="col-span-2 space-y-1">
                          <label className="block font-semibold text-slate-700">متن تذکر نوار پایین سربرگ</label>
                          <input
                            type="text"
                            value={header.headerNoticeText ?? DEFAULT_HEADER_NOTICE_TEXT}
                            onChange={(e) => setHeader({ ...header, headerNoticeText: e.target.value })}
                            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Font Family Selector (Persian & English) */}
                <div className="space-y-2 pb-2.5 border-b border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-bold text-slate-800">
                      تنظیم فونت فارسی و انگلیسی (برگه، Word و PDF)
                    </label>
                    {((header.persianFont ?? DEFAULT_PERSIAN_FONT) !== DEFAULT_PERSIAN_FONT ||
                      (header.englishFont ?? DEFAULT_ENGLISH_FONT) !== DEFAULT_ENGLISH_FONT) && (
                      <button
                        type="button"
                        onClick={() =>
                          setHeader({
                            ...header,
                            persianFont: DEFAULT_PERSIAN_FONT,
                            englishFont: DEFAULT_ENGLISH_FONT,
                          })
                        }
                        className="text-[10.5px] font-semibold text-sky-700 hover:underline cursor-pointer"
                      >
                        بازگشت به پیش‌فرض
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-600 text-[11px]">
                        فونت فارسی
                      </label>
                      <StyledSelect
                        ariaLabel="انتخاب فونت فارسی"
                        value={header.persianFont ?? DEFAULT_PERSIAN_FONT}
                        onChange={(val) => setHeader({ ...header, persianFont: val })}
                        options={PERSIAN_FONT_OPTIONS.map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                        }))}
                        className="w-full"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-600 text-[11px]">
                        فونت انگلیسی و کد
                      </label>
                      <StyledSelect
                        ariaLabel="انتخاب فونت انگلیسی و کد"
                        value={header.englishFont ?? DEFAULT_ENGLISH_FONT}
                        onChange={(val) => setHeader({ ...header, englishFont: val })}
                        options={ENGLISH_FONT_OPTIONS.map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                        }))}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* 3-Standard Exam Density, English Digit Mode & Fine Vertical Line Spacing */}
                <div className="space-y-3 pb-2.5 border-b border-slate-200">
                  {/* Density Preset (3 Standards) */}
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-800">
                      فاصله و تراکم سؤالات (استاندارد سه‌گانه در برگه، PDF و Word)
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'compact' as ExamDensityPreset, label: 'فشرده', hint: 'سؤالات بیشتر در صفحه' },
                          { id: 'normal' as ExamDensityPreset, label: 'نرمال', hint: 'استاندارد پیش‌فرض' },
                          { id: 'spacious' as ExamDensityPreset, label: 'زیاد (باز)', hint: 'فاصله خطوط وسیع‌تر' },
                        ] as const
                      ).map((d) => {
                        const active = (header.examDensity ?? 'normal') === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setHeader({ ...header, examDensity: d.id })}
                            className={`px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                              active
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="font-bold text-[11.5px]">{d.label}</div>
                            <div className="text-[9.5px] text-slate-500 mt-0.5">{d.hint}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Digit Mode (English-Only Exam Auto-Detection) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block font-bold text-slate-800">
                        اعداد برگه آزمون
                      </label>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {isExamPureEnglish(questions, header) ? 'حالت فعلی: انگلیسی (0-9)' : 'حالت فعلی: فارسی (۰-۹)'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'auto' as ExamDigitMode, label: 'خودکار' },
                          { id: 'persian' as ExamDigitMode, label: 'همیشه فارسی' },
                          { id: 'english' as ExamDigitMode, label: 'همیشه انگلیسی' },
                        ] as const
                      ).map((dm) => {
                        const active = (header.digitMode ?? 'auto') === dm.id;
                        return (
                          <button
                            key={dm.id}
                            type="button"
                            onClick={() => setHeader({ ...header, digitMode: dm.id })}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                              active
                                ? 'bg-sky-50 border-sky-500 text-sky-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {dm.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-slate-500">
                      در حالت خودکار اگر کل متن آزمون انگلیسی باشد، تمام شماره‌ها و اعداد آزمون انگلیسی نمایش داده می‌شوند.
                    </p>
                  </div>

                  {/* Fine Vertical Line Spacing (+0.1 / +0.5 steppers) */}
                  <div className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11px] text-slate-800">
                        تنظیم دقیق فاصله عمودی خطوط (±0.1 / ±0.5)
                      </span>
                      {(clampSpacingOffset(header.questionLineSpacing) !== 0 ||
                        clampSpacingOffset(header.optionLineSpacing) !== 0 ||
                        clampSpacingOffset(header.codeLineSpacing) !== 0) && (
                        <button
                          type="button"
                          onClick={() =>
                            setHeader({
                              ...header,
                              questionLineSpacing: 0,
                              optionLineSpacing: 0,
                              codeLineSpacing: 0,
                            })
                          }
                          className="text-[10px] font-semibold text-sky-700 hover:underline cursor-pointer"
                        >
                          بازنشانی
                        </button>
                      )}
                    </div>
                    {(
                      [
                        { key: 'questionLineSpacing' as const, label: 'متن سؤالات' },
                        { key: 'optionLineSpacing' as const, label: 'گزینه‌ها' },
                        { key: 'codeLineSpacing' as const, label: 'کد و متن انگلیسی' },
                      ] as const
                    ).map((row) => {
                      const val = clampSpacingOffset(header[row.key]);
                      const applyDelta = (delta: number) =>
                        setHeader({
                          ...header,
                          [row.key]: clampSpacingOffset(val + delta),
                        });
                      return (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-1.5 bg-white border border-slate-200/80 rounded-md px-2 py-1"
                        >
                          <span className="text-[11px] font-semibold text-slate-700 truncate">
                            {row.label}
                          </span>
                          <div className="flex items-center gap-1 shrink-0" dir="ltr">
                            <button
                              type="button"
                              onClick={() => applyDelta(-0.5)}
                              className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                              title="کاهش ۰.۵"
                            >
                              -0.5
                            </button>
                            <button
                              type="button"
                              onClick={() => applyDelta(-0.1)}
                              className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                              title="کاهش ۰.۱"
                            >
                              -0.1
                            </button>
                            <span
                              className={`min-w-[38px] text-center text-[10.5px] font-mono font-bold ${
                                val > 0
                                  ? 'text-emerald-700'
                                  : val < 0
                                    ? 'text-amber-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                            </span>
                            <button
                              type="button"
                              onClick={() => applyDelta(0.1)}
                              className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold cursor-pointer"
                              title="افزایش ۰.۱"
                            >
                              +0.1
                            </button>
                            <button
                              type="button"
                              onClick={() => applyDelta(0.5)}
                              className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold cursor-pointer"
                              title="افزایش ۰.۵"
                            >
                              +0.5
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">نام آزمون در دیتابیس (قابل ویرایش)</label>
                  <input
                    type="text"
                    value={examTitle}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setExamTitle(nextTitle);
                      setExams((prev) =>
                        prev.map((ex) =>
                          ex.id === activeExamId ? { ...ex, title: nextTitle || ex.title } : ex
                        )
                      );
                    }}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/80">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">پایه</label>
                    <input
                      type="text"
                      value={toPersianDigits(header.gradeLevel ?? '')}
                      onChange={(e) =>
                        setHeader({ ...header, gradeLevel: toPersianDigits(e.target.value) })
                      }
                      placeholder="مثلاً: دوازدهم"
                      className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">کلاس</label>
                    <input
                      type="text"
                      value={toPersianDigits(header.className ?? '')}
                      onChange={(e) =>
                        setHeader({ ...header, className: toPersianDigits(e.target.value) })
                      }
                      placeholder="مثلاً: ۳۰۱"
                      className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">رشته</label>
                    <input
                      type="text"
                      value={header.fieldOfStudy ?? ''}
                      onChange={(e) => setHeader({ ...header, fieldOfStudy: e.target.value })}
                      placeholder="مثلاً: تجربی"
                      className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">اداره کل</label>
                  <input
                    type="text"
                    value={header.provinceOffice}
                    onChange={(e) => setHeader({ ...header, provinceOffice: e.target.value })}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">مدیریت آموزش و پرورش</label>
                  <input
                    type="text"
                    value={header.districtOffice}
                    onChange={(e) => setHeader({ ...header, districtOffice: e.target.value })}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">نام هنرستان / دبیرستان و دوره</label>
                  <input
                    type="text"
                    value={header.schoolAndShift}
                    onChange={(e) => setHeader({ ...header, schoolAndShift: e.target.value })}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    {header.headerTemplate === 'highschool'
                      ? 'عنوان امتحان و سال تحصیلی (اختیاری)'
                      : 'عنوان امتحان و سال تحصیلی'}
                  </label>
                  <input
                    type="text"
                    value={toPersianDigits(header.examTitleAndYear)}
                    onChange={(e) =>
                      setHeader({ ...header, examTitleAndYear: toPersianDigits(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                  />
                </div>

                {header.headerTemplate === 'highschool' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/80">
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">پایه (اختیاری)</label>
                      <input
                        type="text"
                        value={header.gradeLevel ?? ''}
                        onChange={(e) => setHeader({ ...header, gradeLevel: e.target.value })}
                        placeholder="خالی یا مثلاً: یازدهم"
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">رشته (اختیاری)</label>
                      <input
                        type="text"
                        value={header.fieldOfStudy ?? ''}
                        onChange={(e) => setHeader({ ...header, fieldOfStudy: e.target.value })}
                        placeholder="خالی یا مثلاً: تجربی"
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">نوبت</label>
                      <input
                        type="text"
                        value={header.examShift ?? 'صبح / عصر'}
                        onChange={(e) => setHeader({ ...header, examShift: e.target.value })}
                        placeholder="صبح / عصر"
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">طراح سوال</label>
                      <input
                        type="text"
                        value={header.questionDesigner ?? ''}
                        onChange={(e) => setHeader({ ...header, questionDesigner: e.target.value })}
                        placeholder="نام طراح یا نقطه‌چین"
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">پاسخنامه</label>
                      <input
                        type="text"
                        value={header.answerSheetText ?? 'دارد / ندارد'}
                        onChange={(e) => setHeader({ ...header, answerSheetText: e.target.value })}
                        placeholder="دارد / ندارد"
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">تاریخ تصحیح و امضاء</label>
                      <input
                        type="text"
                        value={toPersianDigits(header.gradingDate ?? '')}
                        onChange={(e) =>
                          setHeader({ ...header, gradingDate: toPersianDigits(e.target.value) })
                        }
                        placeholder={`مثلاً: ${getCurrentPersianDatePrefix()}`}
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">نام درس</label>
                    <input
                      type="text"
                      value={header.courseName}
                      onChange={(e) => setHeader({ ...header, courseName: e.target.value })}
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">نام دبیر</label>
                    <input
                      type="text"
                      value={header.teacherName}
                      onChange={(e) => setHeader({ ...header, teacherName: e.target.value })}
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <label className="block font-semibold text-slate-700">تاریخ امتحان</label>
                      <button
                        type="button"
                        onClick={() =>
                          setHeader({ ...header, examDate: getCurrentPersianDateString() })
                        }
                        className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        تاریخ امروز
                      </button>
                    </div>
                    <input
                      type="text"
                      value={toPersianDigits(resolveExamDateDisplay(header.examDate))}
                      onChange={(e) =>
                        setHeader({ ...header, examDate: toPersianDigits(e.target.value) })
                      }
                      placeholder={getCurrentPersianDateString()}
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">ساعت شروع</label>
                    <input
                      type="text"
                      value={toPersianDigits(header.startTime)}
                      onChange={(e) =>
                        setHeader({ ...header, startTime: toPersianDigits(e.target.value) })
                      }
                      placeholder="مثلاً: ۸:۳۰"
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">مدت امتحان</label>
                    <input
                      type="text"
                      value={toPersianDigits(header.duration)}
                      onChange={(e) =>
                        setHeader({ ...header, duration: toPersianDigits(e.target.value) })
                      }
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">تعداد صفحه / صفحه</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={toPersianDigits(header.totalPages)}
                        onChange={(e) =>
                          setHeader({ ...header, totalPages: toPersianDigits(e.target.value) })
                        }
                        className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={toPersianDigits(header.pageNumber)}
                        onChange={(e) =>
                          setHeader({ ...header, pageNumber: toPersianDigits(e.target.value) })
                        }
                        className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">متن جای مهر</label>
                    <input
                      type="text"
                      value={header.stampText}
                      onChange={(e) => setHeader({ ...header, stampText: e.target.value })}
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">جمله پایانی جدول</label>
                    <input
                      type="text"
                      value={header.footerMessage}
                      onChange={(e) => setHeader({ ...header, footerMessage: e.target.value })}
                      className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    عنوان ستون سوالات / شعار بالای جدول
                  </label>
                  <input
                    type="text"
                    value={header.questionsColumnTitle ?? ''}
                    onChange={(e) =>
                      setHeader({ ...header, questionsColumnTitle: e.target.value })
                    }
                    placeholder="پیش‌فرض: سوالات — یا یک شعار مثل: به نام خداوند جان و خرد"
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
                  />
                  <p className="text-[11px] text-slate-500">
                    متن واردشده جایگزین عبارت «سوالات» در ردیف عنوان جدول می‌شود.
                  </p>
                </div>

                <div className="space-y-4 pt-3 border-t border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={header.showHeader !== false}
                      onChange={(e) => setHeader({ ...header, showHeader: e.target.checked })}
                      className="accent-emerald-700 w-3.5 h-3.5"
                    />
                    <span className="font-semibold text-slate-700">
                      نمایش سربرگ مدرسه در برگه و تمام خروجی‌ها (Word / PDF)
                    </span>
                  </label>

                  {/* 3-Card Selector: تکرار سربرگ در صفحات برگه امتحان */}
                  <div className="space-y-2">
                    <div className="font-extrabold text-slate-900 text-xs">
                      تکرار سربرگ در صفحات برگه امتحان
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'first', title: 'فقط صفحه اول', desc: 'صفحه ۱ (پیش‌فرض)' },
                          { id: 'all', title: 'همه صفحات', desc: 'صفحه ۱، ۲، ۳ و...' },
                          { id: 'odd', title: 'صفحات فرد', desc: 'صفحه ۱، ۳، ۵ و...' },
                        ] as Array<{ id: HeaderRepeatMode; title: string; desc: string }>
                      ).map((opt) => {
                        const active = resolveHeaderRepeatMode(header) === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setHeader({
                                ...header,
                                headerRepeatMode: opt.id,
                                repeatHeaderOnPages: opt.id === 'all',
                                repeatHeaderAndTitleOnOddPages: opt.id === 'odd',
                              })
                            }
                            className={`rounded-xl px-2 py-2.5 text-center border-2 transition-all cursor-pointer ${
                              active
                                ? 'border-emerald-600 bg-emerald-50/90 text-slate-900 shadow-xs'
                                : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:border-slate-300 hover:bg-slate-100/70'
                            }`}
                          >
                            <div className="text-[11.5px] font-extrabold leading-5">{opt.title}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5 leading-4">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3-Card Selector: ردیف امضاء و نمره مصحح در سربرگ */}
                  <div className="space-y-2">
                    <div className="font-extrabold text-slate-900 text-xs">
                      ردیف امضاء و نمره مصحح در سربرگ
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'double', title: 'دوتایی', desc: '۲ مصحح متقارن' },
                          { id: 'single', title: 'تکی (وسط‌چین)', desc: '۱ مصحح وسط‌چین' },
                          { id: 'none', title: 'حذف امضاء', desc: 'بدون ردیف مصحح' },
                        ] as Array<{ id: GraderRowMode; title: string; desc: string }>
                      ).map((opt) => {
                        const active = resolveGraderRowMode(header) === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setHeader({
                                ...header,
                                graderRowMode: opt.id,
                                showGraderRow: opt.id !== 'none',
                              })
                            }
                            className={`rounded-xl px-2 py-2.5 text-center border-2 transition-all cursor-pointer ${
                              active
                                ? 'border-emerald-600 bg-emerald-50/90 text-slate-900 shadow-xs'
                                : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:border-slate-300 hover:bg-slate-100/70'
                            }`}
                          >
                            <div className="text-[11.5px] font-extrabold leading-5">{opt.title}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5 leading-4">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={header.repeatTitleOnEveryPage !== false}
                      onChange={(e) =>
                        setHeader({
                          ...header,
                          repeatTitleOnEveryPage: e.target.checked,
                        })
                      }
                      className="accent-emerald-700 w-3.5 h-3.5 shrink-0"
                    />
                    <span className="font-semibold text-slate-700">
                      تکرار ردیف «ردیف / سوالات / نمره» در بالای همه صفحات
                    </span>
                  </label>

                  <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                    <label className="block font-bold text-slate-700 text-[11.5px]">
                      شماره‌گذاری ستون ردیف
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'numbers', label: 'عددی (۱، ۲، ۳)' },
                          { id: 'letters_fa', label: 'حروفی (الف، ب، پ)' },
                        ] as const
                      ).map((mode) => {
                        const active = (header.rowNumbering || 'numbers') === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() =>
                              setHeader({
                                ...header,
                                rowNumbering: mode.id,
                              })
                            }
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {editorTab === 'questions' && (() => {
              const draftAsQ: ExamQuestion = { ...draft, id: editingId || '__draft__' };
              const draftKind = resolveEffectiveAnswerKind(draftAsQ);
              const detectedBlanks = detectBlankCount(draftAsQ);
              const blankSlots = draftKind === 'blanks' ? ensureBlankSlots(draftAsQ) : [];
              const letters = getOptionLetters(draft.optionStyle);
              const mainImages = (draft.images ?? []).filter((im) => !im.slot || im.slot === 'question');
              const optImages = (draft.images ?? []).filter((im) => im.slot && im.slot !== 'question');

              const patchDraftAnswer = (patch: Partial<QuestionAnswer>) => {
                updateDraftLive((prev) => ({
                  ...prev,
                  answer: {
                    ...(prev.answer ?? {}),
                    ...patch,
                  },
                }));
              };

              const appendListToField = (
                field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'answerText',
                mode: 'ol_fa' | 'ol_en' | 'ul' | 'indent'
              ) => {
                const handle =
                  field === 'prompt'
                    ? promptTextareaRef.current
                    : field === 'codeBlock'
                      ? codeTextareaRef.current
                      : field === 'afterImagesText'
                        ? afterTextRef.current
                        : answerTextRef.current;
                handle?.insertList(mode, field === 'codeBlock');
              };

              return (
                <div
                  className={
                    workspaceLayout === 'stacked'
                      ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-4 items-start'
                      : 'space-y-4'
                  }
                >
                  {/* Classic Question Form */}
                  <div
                    id="exam-question-form-anchor"
                    className="scroll-mt-4 rounded-xl border border-slate-200 bg-slate-50/40 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => setIsFormOpen((v) => !v)}
                        className="flex items-center gap-2 text-xs font-extrabold text-slate-900 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 transition-transform ${
                            isFormOpen ? '' : '-rotate-90'
                          }`}
                        />
                        <span>{editingId ? 'ویرایش سوال انتخاب‌شده' : 'افزودن سوال جدید'}</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        {editingId ? (
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                            <span>بستن ویرایش</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleStartNewQuestion}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>سوال جدید</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isFormOpen && (
                      <form
                        id="exam-question-form"
                        onSubmit={handleSaveQuestion}
                        className="p-3.5 space-y-3.5 text-xs bg-white"
                      >
                        {/* 1. Prompt Section */}
                        <div className="space-y-1.5">
                          <label className="block font-bold text-slate-800">
                            متن سوال (در برگه با فونت B Mitra راست‌چین — پیش‌نمایش آنی)
                          </label>
                          <div className="flex flex-wrap items-center gap-1 p-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => stepFieldHistory('prompt', -1)}
                              disabled={!canUndoField('prompt')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              title="بازگردانی تغییر قبلی (Ctrl+Z)"
                            >
                              <Undo2 className="w-3 h-3" />
                              <span>آندو</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => stepFieldHistory('prompt', 1)}
                              disabled={!canRedoField('prompt')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              title="تکرار تغییر بعدی (Ctrl+Y)"
                            >
                              <Redo2 className="w-3 h-3" />
                              <span>ردو</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => toggleWysiwygFormat('prompt', 'bold')}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-bold cursor-pointer transition-colors ${
                                wysiwygFormatState.prompt.bold
                                  ? 'bg-sky-700 text-white border-sky-800'
                                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                              }`}
                              title="بولد کردن یا عادی کردن متن انتخاب‌شده (Ctrl+B)"
                            >
                              <Bold className="w-3 h-3" />
                              <span>بولد</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => toggleWysiwygFormat('prompt', 'underline')}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer transition-colors ${
                                wysiwygFormatState.prompt.underline
                                  ? 'bg-sky-700 text-white border-sky-800'
                                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                              }`}
                              title="زیرخط‌دار کردن یا برداشتن زیرخط (Ctrl+U)"
                            >
                              <Underline className="w-3 h-3" />
                              <span>زیرخط</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => insertSnippetAtField('prompt', ' .......... ')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                              title="درج نقطه‌چین جای خالی"
                            >
                              .... جای خالی
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => insertSnippetAtField('prompt', '   ---   ')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                              title="فاصله مصراع برای شعر"
                            >
                              فاصله مصراع
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => appendListToField('prompt', 'ol_fa')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                              title="درج لیست شمارشی حداقل ۴ موردی"
                            >
                              ۱. شمارشی
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => appendListToField('prompt', 'ul')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                              title="درج لیست نقطه‌ای حداقل ۴ موردی"
                            >
                              • نقطه‌ای
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenFormulaModal('prompt')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[11px] font-bold text-sky-800 cursor-pointer"
                              title="افزودن یا ویرایش فرمول ریاضی / فیزیک / شیمی"
                            >
                              <Sigma className="w-3 h-3" />
                              <span>فرمول</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setTableModalTarget({ field: 'prompt' })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-bold text-emerald-800 cursor-pointer"
                              title="ساخت و درج جدول بردردار در متن سوال"
                            >
                              <Table2 className="w-3 h-3" />
                              <span>جدول</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMatchingInsertTarget('prompt');
                                setMatchingModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[11px] font-bold text-teal-800 cursor-pointer"
                              title="ساخت یا ویرایش جدول سوال وصل‌کردنی (نقاط اتصال ●)"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              <span>وصل‌کردنی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVisualTargetSlot('question');
                                setShapeModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-violet-300 bg-violet-50 hover:bg-violet-100 text-[11px] font-bold text-violet-800 cursor-pointer"
                              title="طراحی شکل هندسی، بردار و مدار الکتریکی"
                            >
                              <Shapes className="w-3 h-3" />
                              <span>طراحی شکل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVisualTargetSlot('question');
                                setDiagramModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-[11px] font-bold text-indigo-800 cursor-pointer"
                              title="رسم نمودار تابع، سهمی، خط و محور"
                            >
                              <TrendingUp className="w-3 h-3" />
                              <span>رسم نمودار</span>
                            </button>
                          </div>
                          {renderQuickLineSpacingBar('questionLineSpacing', 'متن سؤالات')}
                          <RichWysiwygEditor
                            ref={promptTextareaRef}
                            dir="rtl"
                            value={draft.prompt}
                            onChange={(nextVal, meta) => {
                              recordFieldHistory('prompt', nextVal, Boolean(meta?.isTyping));
                              updateDraftLive((prev) => ({ ...prev, prompt: nextVal }));
                            }}
                            onUndo={() => stepFieldHistory('prompt', -1)}
                            onRedo={() => stepFieldHistory('prompt', 1)}
                            onFormatStateChange={(st) =>
                              setWysiwygFormatState((prev) =>
                                prev.prompt.bold === st.bold && prev.prompt.underline === st.underline
                                  ? prev
                                  : { ...prev, prompt: st }
                              )
                            }
                            matchingPreview={draft.matching ?? null}
                            onEditTableToken={(_raw, tblIdx) => {
                              const found = findInlineTablesInText(draft.prompt || '');
                              const hit = found[tblIdx];
                              if (hit) {
                                setTableModalTarget({
                                  field: 'prompt',
                                  editRange: { start: hit.startIndex, end: hit.endIndex },
                                  initialSpec: hit.spec,
                                });
                              }
                            }}
                            onEditMatching={() => setMatchingModalOpen(true)}
                            onDeleteMatching={() => {
                              updateDraftLive((prev) => ({
                                ...prev,
                                matching: undefined,
                                prompt: (prev.prompt || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                                codeBlock: (prev.codeBlock || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                                afterImagesText: (prev.afterImagesText || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                              }));
                              showToast('جدول وصل‌کردنی حذف شد.');
                            }}
                            minHeightClass="min-h-[84px] max-h-[240px]"
                            placeholder="متن سوال را وارد کنید... (از دکمه بولد/زیرخط یا Ctrl+B و Ctrl+U استفاده کنید؛ از $فرمول$ برای فرمول و ... برای جای خالی)"
                          />
                          {renderInlineTableChips(draft.prompt, 'prompt')}
                        </div>

                        {/* 2. Code / English Block */}
                        <div className="space-y-1.5">
                          <label className="block font-bold text-slate-800">
                            کد یا متن انگلیسی چپ‌چین (Courier New)
                          </label>
                          <div className="flex flex-wrap items-center gap-1 p-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => stepFieldHistory('codeBlock', -1)}
                              disabled={!canUndoField('codeBlock')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              title="بازگردانی تغییر قبلی (Ctrl+Z)"
                            >
                              <Undo2 className="w-3 h-3" />
                              <span>آندو</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => stepFieldHistory('codeBlock', 1)}
                              disabled={!canRedoField('codeBlock')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              title="تکرار تغییر بعدی (Ctrl+Y)"
                            >
                              <Redo2 className="w-3 h-3" />
                              <span>ردو</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => toggleWysiwygFormat('codeBlock', 'bold')}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-bold cursor-pointer transition-colors ${
                                wysiwygFormatState.codeBlock.bold
                                  ? 'bg-sky-700 text-white border-sky-800'
                                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                              }`}
                              title="بولد کردن یا عادی کردن متن انتخاب‌شده (Ctrl+B)"
                            >
                              <Bold className="w-3 h-3" />
                              <span>بولد</span>
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => toggleWysiwygFormat('codeBlock', 'underline')}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer transition-colors ${
                                wysiwygFormatState.codeBlock.underline
                                  ? 'bg-sky-700 text-white border-sky-800'
                                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                              }`}
                              title="زیرخط‌دار کردن یا برداشتن زیرخط (Ctrl+U)"
                            >
                              <Underline className="w-3 h-3" />
                              <span>زیرخط</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => appendListToField('codeBlock', 'ol_en')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                              title="درج لیست شمارشی ۴ موردی"
                            >
                              1. شمارشی
                            </button>
                            <button
                              type="button"
                              onClick={() => appendListToField('codeBlock', 'ul')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                              title="درج لیست نقطه‌ای ۴ موردی"
                            >
                              • نقطه‌ای
                            </button>
                            <button
                              type="button"
                              onClick={() => appendListToField('codeBlock', 'indent')}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                            >
                              فاصله (۴ فضا)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenFormulaModal('codeBlock')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[11px] font-bold text-sky-800 cursor-pointer"
                            >
                              <Sigma className="w-3 h-3" />
                              <span>فرمول</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setTableModalTarget({ field: 'codeBlock' })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-bold text-emerald-800 cursor-pointer"
                            >
                              <Table2 className="w-3 h-3" />
                              <span>جدول</span>
                            </button>
                          </div>
                          {renderQuickLineSpacingBar('codeLineSpacing', 'کد و متن انگلیسی')}
                          <RichWysiwygEditor
                            ref={codeTextareaRef}
                            dir="ltr"
                            value={draft.codeBlock}
                            onChange={(nextVal, meta) => {
                              recordFieldHistory('codeBlock', nextVal, Boolean(meta?.isTyping));
                              updateDraftLive((prev) => ({ ...prev, codeBlock: nextVal }));
                            }}
                            onUndo={() => stepFieldHistory('codeBlock', -1)}
                            onRedo={() => stepFieldHistory('codeBlock', 1)}
                            onFormatStateChange={(st) =>
                              setWysiwygFormatState((prev) =>
                                prev.codeBlock.bold === st.bold &&
                                prev.codeBlock.underline === st.underline
                                  ? prev
                                  : { ...prev, codeBlock: st }
                              )
                            }
                            matchingPreview={draft.matching ?? null}
                            onEditTableToken={(_raw, tblIdx) => {
                              const found = findInlineTablesInText(draft.codeBlock || '');
                              const hit = found[tblIdx];
                              if (hit) {
                                setTableModalTarget({
                                  field: 'codeBlock',
                                  editRange: { start: hit.startIndex, end: hit.endIndex },
                                  initialSpec: hit.spec,
                                });
                              }
                            }}
                            onEditMatching={() => setMatchingModalOpen(true)}
                            onDeleteMatching={() => {
                              updateDraftLive((prev) => ({
                                ...prev,
                                matching: undefined,
                                prompt: (prev.prompt || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                                codeBlock: (prev.codeBlock || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                                afterImagesText: (prev.afterImagesText || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                              }));
                              showToast('جدول وصل‌کردنی حذف شد.');
                            }}
                            placeholder="English passage, listening sentences, or source code..."
                            minHeightClass="min-h-[82px] max-h-[240px]"
                            className="font-courier text-left leading-5"
                          />
                          {renderInlineTableChips(draft.codeBlock, 'codeBlock')}
                        </div>

                        {/* 3. Question Type & Option Layout */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">نوع سوال</label>
                            <StyledSelect
                              ariaLabel="نوع سوال"
                              value={draft.optionStyle}
                              onChange={(val) =>
                                updateDraftLive((prev) => ({
                                  ...prev,
                                  optionStyle: val as OptionStyle,
                                }))
                              }
                              options={[
                                { value: 'abcd_fa', label: 'تستی فارسی (الف، ب، ج، د)' },
                                { value: 'abcd_en', label: 'تستی انگلیسی (a, b, c, d)' },
                                { value: 'tf_fa', label: 'صحیح / غلط (درست / نادرست)' },
                                { value: 'tf_en', label: 'True / False' },
                                { value: 'none', label: 'تشریحی / جای خالی (بدون گزینه)' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">چیدمان گزینه‌ها</label>
                            <StyledSelect
                              ariaLabel="چیدمان گزینه‌ها"
                              value={draft.optionLayout}
                              disabled={draft.optionStyle === 'none'}
                              onChange={(val) =>
                                updateDraftLive((prev) => ({
                                  ...prev,
                                  optionLayout: val as OptionLayout,
                                }))
                              }
                              options={[
                                { value: 'auto', label: 'خودکار (هوشمند)' },
                                { value: 'row', label: 'افقی در ۱ ردیف (۴ ستون)' },
                                { value: 'grid', label: 'جدولی ۲×۲' },
                                { value: 'stack', label: 'عمودی زیر هم (۱ ستون)' },
                              ]}
                            />
                          </div>
                        </div>

                        {/* 4. Options Inputs */}
                        {draft.optionStyle !== 'none' && (
                          <div className="space-y-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
                            {renderQuickLineSpacingBar('optionLineSpacing', 'گزینه‌ها')}
                            <div
                              className={`grid gap-2.5 ${
                                isTrueFalseStyle(draft.optionStyle)
                                  ? 'grid-cols-1 sm:grid-cols-2'
                                  : 'grid-cols-1 sm:grid-cols-2'
                              }`}
                            >
                              {(isTrueFalseStyle(draft.optionStyle) ? [0, 1] : [0, 1, 2, 3]).map(
                                (optIdx) => {
                                  const slotKey = `opt${optIdx}` as 'opt0' | 'opt1' | 'opt2' | 'opt3';
                                  const slotImg = optImages.find((im) => im.slot === slotKey);
                                  const lbl = isTrueFalseStyle(draft.optionStyle)
                                    ? letters[optIdx]
                                    : `گزینه ${toPersianDigits(optIdx + 1)} (${letters[optIdx] || ''})`;
                                  return (
                                    <div key={optIdx} className="space-y-1">
                                      <div className="flex items-center justify-between gap-1">
                                        <label className="font-bold text-slate-700 text-[11px]">
                                          {lbl}
                                        </label>
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setTableModalTarget({ field: 'option', optIdx })
                                            }
                                            className="px-1.5 py-0.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer"
                                            title="درج جدول در گزینه"
                                          >
                                            ⊞ جدول
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenFormulaModal('option', optIdx)}
                                            className="px-1.5 py-0.5 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10px] font-bold cursor-pointer"
                                            title="درج یا ویرایش فرمول در گزینه"
                                          >
                                            Σ
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setVisualTargetSlot(slotKey);
                                              setShapeModalOpen(true);
                                            }}
                                            className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-semibold cursor-pointer"
                                          >
                                            شکل
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setVisualTargetSlot(slotKey);
                                              setDiagramModalOpen(true);
                                            }}
                                            className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-semibold cursor-pointer"
                                          >
                                            نمودار
                                          </button>
                                        </div>
                                      </div>
                                      <input
                                        ref={(el) => {
                                          optionInputRefs.current[optIdx] = el;
                                        }}
                                        type="text"
                                        dir={
                                          draft.optionStyle === 'abcd_en' ||
                                          draft.optionStyle === 'tf_en' ||
                                          hasMathFormula(draft.options[optIdx] || '') ||
                                          /\\[A-Za-z]+|\^|_/.test(draft.options[optIdx] || '') ||
                                          isPrimarilyEnglish(draft.options[optIdx] || '')
                                            ? 'ltr'
                                            : 'auto'
                                        }
                                        value={draft.options[optIdx] || ''}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          updateDraftLive((prev) => {
                                            const nextOpts = [...prev.options] as [
                                              string,
                                              string,
                                              string,
                                              string,
                                            ];
                                            nextOpts[optIdx] = val;
                                            return { ...prev, options: nextOpts };
                                          });
                                        }}
                                        placeholder={`متن ${lbl}...`}
                                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                                      />
                                      {renderInlineTableChips(draft.options[optIdx], 'option', optIdx)}
                                      {slotImg && (
                                        <div className="flex items-center justify-between gap-2 p-1.5 rounded-md border border-slate-200 bg-white">
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <img
                                              src={slotImg.dataUrl}
                                              alt={slotImg.name}
                                              loading="lazy"
                                              decoding="async"
                                              className="w-9 h-9 object-contain rounded border border-slate-200 bg-slate-50 shrink-0"
                                            />
                                            <span className="text-[10.5px] text-slate-600 truncate">
                                              تصویر گزینه ({toPersianDigits(slotImg.width)}px)
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleRequestReplaceImage(
                                                  editingId || '__draft_new__',
                                                  slotImg.id
                                                )
                                              }
                                              className="px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10px] font-semibold cursor-pointer"
                                            >
                                              تغییر تصویر
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveDraftImage(slotImg.id)}
                                              className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                              title="حذف تصویر گزینه"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                }
                              )}
                            </div>
                          </div>
                        )}

                        {/* 5. Score, Blank Lines & Optional Row Label */}
                        <div className="grid grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">نمره سوال</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              value={toPersianDigits(draft.score)}
                              onChange={(e) =>
                                updateDraftLive((prev) => ({
                                  ...prev,
                                  score: toPersianDigits(e.target.value),
                                }))
                              }
                              className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-center font-bold text-slate-900 focus:outline-none focus:border-sky-700"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">
                              فضای پاسخ (خط)
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              dir="ltr"
                              value={toPersianDigits(draft.blankLines)}
                              onChange={(e) =>
                                updateDraftLive((prev) => ({
                                  ...prev,
                                  blankLines: parsePersianInt(e.target.value, 0, 0, 20),
                                }))
                              }
                              className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-center font-bold text-slate-900 focus:outline-none focus:border-sky-700"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">
                              برچسب ردیف
                            </label>
                            <input
                              type="text"
                              dir="auto"
                              value={draft.rowLabel || ''}
                              onChange={(e) =>
                                updateDraftLive((prev) => ({
                                  ...prev,
                                  rowLabel: e.target.value,
                                }))
                              }
                              placeholder="مثلاً: الف"
                              className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center font-bold text-slate-900 focus:outline-none focus:border-sky-700"
                            />
                          </div>
                        </div>

                        {/* 6. Question Images (Dropzone + Telegram Cropper + Library + Replace + Layout) */}
                        <div className="space-y-2 pt-2 border-t border-slate-200">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="font-bold text-slate-800">
                              تصاویر این سوال (حداکثر ۲۰۰KB — برش خودکار مثل تلگرام)
                            </label>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setLibraryTarget({
                                    mode: 'append',
                                    targetQuestionId: editingId || '__draft_new__',
                                    slot: 'question',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10.5px] font-bold cursor-pointer"
                              >
                                <FolderOpen className="w-3 h-3" />
                                <span>انتخاب از کتابخانه</span>
                              </button>
                              {mainImages.length >= 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUnifyDraftImageWidths(
                                      mainImages[0]?.width || uniformWidthValue
                                    )
                                  }
                                  className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] font-semibold cursor-pointer"
                                  title="همه تصاویر را هم‌عرض تصویر اول می‌کند"
                                >
                                  همسان‌سازی عرض همه
                                </button>
                              )}
                              <select
                                value={draft.imageLayout || 'row'}
                                onChange={(e) =>
                                  updateDraftLive((prev) => ({
                                    ...prev,
                                    imageLayout: e.target.value as QuestionImageLayout,
                                  }))
                                }
                                className="border border-slate-300 rounded px-2 py-1 text-[11px] bg-white text-slate-800"
                              >
                                <option value="row">کنار هم (افقی)</option>
                                <option value="stack">زیر هم (عمودی)</option>
                                <option value="free">چیدمان آزاد (درگ روی برگه)</option>
                              </select>
                            </div>
                          </div>

                          <input
                            ref={imageFileInputRef}
                            type="file"
                            multiple
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files && e.target.files.length > 0) {
                                void handleAddDraftImages(e.target.files);
                              }
                              e.target.value = '';
                            }}
                          />
                          <div
                            onClick={() =>
                              setLibraryTarget({
                                mode: 'append',
                                targetQuestionId: editingId || '__draft_new__',
                                slot: 'question',
                              })
                            }
                            onDragOver={(e) => {
                              e.preventDefault();
                              setIsDropzoneHover(true);
                            }}
                            onDragLeave={() => setIsDropzoneHover(false)}
                            onDrop={(e) => {
                              e.preventDefault();
                              setIsDropzoneHover(false);
                              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                void handleAddDraftImages(e.dataTransfer.files);
                              }
                            }}
                            className={`border-2 border-dashed rounded-lg p-3 text-center text-[11.5px] cursor-pointer transition-colors ${
                              isDropzoneHover
                                ? 'border-sky-600 bg-sky-50 text-sky-900'
                                : 'border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 text-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-center gap-1.5 font-semibold">
                              <Upload className="w-3.5 h-3.5 text-sky-700" />
                              <span>
                                کلیک برای انتخاب از کتابخانه تصاویر یا آپلود از دستگاه — یا عکس را اینجا رها کنید
                              </span>
                            </div>
                          </div>

                          {imageError && (
                            <div className="p-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold">
                              {imageError}
                            </div>
                          )}

                          {mainImages.length > 0 && (
                            <div className="space-y-2">
                              {mainImages.map((img, idx) => {
                                const isPlaceholder = isPlaceholderImageDataUrl(img.dataUrl);
                                return (
                                  <div
                                    key={img.id}
                                    className={`p-2 rounded-lg border space-y-2 ${
                                      isPlaceholder
                                        ? 'border-amber-300 bg-amber-50/60'
                                        : 'border-slate-200 bg-slate-50/60'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <img
                                          src={img.dataUrl}
                                          alt={img.name}
                                          loading="lazy"
                                          decoding="async"
                                          className="w-11 h-11 object-contain rounded border border-slate-200 bg-white shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-bold text-slate-800 truncate max-w-[160px]">
                                            {img.name || `تصویر ${toPersianDigits(idx + 1)}`}
                                          </div>
                                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                                            <span>{formatKbPersian(img.sizeBytes || 0)}</span>
                                            {isPlaceholder && (
                                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 font-bold">
                                                تصویر پیش‌فرض JSON
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRequestReplaceImage(
                                              editingId || '__draft_new__',
                                              img.id
                                            )
                                          }
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white text-[10.5px] font-bold cursor-pointer"
                                          title="تغییر / جایگزینی این تصویر"
                                        >
                                          <RefreshCw className="w-3 h-3" />
                                          <span>تغییر تصویر</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setCropQueue((prev) => [
                                              ...prev,
                                              {
                                                source: img.dataUrl,
                                                sourceName: img.name || 'image.png',
                                                mode: 'replace',
                                                targetQuestionId: editingId || '__draft_new__',
                                                replaceImageId: img.id,
                                                slot: img.slot || 'question',
                                              },
                                            ])
                                          }
                                          className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] font-semibold cursor-pointer"
                                          title="برش / ویرایش تصویر"
                                        >
                                          <Scissors className="w-3 h-3" />
                                          <span>برش</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() => handleMoveDraftImage(idx, -1)}
                                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                                          title="بالا"
                                        >
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === mainImages.length - 1}
                                          onClick={() => handleMoveDraftImage(idx, 1)}
                                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                                          title="پایین"
                                        >
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveDraftImage(img.id)}
                                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                          title="حذف تصویر"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-center">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10.5px] text-slate-600 shrink-0">
                                          عرض ({toPersianDigits(img.width || 140)}px):
                                        </span>
                                        <input
                                          type="range"
                                          min={40}
                                          max={540}
                                          step={5}
                                          value={img.width || 140}
                                          onChange={(e) =>
                                            handleUpdateDraftImage(img.id, {
                                              width: Number(e.target.value),
                                            })
                                          }
                                          className="flex-1 accent-sky-700"
                                        />
                                      </div>
                                      <div className="flex items-center gap-1">
                                        {(
                                          [
                                            { id: 'right', lbl: 'راست' },
                                            { id: 'center', lbl: 'وسط' },
                                            { id: 'left', lbl: 'چپ' },
                                          ] as const
                                        ).map((al) => (
                                          <button
                                            key={al.id}
                                            type="button"
                                            onClick={() =>
                                              handleUpdateDraftImage(img.id, { align: al.id })
                                            }
                                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border cursor-pointer ${
                                              img.align === al.id
                                                ? 'bg-sky-700 text-white border-sky-700'
                                                : 'bg-white text-slate-700 border-slate-300'
                                            }`}
                                          >
                                            {al.lbl}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <input
                                        type="text"
                                        dir={
                                          img.captionAlign === 'left'
                                            ? 'ltr'
                                            : img.captionAlign === 'right'
                                              ? 'rtl'
                                              : isPrimarilyEnglish(img.caption || '')
                                                ? 'ltr'
                                                : 'auto'
                                        }
                                        value={img.caption || ''}
                                        onChange={(e) =>
                                          handleUpdateDraftImage(img.id, { caption: e.target.value })
                                        }
                                        placeholder="زیرنویس تصویر (مثلاً: 1. .......... یا متن انگلیسی)"
                                        className="flex-1 min-w-[140px] border border-slate-300 rounded px-2 py-1 text-[11px] bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                                      />
                                      <div
                                        className="flex items-center gap-0.5 shrink-0"
                                        title="چیدمان زیرنویس (در چپ‌چین، ارقام انگلیسی می‌شوند)"
                                      >
                                        {(
                                          [
                                            { id: 'auto', lbl: 'خودکار' },
                                            { id: 'right', lbl: 'راست' },
                                            { id: 'center', lbl: 'وسط' },
                                            { id: 'left', lbl: 'چپ' },
                                          ] as const
                                        ).map((cal) => {
                                          const activeCal = (img.captionAlign || 'auto') === cal.id;
                                          return (
                                            <button
                                              key={cal.id}
                                              type="button"
                                              onClick={() =>
                                                handleUpdateDraftImage(img.id, {
                                                  captionAlign: cal.id,
                                                })
                                              }
                                              className={`px-1.5 py-1 rounded text-[10px] font-semibold border cursor-pointer ${
                                                activeCal
                                                  ? 'bg-sky-700 text-white border-sky-700'
                                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                              }`}
                                            >
                                              {cal.lbl}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleApplyDraftCaptions('numbered')}
                                        className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[10px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                                        title="زیرنویس شماره‌دار خودکار برای همه تصاویر"
                                      >
                                        ۱. ....
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleApplyDraftCaptions('blank')}
                                        className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[10px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                                        title="زیرنویس نقطه‌چین برای همه تصاویر"
                                      >
                                        ....
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* 7. Text After / Beside Images */}
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="font-bold text-slate-800">
                              متن پایین / روبروی تصاویر (اختیاری)
                            </label>
                            <div className="flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => stepFieldHistory('afterImagesText', -1)}
                                disabled={!canUndoField('afterImagesText')}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                title="آندو (Ctrl+Z)"
                              >
                                <Undo2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => stepFieldHistory('afterImagesText', 1)}
                                disabled={!canRedoField('afterImagesText')}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                title="ردو (Ctrl+Y)"
                              >
                                <Redo2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => toggleWysiwygFormat('afterImagesText', 'bold')}
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer ${
                                  wysiwygFormatState.afterImagesText.bold
                                    ? 'bg-sky-700 text-white border-sky-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                                }`}
                                title="بولد / عادی (Ctrl+B)"
                              >
                                <Bold className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => toggleWysiwygFormat('afterImagesText', 'underline')}
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer ${
                                  wysiwygFormatState.afterImagesText.underline
                                    ? 'bg-sky-700 text-white border-sky-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                                }`}
                                title="زیرخط (Ctrl+U)"
                              >
                                <Underline className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => appendListToField('afterImagesText', 'ol_fa')}
                                className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer"
                                title="لیست شمارشی ۴ موردی"
                              >
                                ۱.
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => appendListToField('afterImagesText', 'ul')}
                                className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer"
                                title="لیست نقطه‌ای ۴ موردی"
                              >
                                •
                              </button>
                              <button
                                type="button"
                                onClick={() => setTableModalTarget({ field: 'afterImagesText' })}
                                className="px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10.5px] font-bold cursor-pointer"
                              >
                                ⊞ جدول
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenFormulaModal('afterImagesText')}
                                className="px-2 py-0.5 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10.5px] font-bold cursor-pointer"
                              >
                                Σ فرمول
                              </button>
                              <select
                                value={draft.afterImagesPosition || 'below'}
                                onChange={(e) =>
                                  updateDraftLive((prev) => ({
                                    ...prev,
                                    afterImagesPosition: e.target.value as AfterImagesPosition,
                                  }))
                                }
                                className="border border-slate-300 rounded px-2 py-0.5 text-[11px] bg-white text-slate-800"
                              >
                                <option value="below">پایین تصاویر</option>
                                <option value="beside">روبروی تصاویر (حالت عمودی)</option>
                              </select>
                            </div>
                          </div>
                          <RichWysiwygEditor
                            ref={afterTextRef}
                            dir="auto"
                            value={draft.afterImagesText || ''}
                            onChange={(nextVal, meta) => {
                              recordFieldHistory('afterImagesText', nextVal, Boolean(meta?.isTyping));
                              updateDraftLive((prev) => ({
                                ...prev,
                                afterImagesText: nextVal,
                              }));
                            }}
                            onUndo={() => stepFieldHistory('afterImagesText', -1)}
                            onRedo={() => stepFieldHistory('afterImagesText', 1)}
                            onFormatStateChange={(st) =>
                              setWysiwygFormatState((prev) =>
                                prev.afterImagesText.bold === st.bold &&
                                prev.afterImagesText.underline === st.underline
                                  ? prev
                                  : { ...prev, afterImagesText: st }
                              )
                            }
                            matchingPreview={draft.matching ?? null}
                            onEditTableToken={(_raw, tblIdx) => {
                              const found = findInlineTablesInText(draft.afterImagesText || '');
                              const hit = found[tblIdx];
                              if (hit) {
                                setTableModalTarget({
                                  field: 'afterImagesText',
                                  editRange: { start: hit.startIndex, end: hit.endIndex },
                                  initialSpec: hit.spec,
                                });
                              }
                            }}
                            onEditMatching={() => setMatchingModalOpen(true)}
                            onDeleteMatching={() => {
                              updateDraftLive((prev) => ({
                                ...prev,
                                matching: undefined,
                                prompt: (prev.prompt || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                                codeBlock: (prev.codeBlock || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                                afterImagesText: (prev.afterImagesText || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
                              }));
                              showToast('جدول وصل‌کردنی حذف شد.');
                            }}
                            minHeightClass="min-h-[60px] max-h-[180px]"
                            placeholder="A: Hurting the animals is bad work."
                          />
                          {renderInlineTableChips(draft.afterImagesText, 'afterImagesText')}
                        </div>

                        {/* Legacy structured tables (shown ONLY when existing question already carries legacy tables) */}
                        {(draft.tables ?? []).length > 0 && (
                          <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2">
                            <div className="font-bold text-slate-800 text-[11.5px]">
                              جداول ثبت‌شده این سوال
                            </div>
                            <div className="space-y-2">
                              {(draft.tables ?? []).map((tbl, tIdx) => (
                                <div
                                  key={tbl.id}
                                  className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="font-bold text-slate-800 text-[11.5px]">
                                      جدول {toPersianDigits(tIdx + 1)} ({toPersianDigits(tbl.cells.length)}×
                                      {toPersianDigits(tbl.cells[0]?.length || tbl.cols)})
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTableModalTarget({
                                            field: 'structuredTable',
                                            tableId: tbl.id,
                                            initialSpec: {
                                              rows: tbl.cells.length || tbl.rows,
                                              cols: tbl.cells[0]?.length || tbl.cols,
                                              widthPercent:
                                                tbl.widthPercent === 75 || tbl.widthPercent === 50
                                                  ? tbl.widthPercent
                                                  : 100,
                                              align: tbl.align || 'center',
                                              headerRow: tbl.headerRow !== false,
                                              direction: tbl.direction || 'rtl',
                                              outerBorder: tbl.outerBorder !== false,
                                              innerBorder: tbl.innerBorder !== false,
                                              cells: tbl.cells.map((r) => [...r]),
                                            },
                                          })
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[10.5px] font-bold cursor-pointer"
                                      >
                                        <Sigma className="w-3 h-3" />
                                        <span>ویرایش فرمول/تصویر سلول‌ها</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleResizeDraftTable(tbl.id, 1, 0)}
                                        className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold cursor-pointer"
                                      >
                                        +سطر
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleResizeDraftTable(tbl.id, -1, 0)}
                                        className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold cursor-pointer"
                                      >
                                        −سطر
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleResizeDraftTable(tbl.id, 0, 1)}
                                        className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold cursor-pointer"
                                      >
                                        +ستون
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleResizeDraftTable(tbl.id, 0, -1)}
                                        className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold cursor-pointer"
                                      >
                                        −ستون
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveDraftTable(tbl.id)}
                                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                        title="حذف جدول"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                                    <select
                                      value={tbl.widthPercent || 100}
                                      onChange={(e) =>
                                        handleUpdateDraftTableMeta(tbl.id, {
                                          widthPercent: Number(e.target.value),
                                        })
                                      }
                                      className="border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                                    >
                                      <option value={100}>عرض ۱۰۰٪</option>
                                      <option value={75}>۷۵٪</option>
                                      <option value={50}>۵۰٪</option>
                                      <option value={35}>۳۵٪</option>
                                    </select>
                                    <select
                                      value={tbl.align || 'center'}
                                      onChange={(e) =>
                                        handleUpdateDraftTableMeta(tbl.id, {
                                          align: e.target.value as 'right' | 'center' | 'left',
                                        })
                                      }
                                      className="border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                                    >
                                      <option value="center">وسط‌چین</option>
                                      <option value="right">راست‌چین</option>
                                      <option value="left">چپ‌چین</option>
                                    </select>
                                    <select
                                      value={tbl.direction || 'rtl'}
                                      onChange={(e) =>
                                        handleUpdateDraftTableMeta(tbl.id, {
                                          direction: e.target.value as 'rtl' | 'ltr',
                                        })
                                      }
                                      className="border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                                    >
                                      <option value="rtl">راست به چپ (RTL)</option>
                                      <option value="ltr">چپ به راست (LTR)</option>
                                    </select>
                                    <label className="inline-flex items-center gap-1 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={tbl.headerRow !== false}
                                        onChange={(e) =>
                                          handleUpdateDraftTableMeta(tbl.id, {
                                            headerRow: e.target.checked,
                                          })
                                        }
                                        className="accent-sky-700"
                                      />
                                      <span>سرستون</span>
                                    </label>
                                    <label className="inline-flex items-center gap-1 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={tbl.outerBorder !== false}
                                        onChange={(e) =>
                                          handleUpdateDraftTableMeta(tbl.id, {
                                            outerBorder: e.target.checked,
                                          })
                                        }
                                        className="accent-sky-700"
                                      />
                                      <span>بردر خارجی</span>
                                    </label>
                                    <label className="inline-flex items-center gap-1 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={tbl.innerBorder !== false}
                                        onChange={(e) =>
                                          handleUpdateDraftTableMeta(tbl.id, {
                                            innerBorder: e.target.checked,
                                          })
                                        }
                                        className="accent-sky-700"
                                      />
                                      <span>بردر داخلی</span>
                                    </label>
                                  </div>

                                  <div className="overflow-x-auto">
                                    <table
                                      dir={tbl.direction || 'rtl'}
                                      className="w-full border-collapse text-[11px]"
                                    >
                                      <tbody>
                                        {tbl.cells.map((row, rIdx) => (
                                          <tr key={rIdx}>
                                            {row.map((cell, cIdx) => (
                                              <td key={cIdx} className="border border-slate-200 p-0.5">
                                                <input
                                                  type="text"
                                                  dir="auto"
                                                  value={cell}
                                                  onChange={(e) =>
                                                    handleUpdateQuestionTableCell(
                                                      editingId || '__draft_new__',
                                                      tbl.id,
                                                      rIdx,
                                                      cIdx,
                                                      e.target.value
                                                    )
                                                  }
                                                  className={`w-full px-1.5 py-1 text-[11px] bg-white focus:outline-none focus:bg-sky-50 ${
                                                    tbl.headerRow && rIdx === 0
                                                      ? 'font-bold text-slate-900'
                                                      : 'text-slate-800'
                                                  }`}
                                                />
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* 10. Question Answer Key Section */}
                        <div className="pt-2.5 border-t border-slate-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>پاسخ صحیح این سوال (پاسخ‌نامه)</span>
                            </span>
                            {draft.optionStyle === 'none' && (
                              <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchDraftAnswer({
                                      kind: 'blanks',
                                      blankAnswers: ensureBlankSlots(draftAsQ),
                                    })
                                  }
                                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                                    draftKind === 'blanks'
                                      ? 'bg-white text-slate-900 shadow-xs'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  جای خالی
                                </button>
                                <button
                                  type="button"
                                  onClick={() => patchDraftAnswer({ kind: 'descriptive' })}
                                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                                    draftKind === 'descriptive'
                                      ? 'bg-white text-slate-900 shadow-xs'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  تشریحی
                                </button>
                              </div>
                            )}
                          </div>

                          {draftKind === 'mcq' && (
                            <div className="space-y-2">
                              <div
                                className={`grid gap-2 ${
                                  isTrueFalseStyle(draft.optionStyle) ? 'grid-cols-2' : 'grid-cols-4'
                                }`}
                              >
                                {letters.map((ltr, optIdx) => {
                                  const active = draft.answer?.correctOption === optIdx;
                                  return (
                                    <button
                                      key={ltr}
                                      type="button"
                                      onClick={() =>
                                        patchDraftAnswer({
                                          kind: 'mcq',
                                          correctOption: active ? null : optIdx,
                                        })
                                      }
                                      className={`py-1.5 px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-emerald-600 text-white border-emerald-700'
                                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-sky-600'
                                      }`}
                                    >
                                      {isTrueFalseStyle(draft.optionStyle) ? ltr : `گزینه ${ltr}`}
                                    </button>
                                  );
                                })}
                              </div>
                              <input
                                type="text"
                                value={draft.answer?.answerNote || ''}
                                onChange={(e) => patchDraftAnswer({ answerNote: e.target.value })}
                                placeholder="توضیح کوتاه پاسخ برای پاسخ‌نامه تشریحی (اختیاری)..."
                                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-sky-700"
                              />
                            </div>
                          )}

                          {draftKind === 'blanks' && (
                            <div className="space-y-2">
                              {detectedBlanks > 0 && (
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span>
                                    {toPersianDigits(detectedBlanks)} جای خالی در متن سوال تشخیص داده شد
                                  </span>
                                  {detectedBlanks !== blankSlots.length && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        patchDraftAnswer({
                                          kind: 'blanks',
                                          blankAnswers: Array.from(
                                            { length: detectedBlanks },
                                            (_, i) => blankSlots[i] || ''
                                          ),
                                        })
                                      }
                                      className="text-sky-700 font-bold hover:underline cursor-pointer"
                                    >
                                      همگام‌سازی ({toPersianDigits(detectedBlanks)} مورد)
                                    </button>
                                  )}
                                </div>
                              )}
                              {blankSlots.map((val, bi) => (
                                <div key={bi} className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-600 shrink-0 min-w-[68px]">
                                    جای خالی {toPersianDigits(bi + 1)}:
                                  </span>
                                  <input
                                    type="text"
                                    dir={isPrimarilyEnglish(val) ? 'ltr' : 'auto'}
                                    value={val}
                                    onChange={(e) => {
                                      const next = [...blankSlots];
                                      next[bi] = e.target.value;
                                      patchDraftAnswer({ kind: 'blanks', blankAnswers: next });
                                    }}
                                    placeholder={`جواب جای خالی ${toPersianDigits(bi + 1)}...`}
                                    className="flex-1 min-w-0 border border-slate-300 rounded-md px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:border-sky-700"
                                  />
                                  {blankSlots.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        patchDraftAnswer({
                                          kind: 'blanks',
                                          blankAnswers: blankSlots.filter((_, i) => i !== bi),
                                        })
                                      }
                                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                      title="حذف جای خالی"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  patchDraftAnswer({
                                    kind: 'blanks',
                                    blankAnswers: [...blankSlots, ''],
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>افزودن جای خالی دیگر</span>
                              </button>
                            </div>
                          )}

                          {draftKind === 'descriptive' && (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => stepFieldHistory('answerText', -1)}
                                  disabled={!canUndoField('answerText')}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="آندو (Ctrl+Z)"
                                >
                                  <Undo2 className="w-3 h-3" />
                                  <span>آندو</span>
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => stepFieldHistory('answerText', 1)}
                                  disabled={!canRedoField('answerText')}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="ردو (Ctrl+Y)"
                                >
                                  <Redo2 className="w-3 h-3" />
                                  <span>ردو</span>
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => toggleWysiwygFormat('answerText', 'bold')}
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer ${
                                    wysiwygFormatState.answerText.bold
                                      ? 'bg-sky-700 text-white border-sky-800'
                                      : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                                  }`}
                                  title="بولد / عادی (Ctrl+B)"
                                >
                                  <Bold className="w-3 h-3" />
                                  <span>بولد</span>
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => toggleWysiwygFormat('answerText', 'underline')}
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer ${
                                    wysiwygFormatState.answerText.underline
                                      ? 'bg-sky-700 text-white border-sky-800'
                                      : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                                  }`}
                                  title="زیرخط (Ctrl+U)"
                                >
                                  <Underline className="w-3 h-3" />
                                  <span>زیرخط</span>
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => appendListToField('answerText', 'ol_fa')}
                                  className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer"
                                  title="لیست شمارشی ۴ موردی"
                                >
                                  ۱.
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => appendListToField('answerText', 'ul')}
                                  className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-800 cursor-pointer"
                                  title="لیست نقطه‌ای ۴ موردی"
                                >
                                  •
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenFormulaModal('answerText')}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10.5px] font-bold cursor-pointer"
                                >
                                  <Sigma className="w-3 h-3" />
                                  <span>فرمول</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTableModalTarget({ field: 'answerText' })}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10.5px] font-bold cursor-pointer"
                                >
                                  <Table2 className="w-3 h-3" />
                                  <span>جدول</span>
                                </button>
                              </div>
                              <RichWysiwygEditor
                                ref={answerTextRef}
                                dir="auto"
                                value={draft.answer?.answerText || ''}
                                onChange={(nextVal, meta) => {
                                  recordFieldHistory('answerText', nextVal, Boolean(meta?.isTyping));
                                  patchDraftAnswer({
                                    kind: 'descriptive',
                                    answerText: nextVal,
                                  });
                                }}
                                onUndo={() => stepFieldHistory('answerText', -1)}
                                onRedo={() => stepFieldHistory('answerText', 1)}
                                onFormatStateChange={(st) =>
                                  setWysiwygFormatState((prev) =>
                                    prev.answerText.bold === st.bold &&
                                    prev.answerText.underline === st.underline
                                      ? prev
                                      : { ...prev, answerText: st }
                                  )
                                }
                                onEditTableToken={(_raw, tblIdx) => {
                                  const found = findInlineTablesInText(draft.answer?.answerText || '');
                                  const hit = found[tblIdx];
                                  if (hit) {
                                    setTableModalTarget({
                                      field: 'answerText',
                                      editRange: { start: hit.startIndex, end: hit.endIndex },
                                      initialSpec: hit.spec,
                                    });
                                  }
                                }}
                                minHeightClass="min-h-[60px] max-h-[180px]"
                                placeholder="پاسخ تشریحی صحیح برای نمایش در پاسخ‌نامه..."
                              />
                              {renderInlineTableChips(draft.answer?.answerText, 'answerText')}
                            </div>
                          )}
                        </div>

                        {/* 11. Form Submit / Cancel */}
                        <div className="flex items-center gap-2 pt-2">
                          <button
                            type="submit"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>
                              {editingId ? 'ذخیره تغییرات سوال' : '+ افزودن سوال به آزمون'}
                            </span>
                          </button>
                          {editingId && (
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              انصراف
                            </button>
                          )}
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Collapsible Questions List + Quick Score Panel (Closed by Default) */}
                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden [overflow-anchor:none]">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setQuestionsDrawerOpen((v) => !v)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setQuestionsDrawerOpen((v) => !v);
                        }
                      }}
                      className={`px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-100/70 transition-colors flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none ${
                        questionsDrawerOpen || (quickScoreOpen && questions.length > 0)
                          ? 'border-b border-slate-200'
                          : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white border border-slate-200 text-slate-600">
                          {questionsDrawerOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 font-mono-num">
                          فهرست سوالات آزمون ({toPersianDigits(questions.length)} سوال ·{' '}
                          {toPersianDigits(computeTotalScore(questions))} نمره)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {questions.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setQuickScoreOpen((v) => !v);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                              quickScoreOpen
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                            }`}
                            title="ویرایش سریع بارم همه سوالات"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            <span>ویرایش سریع نمره‌ها</span>
                          </button>
                        )}
                        <span className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
                          {questionsDrawerOpen ? 'بستن فهرست' : 'مشاهده فهرست'}
                        </span>
                      </div>
                    </div>

                    {quickScoreOpen && questions.length > 0 && (
                      <div className="p-2.5 border-b border-slate-200 bg-emerald-50/40">
                        <QuickScoreEditorPanel
                          questions={questions}
                          onChangeScore={handleQuickScoreChange}
                          onBulkUpdateScores={handleBulkScoreUpdate}
                          onClose={() => setQuickScoreOpen(false)}
                        />
                      </div>
                    )}

                    {questionsDrawerOpen && (
                      <>
                        {questions.length === 0 ? (
                          <div className="text-xs text-slate-500 py-8 px-4 text-center">
                            هنوز سوالی اضافه نشده است. از فرم بالا، «بانک سوالات» یا «ورود دسته‌ای» اضافه کنید.
                          </div>
                        ) : (
                          <div
                            className={
                              workspaceLayout === 'stacked'
                                ? 'divide-y divide-slate-100 max-h-[680px] overflow-y-auto'
                                : 'divide-y divide-slate-100'
                            }
                          >
                        {questions.map((q, idx) => {
                          const isDragging = draggedIndex === idx;
                          const isDropBefore =
                            dropTarget?.index === idx && dropTarget.position === 'before';
                          const isDropAfter =
                            dropTarget?.index === idx && dropTarget.position === 'after';
                          const isActive = editingId === q.id || selectedQuestionId === q.id;
                          const qSummary =
                            q.prompt ||
                            q.codeBlock ||
                            ((q.images ?? []).length > 0 ? '(سوال تصویری)' : '(سوال خالی)');

                          return (
                            <div
                              key={q.id}
                              draggable
                              onDragStart={(e) => handleDragStartQuestion(e, idx)}
                              onDragOver={(e) => handleDragOverQuestion(e, idx)}
                              onDrop={(e) => handleDropQuestion(e, idx)}
                              onDragEnd={handleDragEndQuestion}
                              className={`group relative px-3 py-2.5 text-xs flex items-start justify-between gap-1.5 transition-colors select-none ${
                                isDragging
                                  ? 'opacity-45 bg-sky-50/60'
                                  : isActive
                                    ? 'bg-sky-50/80 border-r-[3px] border-r-sky-700'
                                    : 'bg-white hover:bg-slate-50/80 border-r-[3px] border-r-transparent'
                              }`}
                            >
                              {isDropBefore && (
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -top-0.5 inset-x-0 h-1 bg-sky-600 rounded-full z-10"
                                />
                              )}
                              {isDropAfter && (
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -bottom-0.5 inset-x-0 h-1 bg-sky-600 rounded-full z-10"
                                />
                              )}

                              <div
                                title="برای جابه‌جایی بکشید و رها کنید"
                                className="mt-0.5 text-slate-300 group-hover:text-slate-500 cursor-grab active:cursor-grabbing shrink-0"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </div>

                              <button
                                type="button"
                                onClick={() => handleEditQuestion(q)}
                                className="flex-1 text-right space-y-1 min-w-0 cursor-pointer"
                              >
                                <div
                                  className={`font-bold text-[12px] leading-5 line-clamp-1 ${
                                    isActive ? 'text-sky-950' : 'text-slate-800'
                                  }`}
                                >
                                  {toPersianDigits(idx + 1)}. {qSummary}
                                </div>
                                <div className="text-[10.5px] text-slate-500 flex items-center gap-1.5 flex-wrap font-mono-num">
                                  <span>{getQuestionCategoryLabel(classifyQuestionCategory(q))}</span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className="inline-flex items-center gap-1"
                                    onClick={(e) => e.stopPropagation()}
                                    onMouseDown={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      dir="ltr"
                                      value={q.score}
                                      onChange={(e) => handleQuickScoreChange(q.id, e.target.value)}
                                      onClick={(e) => e.stopPropagation()}
                                      aria-label={`نمره سوال ${idx + 1}`}
                                      title="ویرایش سریع نمره"
                                      className="w-10 px-1 py-0 text-center font-bold text-slate-700 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-sky-600 rounded text-[10.5px] focus:outline-none"
                                    />
                                    <span>نمره</span>
                                  </span>
                                  {(q.images ?? []).length > 0 && (
                                    <span className="text-slate-500">
                                      · {toPersianDigits((q.images ?? []).length)} تصویر
                                    </span>
                                  )}
                                  {hasQuestionAnswer(q) && (
                                    <span className="text-emerald-700 font-semibold">
                                      ·{' '}
                                      {q.optionStyle !== 'none' &&
                                      typeof q.answer?.correctOption === 'number'
                                        ? getOptionLetter(q.optionStyle, q.answer.correctOption)
                                        : 'کلید'}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => handleMoveQuestion(idx, -1)}
                                  disabled={idx === 0}
                                  title="انتقال به بالا"
                                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => handleMoveQuestion(idx, 1)}
                                  disabled={idx === questions.length - 1}
                                  title="انتقال به پایین"
                                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => handleDuplicateQuestion(q)}
                                  title="تکثیر سوال"
                                  className="p-1 text-slate-400 hover:text-sky-700 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() =>
                                    setConfirmAction({
                                      title: `حذف سوال شماره ${toPersianDigits(idx + 1)}؟`,
                                      description:
                                        'این سوال به همراه گزینه‌ها، تصاویر و پاسخ ثبت‌شده از آزمون فعلی حذف خواهد شد.',
                                      confirmLabel: 'حذف سوال',
                                      onConfirm: () => handleDeleteQuestion(q.id),
                                    })
                                  }
                                  title="حذف سوال"
                                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {editorTab === 'bank' && (
              <div className="animate-tab-slide space-y-3.5 text-xs">
                {/* Saved Templates + Questions Presets Panel */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/45 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-extrabold text-emerald-950 text-[12px]">
                      <Save className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>قالب‌ها و مجموعه‌سوالات ذخیره‌شده من</span>
                    </div>
                    <span className="text-[10.5px] font-bold text-emerald-800 bg-white border border-emerald-200 rounded-md px-1.5 py-0.5 font-mono-num">
                      {toPersianDigits(bankPresets.length)} مورد
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-5">
                    قالب سربرگ و سوالات اضافه‌شده فعلی را ذخیره کنید تا در مراجعه‌های بعدی بدون نیاز به چیدن دوباره، با یک کلیک اعمال شوند.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={bankPresetName}
                      onChange={(e) => setBankPresetName(e.target.value)}
                      placeholder="نام قالب یا بسته (مثلاً: نوبت اول دهم + قالب رسمی)..."
                      className="flex-1 min-w-0 border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      disabled={bankPresetSaving}
                      onClick={() => void handleSaveBankPreset()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {bankPresetSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>ذخیره فعلی</span>
                    </button>
                  </div>

                  {bankPresetsLoading ? (
                    <div className="text-[11px] text-slate-500 py-1.5 flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>در حال بارگذاری قالب‌های ذخیره‌شده...</span>
                    </div>
                  ) : bankPresets.length > 0 ? (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pl-0.5">
                      {bankPresets.map((preset) => (
                        <div
                          key={preset.id}
                          className="rounded-lg bg-white border border-emerald-200/80 p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 truncate">
                              {formatPersianTitleDigits(preset.name)}
                            </span>
                            <span className="text-[10.5px] font-mono-num text-slate-500 shrink-0">
                              {toPersianDigits(preset.questionCount ?? preset.questions?.length ?? 0)} سوال
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleApplyBankPreset(preset, 'all')}
                              className="px-2 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-bold cursor-pointer"
                            >
                              اعمال قالب و سوالات
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplyBankPreset(preset, 'header_only')}
                              className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold cursor-pointer"
                            >
                              فقط سربرگ
                            </button>
                            <button
                              type="button"
                              disabled={bankPresetBusyId === preset.id}
                              onClick={() => void handleUpdateBankPreset(preset)}
                              title="بروزرسانی این قالب با سربرگ و سوالات فعلی"
                              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[10.5px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>بروزرسانی</span>
                            </button>
                            <button
                              type="button"
                              disabled={bankPresetBusyId === preset.id}
                              onClick={() =>
                                setConfirmAction({
                                  title: `حذف قالب «${preset.name}»؟`,
                                  description:
                                    'این قالب و مجموعه سوالات ذخیره‌شده از لیست شما حذف خواهد شد (آزمون فعلی شما تغییری نمی‌کند).',
                                  confirmLabel: 'حذف قالب',
                                  onConfirm: () => handleDeleteBankPreset(preset.id),
                                })
                              }
                              className="p-1 rounded-md text-red-600 hover:bg-red-50 mr-auto cursor-pointer disabled:opacity-50"
                              title="حذف قالب ذخیره‌شده"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Search & Classification Filter for Reference Exams + Select Specific Source Exam */}
                <div className="space-y-2.5">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700">
                        جستجو و فیلتر آزمون‌های مرجع ({toPersianDigits(filteredBankSources.length)} آزمون)
                      </span>
                      {(bankSourceSearch || bankGradeFilter || bankTermFilter || bankTrackFilter) && (
                        <button
                          type="button"
                          onClick={() => {
                            setBankSourceSearch('');
                            setBankGradeFilter('');
                            setBankTermFilter('');
                            setBankTrackFilter('');
                          }}
                          className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                        >
                          پاک‌کردن فیلترها
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                      <input
                        type="text"
                        value={bankSourceSearch}
                        onChange={(e) => setBankSourceSearch(e.target.value)}
                        placeholder="جستجوی نام آزمون مرجع..."
                        className="w-full border border-slate-300 rounded-md pr-8 pl-2.5 py-1.5 text-xs bg-white text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <StyledSelect
                        ariaLabel="فیلتر مقطع در بانک سوالات"
                        value={bankGradeFilter}
                        onChange={setBankGradeFilter}
                        options={[
                          { value: '', label: 'همه مقاطع' },
                          ...EXAM_GRADE_OPTIONS.map((g) => ({ value: g, label: `پایه ${g}` })),
                        ]}
                        className="w-full text-[11px] bg-white"
                      />
                      <StyledSelect
                        ariaLabel="فیلتر نوع آزمون در بانک سوالات"
                        value={bankTermFilter}
                        onChange={setBankTermFilter}
                        options={[
                          { value: '', label: 'همه انواع' },
                          ...EXAM_TERM_OPTIONS.map((t) => ({ value: t, label: t })),
                        ]}
                        className="w-full text-[11px] bg-white"
                      />
                      <StyledSelect
                        ariaLabel="فیلتر دوره یا رشته در بانک سوالات"
                        value={bankTrackFilter}
                        onChange={setBankTrackFilter}
                        options={[
                          { value: '', label: 'همه دوره‌ها' },
                          ...EXAM_TRACK_OPTIONS.map((tr) => ({ value: tr, label: tr })),
                        ]}
                        className="w-full text-[11px] bg-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      انتخاب آزمون مرجع
                    </label>
                    <StyledSelect
                      ariaLabel="انتخاب آزمون مرجع از بانک سوالات"
                      searchable
                      searchPlaceholder="جستجوی نام آزمون مرجع..."
                      emptyText="آزمونی یافت نشد"
                      value={bankExamFilter}
                      onChange={(val) => {
                        setBankExamFilter(val);
                        setBankSearch('');
                        setBankAddedTab('unselected');
                        setSelectedBankIds(new Set());
                        bankPg.setPage(1);
                        void fetchBankItems('', val);
                      }}
                      options={[
                        {
                          value: '',
                          label:
                            filteredBankSources.length > 0
                              ? '-- یک آزمون انتخاب کنید --'
                              : '-- آزمونی با این فیلتر یافت نشد --',
                        },
                        ...filteredBankSources.map((src) => {
                          const metaTag = [
                            src.examGrade ? `پایه ${src.examGrade}` : '',
                            src.examTerm || '',
                            src.examTrack || '',
                          ]
                            .filter(Boolean)
                            .join(' · ');
                          return {
                            value: src.id,
                            label: `${formatPersianTitleDigits(src.title)}${metaTag ? ` [${metaTag}]` : ''} (${toPersianDigits(src.count)} سوال)`,
                            searchText: `${src.title} ${metaTag}`,
                          };
                        }),
                      ]}
                      className="w-full font-medium"
                      menuMinWidth={280}
                    />
                  </div>

                  {bankExamFilter && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                      <input
                        type="text"
                        value={bankSearch}
                        onChange={(e) => {
                          setBankSearch(e.target.value);
                          setSelectedBankIds(new Set());
                          bankPg.setPage(1);
                        }}
                        placeholder="جستجو در سوالات این آزمون..."
                        className="w-full border border-slate-300 rounded-md pr-9 pl-3 py-2 text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                  )}
                </div>

                {!bankExamFilter ? (
                  <div className="text-center py-10 px-4 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 space-y-2">
                    <Database className="w-8 h-8 mx-auto text-slate-400" strokeWidth={1.6} />
                    <p className="font-bold text-slate-700 text-xs">
                      ابتدا یک آزمون را از لیست بالا انتخاب کنید
                    </p>
                    <p className="text-[11px] text-slate-500 leading-5">
                      آزمون‌های عمومی، اشتراکی همکاران و آزمون‌های شما در اینجا قابل انتخاب هستند؛ سوالات در دو تب «انتخاب‌نشده» و «انتخاب‌شده» با صفحه‌بندی ۵۰تایی نمایش داده می‌شوند.
                    </p>
                  </div>
                ) : bankLoading ? (
                  <div className="space-y-2.5 animate-tab-slide" aria-busy="true">
                    {[0, 1, 2, 3].map((sk) => (
                      <div key={sk} className="border border-slate-200 rounded-lg p-3 bg-white space-y-2 animate-pulse">
                        <div className="flex items-center justify-between gap-2">
                          <div className="h-3 w-20 bg-slate-200 rounded" />
                          <div className="h-3 w-24 bg-slate-100 rounded" />
                        </div>
                        <div className="h-3.5 w-11/12 bg-slate-200/80 rounded" />
                        <div className="h-3 w-3/4 bg-slate-100 rounded" />
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                          <div className="h-6 w-20 bg-slate-100 rounded-md" />
                          <div className="h-6 w-24 bg-sky-100/70 rounded-md" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Random Question Picker from Selected Exam */}
                    {bankItems.length > 0 && (
                      <RandomBankPickerCard
                        bankItems={bankItems}
                        activeSourceTitle={formatPersianTitleDigits(selectedSourceObj?.title || '')}
                        existingQuestions={questions}
                        onAddRandomQuestions={handleAddRandomFromBank}
                      />
                    )}

                    {/* Tabs: Unselected vs Selected (already in current exam) */}
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setBankAddedTab('unselected');
                          setSelectedBankIds(new Set());
                          bankPg.setPage(1);
                        }}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                          bankAddedTab === 'unselected'
                            ? 'bg-white text-sky-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span>انتخاب‌نشده</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-mono-num ${
                            bankAddedTab === 'unselected'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-slate-200/80 text-slate-600'
                          }`}
                        >
                          {toPersianDigits(unselectedBankItems.length)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBankAddedTab('selected');
                          setSelectedBankIds(new Set());
                          bankPg.setPage(1);
                        }}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                          bankAddedTab === 'selected'
                            ? 'bg-white text-emerald-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span>انتخاب‌شده</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-mono-num ${
                            bankAddedTab === 'selected'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200/80 text-slate-600'
                          }`}
                        >
                          {toPersianDigits(selectedInExamBankItems.length)}
                        </span>
                      </button>
                    </div>

                    {/* Whole-Tab or Multi-Select Action Bar */}
                    {displayedBankItems.length > 0 && bankAddedTab === 'unselected' && (
                      <div className="pb-3 border-b border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={allVisibleSelected}
                              onChange={handleToggleSelectAllVisible}
                              className="accent-sky-700 w-3.5 h-3.5 rounded"
                            />
                            <span className="font-mono-num">
                              انتخاب همه این صفحه ({toPersianDigits(bankPg.pageItems.length)} سوال)
                            </span>
                          </label>

                          {selectedBankItems.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedBankIds(new Set())}
                              className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                              لغو انتخاب
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {selectedBankItems.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleAddManyFromBank(selectedBankItems)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-sky-700 hover:bg-sky-800 text-white font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span className="font-mono-num">
                                افزودن انتخاب‌شده‌ها ({toPersianDigits(selectedBankItems.length)} سوال)
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddManyFromBank(unselectedBankItems)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 ui-dark-cta font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              <span className="font-mono-num">
                                افزودن همه انتخاب‌نشده‌ها ({toPersianDigits(unselectedBankItems.length)} سوال)
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Questions of Selected Exam (50 per page default) */}
                    {displayedBankItems.length === 0 ? (
                      <div key={bankAddedTab} className="animate-tab-slide text-center text-slate-500 py-8 border border-dashed border-slate-200 rounded-lg">
                        {bankItems.length === 0
                          ? 'سوالی در این آزمون یافت نشد.'
                          : bankAddedTab === 'unselected'
                            ? 'تمام سوالات این آزمون به برگه فعلی اضافه شده‌اند!'
                            : 'هنوز هیچ سوالی از این آزمون به برگه فعلی اضافه نشده است.'}
                      </div>
                    ) : (
                      <div key={`${bankAddedTab}-${bankPg.page}`} className="animate-tab-slide space-y-2.5">
                        {bankPg.pageItems.map((item, bIdx) => {
                          const displayNum = bankPg.startIndex + bIdx + 1;
                          const isChecked = selectedBankIds.has(item.id);
                          const isAlreadyInExam = bankAddedTab === 'selected';
                          const labels = getOptionLabels(item.optionStyle);
                          const nonEmptyOpts = item.options
                            .map((o, i) => (o.trim() ? `${labels[i]} ${o.trim()}` : ''))
                            .filter(Boolean);
                          const codeLines = item.codeBlock
                            .split('\n')
                            .map((l) => l.trimEnd())
                            .filter((l) => l.trim() !== '');

                          return (
                            <div
                              key={item.id}
                              className={`border rounded-lg p-3 space-y-2 transition-colors ${
                                isAlreadyInExam
                                  ? 'border-emerald-200 bg-emerald-50/40'
                                  : isChecked
                                    ? 'border-sky-600 bg-sky-50/50'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              {/* Header Row: Checkbox + Number + Metadata */}
                              <div className="flex items-start gap-2.5">
                                {!isAlreadyInExam ? (
                                  <input
                                    type="checkbox"
                                    aria-label="انتخاب این سوال"
                                    checked={isChecked}
                                    onChange={() => handleToggleBankSelection(item.id)}
                                    className="mt-1 accent-sky-700 w-4 h-4 rounded shrink-0 cursor-pointer"
                                  />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 mt-1 text-emerald-600 shrink-0" />
                                )}
                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                    <span className="truncate font-bold text-slate-700 font-mono-num">
                                      سوال {toPersianDigits(displayNum)}
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                                      <span
                                        className={
                                          item.optionStyle !== 'none'
                                            ? 'font-semibold text-emerald-700'
                                            : 'font-medium text-slate-600'
                                        }
                                      >
                                        {getQuestionCategoryLabel(classifyQuestionCategory(item))}
                                      </span>
                                      {(item.images ?? []).length > 0 && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span>{toPersianDigits((item.images ?? []).length)} تصویر</span>
                                        </>
                                      )}
                                      <span aria-hidden="true">·</span>
                                      <span>نمره {toPersianDigits(item.score)}</span>
                                    </div>
                                  </div>

                                  {/* Prompt */}
                                  {item.prompt.trim() && (
                                    <div className="font-semibold text-slate-900 leading-6 space-y-0.5 max-h-24 overflow-hidden break-words [overflow-wrap:anywhere]">
                                      {item.prompt.split('\n').slice(0, 4).map((ln, lIdx) => {
                                        const lnEn = isPrimarilyEnglish(ln);
                                        return (
                                          <div
                                            key={lIdx}
                                            dir={lnEn ? 'ltr' : 'rtl'}
                                            className={`break-words [overflow-wrap:anywhere] ${
                                              lnEn ? 'text-left font-courier text-[11px] font-normal' : 'text-right'
                                            }`}
                                          >
                                            {lnEn ? ln : toPersianDigits(ln)}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Compact Code Snippet Preview */}
                                  {codeLines.length > 0 && (
                                    <pre
                                      dir="ltr"
                                      className="font-courier text-[11px] leading-relaxed bg-slate-50 border border-slate-200/80 rounded px-2.5 py-1.5 text-slate-800 text-left overflow-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full"
                                    >
                                      {codeLines.slice(0, 3).join('\n')}
                                      {codeLines.length > 3 ? '\n...' : ''}
                                    </pre>
                                  )}

                                  {/* Compact Options Preview */}
                                  {item.optionStyle !== 'none' && nonEmptyOpts.length > 0 && (
                                    <div
                                      dir={item.optionStyle === 'abcd_en' || item.optionStyle === 'tf_en' ? 'ltr' : 'rtl'}
                                      className={`text-[11px] text-slate-600 leading-5 line-clamp-2 ${
                                        item.optionStyle === 'abcd_en' || item.optionStyle === 'tf_en'
                                          ? 'font-courier text-left'
                                          : ''
                                      }`}
                                    >
                                      {nonEmptyOpts.join('  ·  ')}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Card Footer Actions */}
                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewBankItem(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>مشاهده کامل</span>
                                  </button>

                                  {item.sourceType === 'bank' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmAction({
                                          title: 'حذف سوال از بانک شخصی؟',
                                          description:
                                            'این سوال به‌صورت دائمی از بانک سوالات شخصی شما حذف خواهد شد و قابل بازگشت نیست.',
                                          confirmLabel: 'حذف سوال',
                                          onConfirm: () => handleDeleteFromBank(item.rawId),
                                        })
                                      }
                                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                      title="حذف از بانک شخصی"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                {isAlreadyInExam ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-bold text-emerald-700">
                                      در آزمون موجود است
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const fp = getQuestionFingerprint(item);
                                        const matched = questions.find(
                                          (q) => getQuestionFingerprint(q) === fp
                                        );
                                        if (!matched) return;
                                        setConfirmAction({
                                          title: 'حذف این سوال از آزمون فعلی؟',
                                          description:
                                            'این سوال از برگه آزمون فعلی حذف شده و به تب «انتخاب‌نشده» برمی‌گردد.',
                                          confirmLabel: 'حذف از آزمون',
                                          onConfirm: () => handleDeleteQuestion(matched.id),
                                        });
                                      }}
                                      className="px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 border border-red-200 rounded-md transition-colors cursor-pointer"
                                    >
                                      حذف از آزمون
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleAddFromBank(item)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>افزودن به آزمون</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        <PaginationBar
                          totalItems={bankPg.totalItems}
                          page={bankPg.page}
                          pageSize={bankPg.pageSize}
                          onPageChange={bankPg.setPage}
                          onPageSizeChange={bankPg.setPageSize}
                          itemLabel="سوال"
                          compact
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {editorTab === 'bulk' && (
              <div className="animate-tab-slide space-y-5 text-xs">
                {/* Automatic PDF-to-Questions Importer (flat hairline section) */}
                <div className="pb-4 border-b border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                      <FileUp className="w-4 h-4 text-sky-700 shrink-0" />
                      <span>استخراج و ذخیره خودکار سوالات از فایل PDF</span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono-num">
                      حداکثر ۱۲ مگابایت
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-5">
                    فایل PDF برگه امتحان (فارسی، انگلیسی یا دوزبانه) را انتخاب کنید تا سوالات، نمرات، گزینه‌ها، جداول و کلید پاسخ به‌صورت خودکار استخراج و مستقیم در دیتابیس ذخیره شوند.
                  </p>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setPdfDropHover(true);
                    }}
                    onDragLeave={() => setPdfDropHover(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setPdfDropHover(false);
                      const file = e.dataTransfer.files?.[0] ?? null;
                      handleSelectPdfFile(file);
                    }}
                    onClick={() => pdfFileInputRef.current?.click()}
                    className={`rounded-lg border-2 border-dashed p-3.5 text-center cursor-pointer transition-colors ${
                      pdfDropHover
                        ? 'border-rose-500 bg-rose-100/60'
                        : pdfSelectedFile
                          ? 'border-emerald-400 bg-emerald-50/60'
                          : 'border-slate-300 bg-white hover:border-rose-400'
                    }`}
                  >
                    <input
                      ref={pdfFileInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        handleSelectPdfFile(file);
                      }}
                    />
                    {pdfSelectedFile ? (
                      <div className="space-y-1">
                        <div className="font-bold text-emerald-900 truncate" dir="auto">
                          {pdfSelectedFile.name}
                        </div>
                        <div className="text-[11px] text-emerald-700 font-mono-num">
                          حجم: {formatKbPersian(pdfSelectedFile.size)} — برای تغییر کلیک کنید
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1 text-slate-600">
                        <div className="font-semibold text-slate-800">
                          فایل PDF را اینجا رها کنید یا کلیک نمایید
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          پشتیبانی از سوالات فارسی، انگلیسی، چهارگزینه‌ای، جاخالی و جدولی
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-slate-200 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPdfImportMode('new_exam')}
                      className={`py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                        pdfImportMode === 'new_exam'
                          ? 'bg-rose-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      ساخت آزمون جدید
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfImportMode('append_exam')}
                      disabled={!activeExamId}
                      className={`py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                        pdfImportMode === 'append_exam'
                          ? 'bg-rose-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      افزودن به آزمون فعلی
                    </button>
                  </div>

                  {pdfImportMode === 'new_exam' && (
                    <input
                      type="text"
                      value={pdfCustomTitle}
                      onChange={(e) => setPdfCustomTitle(e.target.value)}
                      placeholder="نام دلخواه آزمون (اختیاری — در صورت خالی بودن از PDF خوانده می‌شود)"
                      className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-rose-600"
                    />
                  )}

                  <label className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={pdfWithoutHeader}
                      onChange={(e) => setPdfWithoutHeader(e.target.checked)}
                      className="accent-rose-700 w-3.5 h-3.5"
                    />
                    <span>بدون سربرگ (فقط نمایش و چاپ جدول سوالات)</span>
                  </label>

                  {pdfImportError && (
                    <div
                      role="alert"
                      className="px-2.5 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-[11px] leading-5"
                    >
                      {pdfImportError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleImportPdfSubmit()}
                    disabled={!pdfSelectedFile || isImportingPdf}
                    className="w-full py-2.5 px-3 inline-flex items-center justify-center gap-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    {isImportingPdf ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>در حال تحلیل فایل PDF و ذخیره سوالات...</span>
                      </>
                    ) : (
                      <>
                        <FileUp className="w-4 h-4" />
                        <span>استخراج خودکار سوالات و ذخیره در دیتابیس</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Plain-Text Bulk Importer */}
                <div className="pt-2 border-t border-slate-200 space-y-2.5">
                  <div className="font-bold text-slate-800 text-xs">
                    ورود دسته‌ای از روی متن ساده
                  </div>
                  <p className="text-slate-600 leading-6">
                    متن سوالات خود را اینجا بچسبانید (بین هر سوال یک خط خالی بگذارید). گزینه‌های{' '}
                    <span className="font-bold">الف) ب) ج) د)</span> یا{' '}
                    <span className="font-courier font-bold">a) b) c) d)</span> و کدهای PHP/انگلیسی به‌صورت خودکار تشخیص داده می‌شوند.
                  </p>
                  <textarea
                    rows={10}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`1- زبان PHP یک زبان سمت ....... است. (3 نمره)\nالف) کاربر   ب) سرور   ج) مشتری   د) گیرنده\n\n2- خروجی کد زیر چیست؟ (3 نمره)\n$x = 5;\necho $x * 2;\na) 5\nb) 10\nc) 15\nd) Error`}
                    className="w-full border border-slate-300 rounded-md p-3 text-slate-900 leading-6 focus:outline-none focus:border-sky-700"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyBulk('append')}
                      disabled={!bulkText.trim()}
                      className="py-2 px-3 bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      افزودن به سوالات فعلی
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          title: 'جایگزینی کل سوالات آزمون فعلی؟',
                          description:
                            'تمام سوالات موجود در آزمون فعلی حذف شده و سوالات جدید جایگزین آن‌ها خواهند شد.',
                          confirmLabel: 'جایگزینی سوالات',
                          onConfirm: () => handleApplyBulk('replace'),
                        })
                      }
                      disabled={!bulkText.trim()}
                      className="py-2 px-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      جایگزینی کل سوالات
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Live Multi-Page A4 Preview OR Answer Key Preview (Print A4 / Mobile) */}
        <div id="exam-live-output-anchor" className="min-w-0 space-y-3 scroll-mt-6">
          <div className="no-print app-chrome app-chrome-surface bg-white border border-slate-200 rounded-lg px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <RubberSegment
              ariaLabel="نمای پیش‌نمایش برگه"
              value={previewView}
              onChange={(nextView) => setPreviewView(nextView)}
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
              thumbClassName="rounded-md bg-white shadow-sm"
              itemClassName="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md"
              activeItemClassName="text-slate-900"
              inactiveItemClassName="text-slate-600 hover:text-slate-900"
              items={[
                {
                  value: 'paper',
                  label: (
                    <>
                      <FileText className="w-3.5 h-3.5" />
                      <span>برگه سوال (A4)</span>
                    </>
                  ),
                },
                {
                  value: 'answer-print',
                  label: (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>کلید سوالات (A4)</span>
                    </>
                  ),
                },
                {
                  value: 'answer-mobile',
                  label: (
                    <>
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>کلید سوالات (موبایل)</span>
                    </>
                  ),
                },
                {
                  value: 'student-sheet',
                  label: (
                    <>
                      <ClipboardList className="w-3.5 h-3.5" />
                      <span>پاسخ‌نامه (دانش‌آموز)</span>
                    </>
                  ),
                },
              ]}
            />

            {previewView === 'paper' ? (
              <div className="flex flex-wrap items-center gap-2">
                <A4ZoomToolbar
                  zoomMode={previewZoomMode}
                  effectiveScale={previewEffectiveScale}
                  fitScale={previewFitScale}
                  onZoomChange={handlePreviewZoomChange}
                />
                <button
                  type="button"
                  onClick={() => setShowInlineKey((v) => !v)}
                  title="با روشن کردن این گزینه، جواب صحیح سوالات روی برگه آزمون و خروجی‌های Word/HTML/PDF نمایش داده می‌شود"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    showInlineKey
                      ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d] shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
                  }`}
                >
                  {showInlineKey ? <Eye className="w-3.5 h-3.5 text-[#15803d]" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
                  <span>نمایش کلید روی برگه: {showInlineKey ? 'روشن' : 'خاموش'}</span>
                </button>
                <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ImagePlus className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                  <span>عکس‌ها را روی ردیف سوال رها کنید</span>
                </div>
              </div>
            ) : previewView === 'student-sheet' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <A4ZoomToolbar
                  zoomMode={previewZoomMode}
                  effectiveScale={previewEffectiveScale}
                  fitScale={previewFitScale}
                  onZoomChange={handlePreviewZoomChange}
                />
                <button
                  type="button"
                  disabled={isExportingStudentSheetDocx}
                  onClick={() => void handleDownloadStudentSheetDocx()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Word پاسخ‌نامه</span>
                </button>
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => void handleDownloadPdf('student-sheet')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                  <span>{isExportingPdf ? 'در حال ساخت...' : 'PDF پاسخ‌نامه'}</span>
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    title="چاپ مستقیم پاسخ‌نامه"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>چاپ</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {previewView !== 'answer-mobile' && (
                  <A4ZoomToolbar
                    zoomMode={previewZoomMode}
                    effectiveScale={previewEffectiveScale}
                    fitScale={previewFitScale}
                    onZoomChange={handlePreviewZoomChange}
                  />
                )}
                <button
                  type="button"
                  disabled={isExportingAnswerDocx || questions.length === 0}
                  onClick={() => void handleDownloadAnswerKeyDocx()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Word کلید سوالات</span>
                </button>
                <button
                  type="button"
                  disabled={isExportingPdf || questions.length === 0}
                  onClick={() => void handleDownloadPdf('answer-print')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                  <span>{isExportingPdf ? 'در حال ساخت...' : 'PDF کلید'}</span>
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={questions.length === 0}
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    title="چاپ مستقیم کلید سوالات"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>چاپ</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div ref={previewContainerRef}>
          {isLoadingExam ? (
            <div className="app-chrome app-chrome-surface bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
              در حال بارگذاری آزمون از دیتابیس لوکال...
            </div>
          ) : previewView === 'paper' ? (
            <div className="space-y-2.5">
              {editorTab === 'bank' && selectedBankItems.length > 0 && (
                <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs">
                  <span className="font-semibold">
                    پیش‌نمایش آنی {toPersianDigits(selectedBankItems.length)} سوال انتخاب‌شده از بانک روی برگه فعال است
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddManyFromBank(selectedBankItems)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ثبت نهایی در آزمون ({toPersianDigits(selectedBankItems.length)} سوال)</span>
                  </button>
                </div>
              )}
              <ZoomableA4Viewport
                zoomMode={previewZoomMode}
                manualScale={previewManualScale}
                onZoomChange={handlePreviewZoomChange}
                onEffectiveScaleChange={handlePreviewEffectiveScaleChange}
              >
                <StandardExamSheet
                  header={header}
                  showInlineKey={showInlineKey}
                  questions={sheetQuestions}
                  selectedQuestionId={
                    !editingId && ((draft.images ?? []).length > 0 || (draft.tables ?? []).length > 0)
                      ? '__draft_new__'
                      : selectedQuestionId
                  }
                  editingQuestionId={editingId}
                  onReorderQuestion={handleReorderQuestion}
                  onSelectQuestion={(id) => {
                    if (id === '__draft_new__' || id.startsWith('__bank_preview__')) return;
                    const found = questions.find((q) => q.id === id);
                    if (found) handleEditQuestion(found);
                  }}
                  onDropQuestionImageFile={(qId, file) => void handleDropImageOnQuestionRow(qId, file)}
                  onAddQuestionImageFiles={(qId, files) => void handleAddFilesToQuestionRow(qId, files)}
                  onOpenQuestionImageLibrary={(qId) =>
                    setLibraryTarget({
                      targetQuestionId: qId,
                      mode: 'append',
                      slot: 'question',
                    })
                  }
                  onUpdateQuestionImage={handleUpdateQuestionImage}
                  onReplaceQuestionImage={handleRequestReplaceImage}
                  onDeleteQuestionImage={handleDeleteQuestionImage}
                  onReorderQuestionImages={handleReorderQuestionImages}
                  onUpdateQuestionMeta={handleUpdateQuestionMeta}
                  onUpdateQuestionTableCell={handleUpdateQuestionTableCell}
                  onEditInlineTable={handleOpenInlineTableFromSheet}
                  onEditFormula={handleOpenFormulaFromSheet}
                  onEditMatching={handleOpenMatchingFromSheet}
                  onDeletePageImage={handleDeleteLegacyPageImage}
                />
              </ZoomableA4Viewport>
            </div>
          ) : previewView === 'student-sheet' ? (
            <ZoomableA4Viewport
              zoomMode={previewZoomMode}
              manualScale={previewManualScale}
              onZoomChange={handlePreviewZoomChange}
              onEffectiveScaleChange={handlePreviewEffectiveScaleChange}
            >
              <StandardStudentAnswerSheet
                header={header}
                questions={questions}
                config={studentAnswerSheetConfig}
              />
            </ZoomableA4Viewport>
          ) : (
            <ZoomableA4Viewport
              disabled={previewView === 'answer-mobile'}
              zoomMode={previewZoomMode}
              manualScale={previewManualScale}
              onZoomChange={handlePreviewZoomChange}
              onEffectiveScaleChange={handlePreviewEffectiveScaleChange}
            >
              <StandardAnswerKeySheet
                header={header}
                questions={questions}
                config={answerKeyConfig}
                viewMode={previewView === 'answer-mobile' ? 'mobile' : 'print'}
                onSelectQuestion={(id) => {
                  const found = questions.find((q) => q.id === id);
                  if (found) {
                    setSelectedQuestionId(found.id);
                    setEditorTab('answers');
                  }
                }}
              />
            </ZoomableA4Viewport>
          )}
          </div>
        </div>
      </div>

      {/* Full Question Preview Dialog / Modal */}
      {previewBankItem && (
        <div
          className="no-print app-chrome fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setPreviewBankItem(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="question-preview-title"
        >
          <div
            className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
              <div className="space-y-0.5 min-w-0">
                <h3 id="question-preview-title" className="text-sm font-bold text-slate-900">
                  پیش‌نمایش کامل سوال
                </h3>
                <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap font-mono-num">
                  <span>{previewBankItem.examTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {previewBankItem.optionStyle !== 'none' ? 'تستی' : 'تشریحی'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>نمره {toPersianDigits(previewBankItem.score)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBankItem(null)}
                aria-label="بستن پنجره"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {previewBankItem.prompt.trim() && (
                <div
                  dir={isPrimarilyEnglish(previewBankItem.prompt) ? 'ltr' : 'rtl'}
                  className={`text-sm leading-7 font-semibold text-slate-900 whitespace-pre-line ${
                    isPrimarilyEnglish(previewBankItem.prompt)
                      ? 'font-courier text-left'
                      : 'text-right'
                  }`}
                >
                  {isPrimarilyEnglish(previewBankItem.prompt) ? (
                    previewBankItem.prompt
                  ) : (
                    previewBankItem.prompt.split('\n').map((line, i) => (
                      <div key={i}>
                        <PreviewMixedInline text={line} />
                      </div>
                    ))
                  )}
                </div>
              )}

              {previewBankItem.codeBlock.trim() && (
                <pre
                  dir="ltr"
                  className="font-courier text-xs leading-6 bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-900 text-left overflow-x-auto whitespace-pre-wrap"
                >
                  {previewBankItem.codeBlock}
                </pre>
              )}

              {(previewBankItem.images ?? []).length > 0 && (
                <div
                  className={
                    (previewBankItem.images ?? []).length >= 2 &&
                    previewBankItem.imageLayout !== 'stack'
                      ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end'
                      : 'space-y-2'
                  }
                >
                  {(previewBankItem.images ?? []).map((img) => (
                    <div key={img.id} className="flex flex-col items-center">
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        loading="lazy"
                        decoding="async"
                        style={{ width: `${Math.min(460, Math.max(80, img.width || 200))}px` }}
                        className="max-w-full h-auto rounded border border-slate-200"
                      />
                      {img.caption?.trim() && (
                        <div className="mt-1 text-xs font-bold text-slate-800 text-center">
                          {img.caption}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {previewBankItem.afterImagesText?.trim() && (
                <div className="space-y-1 text-xs text-slate-800">
                  {previewBankItem.afterImagesText.split('\n').map((line, i) => (
                    <div
                      key={i}
                      dir={isPrimarilyEnglish(line) ? 'ltr' : 'rtl'}
                      className={
                        isPrimarilyEnglish(line) ? 'font-courier text-left' : 'text-right'
                      }
                    >
                      {isPrimarilyEnglish(line) ? line : <PreviewMixedInline text={line} />}
                    </div>
                  ))}
                </div>
              )}

              {previewBankItem.optionStyle !== 'none' && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-semibold text-slate-500">گزینه‌های سوال:</div>
                  <div
                    dir={previewBankItem.optionStyle === 'abcd_en' ? 'ltr' : 'rtl'}
                    className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${
                      previewBankItem.optionStyle === 'abcd_en' ? 'font-courier text-left' : 'text-right'
                    }`}
                  >
                    {previewBankItem.options.map((opt, idx) => {
                      const labels = getOptionLabels(previewBankItem.optionStyle);
                      const optIsEn = isPrimarilyEnglish(opt);
                      return (
                        <div
                          key={idx}
                          className="border border-slate-200 rounded-lg px-3.5 py-2.5 bg-slate-50/70 text-xs text-slate-900 flex items-baseline gap-2"
                        >
                          <span className="font-bold text-sky-800 shrink-0">{labels[idx]}</span>
                          {optIsEn ? (
                            <bdi dir="ltr" className="font-courier font-semibold">
                              {opt || '—'}
                            </bdi>
                          ) : (
                            <span className="leading-6">
                              {opt.trim() ? <PreviewMixedInline text={opt} /> : '—'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setPreviewBankItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                بستن
              </button>
              <button
                type="button"
                onClick={() => {
                  handleAddFromBank(previewBankItem);
                  setPreviewBankItem(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن این سوال به آزمون فعلی</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Visual Math / Physics / Chemistry Formula Studio + Smart Paste Converter */}
      <MathFormulaModal
        open={Boolean(formulaModalTarget)}
        targetLabel={
          !formulaModalTarget
            ? undefined
            : formulaModalTarget.field === 'prompt'
              ? 'متن سوال'
              : formulaModalTarget.field === 'codeBlock'
                ? 'کد یا متن انگلیسی'
                : formulaModalTarget.field === 'afterImagesText'
                  ? 'متن پایین / روبروی تصاویر'
                  : formulaModalTarget.field === 'answerText'
                    ? 'پاسخ تشریحی'
                    : `گزینه ${toPersianDigits((formulaModalTarget.optIdx ?? 0) + 1)}`
        }
        initialLatex={formulaModalTarget?.initialLatex}
        initialDisplayMode={formulaModalTarget?.initialDisplayMode}
        initialAlign={formulaModalTarget?.initialAlign}
        isEditing={Boolean(formulaModalTarget?.editRange)}
        onClose={() => setFormulaModalTarget(null)}
        onInsert={handleInsertOrUpdateFormula}
      />

      {/* Interactive Bordered Table Builder Modal */}
      <InlineTableModal
        open={Boolean(tableModalTarget)}
        targetLabel={
          !tableModalTarget
            ? 'سوال'
            : tableModalTarget.field === 'structuredTable'
              ? 'جدول داخل سوال'
              : tableModalTarget.field === 'prompt'
                ? 'متن سوال'
                : tableModalTarget.field === 'codeBlock'
                  ? 'کد یا متن انگلیسی'
                  : tableModalTarget.field === 'afterImagesText'
                    ? 'متن پایین / روبروی تصاویر'
                    : tableModalTarget.field === 'answerText' ||
                        tableModalTarget.field === 'questionAnswer'
                      ? 'پاسخ تشریحی'
                      : `گزینه ${toPersianDigits((tableModalTarget.optIdx ?? 0) + 1)} (${
                          (draft.optionStyle === 'abcd_en'
                            ? ['a', 'b', 'c', 'd']
                            : ['الف', 'ب', 'ج', 'د'])[tableModalTarget.optIdx ?? 0] || ''
                        })`
        }
        initialSpec={tableModalTarget?.initialSpec ?? null}
        isEditing={Boolean(tableModalTarget?.editRange || tableModalTarget?.tableId)}
        localImages={localLibraryImages}
        onClose={() => setTableModalTarget(null)}
        onInsert={(token, spec) => {
          handleInsertOrUpdateTableToken(token, spec);
        }}
      />

      {/* Interactive Matching Table Modal Editor */}
      <MatchingTableModal
        open={matchingModalOpen}
        initialMatching={draft.matching ?? null}
        localImages={localLibraryImages}
        onClose={() => setMatchingModalOpen(false)}
        onSave={(nextMatching) => {
          const alreadyInline =
            (draft.prompt || '').includes('[[MATCHING]]') ||
            (draft.codeBlock || '').includes('[[MATCHING]]') ||
            (draft.afterImagesText || '').includes('[[MATCHING]]');
          updateDraftLive((prev) => ({
            ...prev,
            matching: nextMatching,
          }));
          if (!alreadyInline) {
            const targetRef =
              matchingInsertTarget === 'codeBlock'
                ? codeTextareaRef.current
                : matchingInsertTarget === 'afterImagesText'
                  ? afterTextRef.current
                  : promptTextareaRef.current;
            if (targetRef) {
              // Defer slightly so matchingPreview state updates before chip HTML builds
              window.setTimeout(() => {
                targetRef.insertTokenBlock('[[MATCHING]]');
              }, 30);
            } else {
              updateDraftLive((prev) => ({
                ...prev,
                prompt: prev.prompt.trim()
                  ? `${prev.prompt.replace(/\s+$/, '')}\n[[MATCHING]]\n`
                  : '[[MATCHING]]\n',
              }));
            }
          }
          showToast('جدول سوال وصل‌کردنی ذخیره و در محل نشانگر درج شد.');
        }}
        onDelete={() => {
          updateDraftLive((prev) => ({
            ...prev,
            matching: undefined,
            prompt: (prev.prompt || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
            codeBlock: (prev.codeBlock || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
            afterImagesText: (prev.afterImagesText || '').replace(/\n?\[\[MATCHING\]\]\n?/g, '\n').trim(),
          }));
          showToast('بخش وصل‌کردنی از سوال حذف شد.');
        }}
      />

      {/* Math & Science Diagrams / Graphs Generator */}
      <MathDiagramModal
        open={diagramModalOpen}
        onClose={() => setDiagramModalOpen(false)}
        onInsertImage={handleInsertDiagramImage}
        targetLabel={
          visualTargetSlot === 'question'
            ? 'سوال'
            : `گزینه ${
                (draft.optionStyle === 'abcd_en' ? ['a', 'b', 'c', 'd'] : ['الف', 'ب', 'ج', 'د'])[
                  Number(visualTargetSlot.replace('opt', '')) || 0
                ]
              }`
        }
      />

      {/* Interactive Shape & Circuit Drawing Studio */}
      <ShapeStudioModal
        open={shapeModalOpen}
        onClose={() => setShapeModalOpen(false)}
        onInsertImage={handleInsertDiagramImage}
        targetLabel={
          visualTargetSlot === 'question'
            ? 'سوال'
            : `گزینه ${
                (draft.optionStyle === 'abcd_en' ? ['a', 'b', 'c', 'd'] : ['الف', 'ب', 'ج', 'د'])[
                  Number(visualTargetSlot.replace('opt', '')) || 0
                ]
              }`
        }
      />
      <JsonImportModal
        isOpen={jsonImportModalOpen}
        onClose={() => {
          if (!isImportingExamJson) setJsonImportModalOpen(false);
        }}
        exams={exams.map((ex) => ({
          id: ex.id,
          title: ex.title,
          courseName: ex.courseName,
          questionCount: ex.questionCount,
          canEdit: ex.canEdit !== false,
        }))}
        activeExamId={activeExamId}
        activeExamTitle={examTitle}
        canEditActiveExam={activeExamCanEdit}
        isSubmitting={isImportingExamJson}
        importProgress={jsonImportProgress}
        onCancelImport={() => {
          cancelJsonImportRef.current = true;
        }}
        onConfirmImport={handleConfirmJsonImport}
      />
      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
        confirmLabel={confirmAction?.confirmLabel || 'حذف'}
        variant={confirmAction?.variant || 'danger'}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmAction(null);
        }}
        onConfirm={async () => {
          if (!confirmAction) return;
          setConfirmBusy(true);
          try {
            await confirmAction.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmAction(null);
          }
        }}
      />

      {/* Hidden File Input for Replacing an Image */}
      <input
        ref={replaceFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          const pending = pendingDeviceUploadRef.current;
          pendingDeviceUploadRef.current = null;
          if (files && files.length > 0 && pending) {
            enqueueFilesForCrop(
              [files[0]],
              pending.targetQuestionId,
              pending.mode,
              pending.replaceImageId,
              pending.slot === 'headerLogo' ? 'question' : (pending.slot || 'question')
            );
          }
          e.target.value = '';
        }}
      />

      {/* Telegram-Style Image Cropper Modal */}
      <ImageCropperModal
        open={cropQueue.length > 0}
        source={cropQueue[0]?.source ?? null}
        sourceName={cropQueue[0]?.sourceName}
        queueIndex={cropQueue.length > 1 ? 1 : undefined}
        queueTotal={cropQueue.length > 1 ? cropQueue.length : undefined}
        onClose={() => setCropQueue((prev) => prev.slice(1))}
        onConfirm={handleCropConfirm}
        onUseOriginal={(file) => void handleCropSkipOriginal(file)}
      />

      {/* User Image Library Picker Modal */}
      <UserImageLibraryModal
        open={Boolean(libraryTarget)}
        isSuperAdmin={isSuperAdmin}
        title={
          libraryTarget?.slot === 'headerLogo'
            ? 'انتخاب یا آپلود لوگوی سربرگ از کتابخانه'
            : libraryTarget?.mode === 'replace'
              ? 'انتخاب تصویر جایگزین یا آپلود از دستگاه'
              : undefined
        }
        localImages={localLibraryImages}
        onClose={() => setLibraryTarget(null)}
        onSelectDirect={async ({ name, dataUrl }) => {
          if (!libraryTarget) return;
          const t = libraryTarget;
          setLibraryTarget(null);
          if (t.slot === 'headerLogo') {
            handleUpdateHeaderLogo(dataUrl);
            return;
          }
          const img = await dataUrlToQuestionImage(dataUrl, name, {
            align: 'center',
            width: t.slot && t.slot !== 'question' ? 140 : 220,
            slot: t.slot || 'question',
          });
          insertOrReplaceQuestionImages(
            t.targetQuestionId,
            [img],
            t.mode,
            t.replaceImageId,
            t.slot || 'question'
          );
        }}
        onSelectWithCrop={({ name, dataUrl }) => {
          if (!libraryTarget) return;
          const t = libraryTarget;
          setLibraryTarget(null);
          setCropQueue((prev) => [
            ...prev,
            {
              source: dataUrl,
              sourceName: name,
              mode: t.mode,
              targetQuestionId: t.targetQuestionId,
              replaceImageId: t.replaceImageId,
              slot: t.slot || 'question',
            },
          ]);
        }}
        onUploadFromDevice={() => {
          const t = libraryTarget;
          setLibraryTarget(null);
          if (!t) return;
          if (t.slot === 'headerLogo') {
            headerLogoInputRef.current?.click();
            return;
          }
          if ((t.mode === 'replace' && t.replaceImageId) || t.targetQuestionId) {
            pendingDeviceUploadRef.current = t;
            replaceFileInputRef.current?.click();
          } else {
            imageFileInputRef.current?.click();
          }
        }}
      />
    </div>
  );
};
