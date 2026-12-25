import React, { useRef } from 'react';
import {
  AnswerSheetHeaderMode,
  ExamHeaderConfig,
  ExamQuestion,
  OpticalBubbleStyle,
  OpticalColorTheme,
  OpticalPresetMode,
  OpticalSubjectSection,
  StudentAnswerSheetConfig,
} from '../types/examBuilder';
import {
  OPTICAL_PALETTES,
  OPTICAL_QUICK_PRESETS,
} from '../utils/studentAnswerSheetHelpers';
import { parsePersianInt, toPersianDigits } from '../utils/mixedTextHelpers';
import { StyledSelect } from './StyledSelect';
import {
  Download,
  FileCode2,
  Grid,
  ImagePlus,
  LayoutList,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';

interface StudentAnswerSheetTabPanelProps {
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  config: StudentAnswerSheetConfig;
  isExportingDocx: boolean;
  stackedLayout?: boolean;
  isSuperAdmin?: boolean;
  onChangeConfig: (next: StudentAnswerSheetConfig) => void;
  onUpdateHeaderLogo: (logoDataUrl: string | undefined) => void;
  onOpenLogoLibrary?: () => void;
  onUpdateHeaderMeta: (patch: Partial<ExamHeaderConfig>) => void;
  onDownloadDocx: () => void;
  onDownloadHtml: () => void;
  onPrintSheet: () => void;
}

export const StudentAnswerSheetTabPanel: React.FC<StudentAnswerSheetTabPanelProps> = ({
  header,
  questions,
  config,
  isExportingDocx,
  stackedLayout = false,
  isSuperAdmin = false,
  onChangeConfig,
  onUpdateHeaderLogo,
  onOpenLogoLibrary,
  onUpdateHeaderMeta,
  onDownloadDocx,
  onDownloadHtml,
  onPrintSheet,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateHeaderLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUpdateSubject = (
    id: string,
    patch: Partial<OpticalSubjectSection>
  ) => {
    const next = config.opticalSubjects.map((s) => (s.id === id ? { ...s, ...patch } : s));
    onChangeConfig({ ...config, opticalSubjects: next });
  };

  const handleAddSubject = () => {
    const last = config.opticalSubjects[config.opticalSubjects.length - 1];
    const nextStart = last ? last.endNum + 1 : 1;
    const nextEnd = nextStart + 29;
    onChangeConfig({
      ...config,
      opticalSubjects: [
        ...config.opticalSubjects,
        {
          id: `subj-${Date.now()}`,
          name: `درس ${toPersianDigits(config.opticalSubjects.length + 1)}`,
          startNum: nextStart,
          endNum: nextEnd,
          columns: 5,
        },
      ],
    });
  };

  const handleDeleteSubject = (id: string) => {
    if (config.opticalSubjects.length <= 1) return;
    onChangeConfig({
      ...config,
      opticalSubjects: config.opticalSubjects.filter((s) => s.id !== id),
    });
  };

  const colorList: OpticalColorTheme[] = ['blue', 'red', 'black'];

  return (
    <div className="space-y-5 text-xs">
      <div className={stackedLayout ? 'grid grid-cols-1 lg:grid-cols-2 gap-5 items-start pb-4 border-b border-slate-200' : 'space-y-5'}>
        {/* Section 1: Mode Switcher + Exports */}
        <div className={stackedLayout ? 'space-y-3' : 'space-y-3 pb-4 border-b border-slate-200'}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900 text-[13px]">پاسخ‌نامه (پاسخ‌برگ دانش‌آموز)</h3>
            <span className="text-[11px] text-slate-500 font-medium">بروزرسانی زنده</span>
          </div>

          <p className="text-[11px] text-slate-600 leading-5">
            برگه خام پاسخ‌نامه برای چاپ و ارائه به دانش‌آموزان در جلسه امتحان — در دو مدل پاسخ‌برگ امتحانی (تشریحی/ترکیبی) و پاسخ‌نامه تمام تستی کنکوری/عادی.
          </p>

          {/* 2 Main Modes */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, mode: 'descriptive' })}
              className={`p-2.5 rounded-lg border text-right transition-colors cursor-pointer ${
                config.mode === 'descriptive'
                  ? 'border-sky-700 bg-sky-50/70 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 font-bold text-[11.5px]">
                <LayoutList className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <span>پاسخ‌برگ امتحانی</span>
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 leading-4">
                سبک نهایی/مهروماه (ردیف، پاسخ‌برگ، نمره، خطوط نقطه‌چین)
              </div>
            </button>

            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, mode: 'optical_mcq' })}
              className={`p-2.5 rounded-lg border text-right transition-colors cursor-pointer ${
                config.mode === 'optical_mcq'
                  ? 'border-sky-700 bg-sky-50/70 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 font-bold text-[11.5px]">
                <Grid className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <span>پاسخ‌نامه تمام تستی</span>
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 leading-4">
                پاسخ‌برگ اپتیکال کنکوری و عادی (آبی / قرمز / مشکی)
              </div>
            </button>
          </div>

          {/* Export Buttons */}
          <div className={`grid ${isSuperAdmin ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 pt-1`}>
            <button
              type="button"
              disabled={isExportingDocx}
              onClick={onDownloadDocx}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 text-[11.5px] font-semibold bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{isExportingDocx ? 'در حال ساخت...' : 'خروجی Word'}</span>
            </button>
            <button
              type="button"
              onClick={onPrintSheet}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 text-[11.5px] font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              <span>دانلود PDF</span>
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={onDownloadHtml}
                className="inline-flex items-center justify-center gap-1 px-2 py-2 text-[11.5px] font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                <span>خروجی HTML</span>
              </button>
            )}
          </div>
        </div>

        {/* Section 2: Header & Logo Settings for Answer Sheet */}
        <div className={stackedLayout ? 'space-y-2.5 lg:border-r lg:border-slate-200 lg:pr-5' : 'space-y-2.5 pb-4 border-b border-slate-200'}>
          <div className="font-bold text-slate-800">تنظیمات سربرگ و لوگو پاسخ‌نامه</div>

          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">نوع سربرگ</label>
            <StyledSelect
              ariaLabel="انتخاب سربرگ پاسخ‌نامه"
              value={config.headerMode}
              onChange={(val) =>
                onChangeConfig({ ...config, headerMode: val as AnswerSheetHeaderMode })
              }
              options={[
                { value: 'logo_exam', label: 'سربرگ رسمی با لوگو (سبک نهایی / مهروماه)' },
                { value: 'exam_header', label: 'سربرگ اصلی انتخاب‌شده آزمون' },
                { value: 'compact', label: 'سربرگ خلاصه (مشخصات دانش‌آموز)' },
                { value: 'none', label: 'بدون سربرگ (فقط جدول پاسخ‌برگ)' },
              ]}
              className="w-full"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">عنوان پاسخ‌نامه</label>
            <input
              type="text"
              value={toPersianDigits(config.sheetTitle)}
              onChange={(e) =>
                onChangeConfig({ ...config, sheetTitle: toPersianDigits(e.target.value) })
              }
              placeholder="پاسخ‌برگ امتحانی"
              className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
            />
          </div>

          {(config.headerMode === 'logo_exam' ||
            (config.headerMode === 'exam_header' && header.headerTemplate === 'logo_exam')) && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 text-[11.5px]">لوگو و مشخصات سربرگ رسمی</span>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenLogoLibrary) {
                        onOpenLogoLibrary();
                      } else {
                        logoInputRef.current?.click();
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white border border-sky-300 text-sky-800 hover:bg-sky-50 rounded-md cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{header.logoDataUrl ? 'تغییر لوگو' : 'آپلود لوگو'}</span>
                  </button>
                  {header.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateHeaderLogo(undefined)}
                      className="px-2 py-1 text-[11px] font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-md cursor-pointer"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>

              {header.logoDataUrl && (
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded p-1.5">
                  <img
                    src={header.logoDataUrl}
                    alt="پیش‌نمایش لوگو"
                    className="h-9 w-12 object-contain"
                  />
                  <span className="text-[11px] text-slate-600">لوگو در گوشه بالا-راست سربرگ درج شد</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-0.5">
                  <label className="block text-[10.5px] font-semibold text-slate-600">نام مجموعه / مدرسه</label>
                  <input
                    type="text"
                    value={header.logoBrandTitle ?? ''}
                    onChange={(e) => onUpdateHeaderMeta({ logoBrandTitle: e.target.value })}
                    placeholder={header.schoolAndShift || 'نام مدرسه / آموزشگاه'}
                    className="w-full border border-slate-300 rounded px-2 py-1 bg-white text-[11px]"
                  />
                </div>
                <div className="space-y-0.5">
                  <label className="block text-[10.5px] font-semibold text-slate-600">تیتر کادر مشکی وسط</label>
                  <input
                    type="text"
                    value={toPersianDigits(header.examBadgeText ?? '')}
                    onChange={(e) =>
                      onUpdateHeaderMeta({ examBadgeText: toPersianDigits(e.target.value) })
                    }
                    placeholder="مثلاً: امتحان شماره ۴"
                    className="w-full border border-slate-300 rounded px-2 py-1 bg-white text-[11px]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mode-Specific Controls */}
      {config.mode === 'descriptive' ? (
        <div className="space-y-2.5">
          <div className="font-bold text-slate-800">تنظیمات پاسخ‌برگ امتحانی (تشریحی / ترکیبی)</div>
          <p className="text-[11px] text-slate-500 leading-5">
            ردیف‌های پاسخ‌برگ به‌صورت خودکار از {toPersianDigits(questions.length)} سوال آزمون ساخته می‌شوند. سوالات دارای زیربخش «الف) ب) پ)» یا چند جای خالی به‌صورت خودکار با خطوط نقطه‌چین چیده می‌شوند.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
              <input
                type="checkbox"
                checked={config.showScores}
                onChange={(e) => onChangeConfig({ ...config, showScores: e.target.checked })}
                className="accent-sky-700 w-3.5 h-3.5"
              />
              <span>نمایش ستون نمره (بارم هر ردیف)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
              <input
                type="checkbox"
                checked={config.showFooterPageNum}
                onChange={(e) =>
                  onChangeConfig({ ...config, showFooterPageNum: e.target.checked })
                }
                className="accent-sky-700 w-3.5 h-3.5"
              />
              <span>نمایش نوار شماره صفحه در پایین جدول</span>
            </label>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="font-bold text-slate-800">
            تنظیمات پاسخ‌نامه تمام تستی (اپتیکال کنکوری و عادی)
          </div>

          {/* Color Selector: Blue / Red / Black */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700">رنگ چاپ پاسخ‌نامه تستی</label>
            <div className="grid grid-cols-3 gap-2">
              {colorList.map((colorId) => {
                const pal = OPTICAL_PALETTES[colorId];
                const active = config.opticalColor === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, opticalColor: colorId })}
                    className={`flex items-center justify-center gap-2 py-2 px-2 rounded-lg border text-[11.5px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-50 text-slate-950 ring-1 ring-slate-900/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: pal.swatchHex }}
                    />
                    <span>{pal.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optical Preset Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block font-semibold text-slate-700">نوع ساختار پاسخ‌برگ</label>
              <StyledSelect
                ariaLabel="نوع ساختار پاسخ‌برگ تستی"
                value={config.opticalPreset}
                onChange={(val) =>
                  onChangeConfig({ ...config, opticalPreset: val as OpticalPresetMode })
                }
                options={[
                  { value: 'konkoor_multi', label: 'کنکوری (چنددرسی با شماره‌گذاری دلخواه)' },
                  { value: 'regular_test', label: 'امتحان تستی عادی (تک‌درس با تعداد دلخواه)' },
                  { value: 'exam_auto', label: 'خودکار مطابق سوالات آزمون فعلی' },
                ]}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-semibold text-slate-700">علامت داخل گزینه‌ها</label>
              <StyledSelect
                ariaLabel="علامت داخل گزینه‌ها"
                value={config.opticalBubbleStyle}
                onChange={(val) =>
                  onChangeConfig({ ...config, opticalBubbleStyle: val as OpticalBubbleStyle })
                }
                options={[
                  { value: 'numbers_fa', label: '۱  ۲  ۳  ۴ (استاندارد کنکور)' },
                  { value: 'letters_fa', label: 'الف  ب  ج  د (مدارس)' },
                  { value: 'letters_en', label: 'a  b  c  d (زبان انگلیسی)' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          {/* Quick Templates */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700">قالب‌های آماده سریع</label>
            <div className="flex flex-wrap gap-1.5">
              {OPTICAL_QUICK_PRESETS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    if (tpl.presetMode === 'konkoor_multi' && tpl.subjects) {
                      onChangeConfig({
                        ...config,
                        opticalPreset: 'konkoor_multi',
                        opticalSubjects: tpl.subjects.map((s) => ({ ...s })),
                      });
                    } else {
                      onChangeConfig({
                        ...config,
                        opticalPreset: 'regular_test',
                        opticalQuestionCount: tpl.questionCount ?? 40,
                        opticalStartNumber: tpl.startNumber ?? 1,
                        opticalColumnsPerBox: tpl.columnsPerBox ?? 5,
                      });
                    }
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-semibold rounded-md border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-slate-700 transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Regular / Auto Test Controls */}
          {config.opticalPreset !== 'konkoor_multi' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="col-span-2 space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">عنوان کادر درس</label>
                <input
                  type="text"
                  value={toPersianDigits(config.opticalSubjectTitle)}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      opticalSubjectTitle: toPersianDigits(e.target.value),
                    })
                  }
                  placeholder={header.courseName || 'مثلاً: فیزیک'}
                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white text-xs"
                />
              </div>
              {config.opticalPreset === 'regular_test' && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700">تعداد سوال</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={toPersianDigits(config.opticalQuestionCount)}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        opticalQuestionCount: parsePersianInt(e.target.value, 1, 1, 300),
                      })
                    }
                    className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white text-xs text-center font-semibold"
                  />
                </div>
              )}
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">شماره شروع</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={toPersianDigits(config.opticalStartNumber)}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      opticalStartNumber: parsePersianInt(e.target.value, 1, 1, 900),
                    })
                  }
                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white text-xs text-center font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">تعداد ستون</label>
                <StyledSelect
                  ariaLabel="تعداد ستون"
                  value={String(config.opticalColumnsPerBox)}
                  onChange={(val) =>
                    onChangeConfig({
                      ...config,
                      opticalColumnsPerBox: Number(val) === 4 ? 4 : 5,
                    })
                  }
                  options={[
                    { value: '4', label: '۴ ستونه' },
                    { value: '5', label: '۵ ستونه' },
                  ]}
                  className="w-full"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">ردیف در ستون</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={toPersianDigits(config.opticalRowsPerColumn)}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      opticalRowsPerColumn: parsePersianInt(e.target.value, 10, 5, 20),
                    })
                  }
                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white text-xs text-center font-semibold"
                />
              </div>
            </div>
          ) : (
            /* Konkoor Multi-Subject Section Editor */
            <div className="space-y-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 text-[11.5px]">
                  کادر دروس کنکوری ({toPersianDigits(config.opticalSubjects.length)} درس)
                </span>
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-sky-700 hover:bg-sky-800 text-white rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن درس</span>
                </button>
              </div>

              <div className={stackedLayout ? 'grid grid-cols-1 md:grid-cols-2 gap-2' : 'space-y-2'}>
                {config.opticalSubjects.map((subj) => (
                  <div
                    key={subj.id}
                    className="p-2 rounded-md bg-white border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={subj.name}
                        onChange={(e) => handleUpdateSubject(subj.id, { name: e.target.value })}
                        placeholder="نام درس (مثلاً فیزیک)"
                        className="flex-1 min-w-0 border border-slate-300 rounded px-2 py-1 text-xs font-bold"
                      />
                      {config.opticalSubjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSubject(subj.id)}
                          title="حذف درس"
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="block text-[10px] text-slate-500">از شماره</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={toPersianDigits(subj.startNum)}
                          onChange={(e) => {
                            const startNum = parsePersianInt(e.target.value, 1, 1, 999);
                            handleUpdateSubject(subj.id, {
                              startNum,
                              endNum: Math.max(startNum, subj.endNum),
                            });
                          }}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-center font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500">تا شماره</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={toPersianDigits(subj.endNum)}
                          onChange={(e) =>
                            handleUpdateSubject(subj.id, {
                              endNum: parsePersianInt(
                                e.target.value,
                                subj.startNum,
                                subj.startNum,
                                1000
                              ),
                            })
                          }
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-center font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500">تعداد ستون</label>
                        <StyledSelect
                          ariaLabel="تعداد ستون درس"
                          value={String(subj.columns === 4 ? 4 : 5)}
                          onChange={(val) =>
                            handleUpdateSubject(subj.id, { columns: Number(val) === 4 ? 4 : 5 })
                          }
                          options={[
                            { value: '4', label: '۴ ستون' },
                            { value: '5', label: '۵ ستون' },
                          ]}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Checkboxes */}
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
              <input
                type="checkbox"
                checked={config.opticalShowGuide}
                onChange={(e) =>
                  onChangeConfig({ ...config, opticalShowGuide: e.target.checked })
                }
                className="accent-sky-700 w-3.5 h-3.5"
              />
              <span>نمایش راهنمای پر کردن صحیح / غلط</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
              <input
                type="checkbox"
                checked={config.opticalShowTimingMarks}
                onChange={(e) =>
                  onChangeConfig({ ...config, opticalShowTimingMarks: e.target.checked })
                }
                className="accent-sky-700 w-3.5 h-3.5"
              />
              <span>نمایش علائم اپتیکال (نشانگر اسکنر)</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
