import React, { useState } from 'react';
import type { AuthUser } from '../types/auth';
import { UiThemeId } from '../types/examThemes';
import { apiJson, setAuthToken } from '../utils/authClient';
import { BrandLogo } from './BrandLogo';
import { FoldText } from './FoldText';
import { ThemeSwitcher } from './ThemeSwitcher';
import { downloadPhpLocalPackageZip } from '../utils/rawCodePackage';
import { downloadAndroidKotlinProjectZip } from '../utils/androidProjectPackage';
import { ChangelogModal } from './ChangelogModal';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderArchive,
  History,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
  Database,
  HardDrive,
} from 'lucide-react';

type AuthTab = 'mobile' | 'gmail' | 'password';

interface AuthLoginPageProps {
  uiTheme: UiThemeId;
  onChangeTheme: (id: UiThemeId) => void;
  onAuthenticated: (user: AuthUser, token: string) => void;
  onBackToHome?: () => void;
}

export const AuthLoginPage: React.FC<AuthLoginPageProps> = ({
  uiTheme,
  onChangeTheme,
  onAuthenticated,
}) => {
  const [tab, setTab] = useState<AuthTab>('mobile');
  const [passwordSubMode, setPasswordSubMode] = useState<'login' | 'register'>('login');

  // Mobile OTP state
  const [mobile, setMobile] = useState('');
  const [mobileStep, setMobileStep] = useState<'input' | 'verify'>('input');
  const [mobileCode, setMobileCode] = useState('');
  const [mobileHint, setMobileHint] = useState('');

  // Gmail OTP state
  const [gmail, setGmail] = useState('');
  const [gmailStep, setGmailStep] = useState<'input' | 'verify'>('input');
  const [gmailCode, setGmailCode] = useState('');
  const [gmailHint, setGmailHint] = useState('');

  // Username/Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Registration state
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regNationalCode, setRegNationalCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [downloadingPhp, setDownloadingPhp] = useState(false);
  const [downloadingAndroid, setDownloadingAndroid] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleDownloadLocalPhp = async () => {
    setDownloadingPhp(true);
    setErrorMsg(null);
    try {
      await downloadPhpLocalPackageZip();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آماده‌سازی فایل ZIP نسخه PHP.');
    } finally {
      setDownloadingPhp(false);
    }
  };

  const handleDownloadAndroidKotlin = async () => {
    setDownloadingAndroid(true);
    setErrorMsg(null);
    try {
      await downloadAndroidKotlinProjectZip();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آماده‌سازی فایل ZIP پروژه اندروید Kotlin.');
    } finally {
      setDownloadingAndroid(false);
    }
  };

  const resetMessages = () => {
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleRequestMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiJson<{ ok: boolean; target: string; message: string }>(
        '/api/auth/request-otp',
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'mobile', target: mobile }),
        }
      );
      setMobile(res.target);
      setMobileStep('verify');
      setMobileHint(res.message);
      setInfoMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال کد تایید.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiJson<{ token: string; user: AuthUser }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ channel: 'mobile', target: mobile, code: mobileCode }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'کد تایید معتبر نیست.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestGmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiJson<{ ok: boolean; target: string; message: string }>(
        '/api/auth/request-otp',
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'gmail', target: gmail }),
        }
      );
      setGmail(res.target);
      setGmailStep('verify');
      setGmailHint(res.message);
      setInfoMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال کد به جیمیل.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyGmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiJson<{ token: string; user: AuthUser }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ channel: 'gmail', target: gmail, code: gmailCode }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'کد تایید معتبر نیست.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiJson<{ token: string; user: AuthUser }>('/api/auth/login-password', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ورود ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiJson<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          firstName: regFirstName,
          lastName: regLastName,
          username: regUsername,
          password: regPassword,
          mobile: regMobile,
          nationalCode: regNationalCode,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ثبت‌نام ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-chrome min-h-screen bg-[var(--ui-bg)] text-[var(--ui-text)] flex flex-col">
      {/* Compact clean top bar */}
      <header className="px-4 sm:px-8 py-4 flex items-center justify-between gap-4 border-b border-[var(--ui-border)] bg-[var(--ui-surface)]">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <BrandLogo className="w-8 h-8 shrink-0" />
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--ui-text)]">
            طراح سوال
          </span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-end">
          <button
            type="button"
            onClick={handleDownloadLocalPhp}
            disabled={downloadingPhp}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ui-dark-cta rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="دانلود نسخه کامل PHP/XAMPP با صفحه اصلی سئو و ۶ قالب تعاملی اختصاصی"
          >
            {downloadingPhp ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : (
              <FolderArchive className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {downloadingPhp ? 'در حال آماده‌سازی...' : 'دانلود نسخه لوکال PHP (v0.113.0)'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAndroidKotlin}
            disabled={downloadingAndroid}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-600/35 bg-emerald-600/10 text-emerald-800 hover:bg-emerald-600/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="دانلود سورس کامل Android Studio (Kotlin + Jetpack Compose) با قابلیت تغییر آدرس سرور REST API"
          >
            {downloadingAndroid ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : (
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {downloadingAndroid ? 'در حال آماده‌سازی...' : 'دانلود سورس اندروید Kotlin (v0.113.0)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowChangelog(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-[#517BFE]/35 bg-[#517BFE]/10 text-[#334FBB] hover:bg-[#517BFE]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="تاریخچه تغییرات نسخه وب و اندروید"
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>تغییرات</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="animate-panel-enter w-full max-w-[1060px] grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-sm">
          {/* Right Narrative Column (RTL first) */}
          <aside
            className="lg:col-span-5 p-6 sm:p-9 flex flex-col justify-between gap-8"
            style={{
              background:
                uiTheme === 'aurora-lilac' || uiTheme === 'aurora-dusk'
                  ? 'var(--ui-sidebar-gradient)'
                  : 'var(--ui-sidebar-bg)',
              color: 'var(--ui-sidebar-text)',
            }}
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="inline-flex items-center gap-2.5 min-w-0">
                  <BrandLogo className="w-10 h-10 shrink-0 rounded-xl shadow-sm" />
                  <div className="min-w-0">
                    <p className="text-lg font-extrabold leading-tight truncate">
                      <FoldText text="سامانه طراح سوال" />
                    </p>
                    <p className="text-xs opacity-80 mt-0.5 leading-snug">مدیریت هوشمند آزمون، بانک سوال و پاسخ‌نامه</p>
                  </div>
                </div>
                <div className="shrink-0">
                  <ThemeSwitcher
                    themeId={uiTheme}
                    onChangeTheme={onChangeTheme}
                    variant={uiTheme === 'aurora-lilac' ? 'default' : 'onDark'}
                  />
                </div>
              </div>

              <h1
                className="text-2xl sm:text-[1.75rem] font-extrabold leading-snug"
                style={{ textWrap: 'balance' }}
              >
                فضای کاری اختصاصی هر دبیر با بانک سوال استاندارد
              </h1>

              <p className="text-sm leading-relaxed opacity-85">
                سوالات و آزمون‌های شما به‌صورت جداگانه در حساب شخصی‌تان ذخیره می‌شود و از لحظه اول به
                بانک سوالات عمومی سامانه دسترسی دارید.
              </p>

              <div className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--ui-sidebar-border)' }}>
                <div className="flex items-start gap-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--ui-sidebar-surface)' }}
                  >
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">بانک سوالات اختصاصی و عمومی</p>
                    <p className="text-xs opacity-80 mt-0.5">
                      ذخیره‌سازی مجزای آزمون‌های شما و استفاده فوری از بانک سوالات عمومی
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--ui-sidebar-surface)' }}
                  >
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">اشتراک‌گذاری با همکاران با کد ملی</p>
                    <p className="text-xs opacity-80 mt-0.5">
                      اعطای دسترسی به کل بانک سوال یا یک آزمون خاص برای هر همکار
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--ui-sidebar-surface)' }}
                  >
                    <HardDrive className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">فضای آپلود اختصاصی (۱۰ تا ۱۰۰ مگابایت)</p>
                    <p className="text-xs opacity-80 mt-0.5">
                      مدیریت تصاویر سوالات، فایل‌ها و خروجی استاندارد چاپ A4 و Word
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="pt-4 border-t text-xs opacity-80 flex items-center justify-between"
              style={{ borderColor: 'var(--ui-sidebar-border)' }}
            >
              <span>پلن‌های رایگان، حرفه‌ای و ویژه</span>
              <span className="font-mono-num">۱۰ / ۵۰ / ۱۰۰ MB</span>
            </div>
          </aside>

          {/* Left Interactive Auth Form */}
          <section className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center">
            <div className="max-w-[440px] w-full mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-extrabold text-[var(--ui-text)]">
                  ورود یا عضویت در سامانه
                </h2>
                <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                  روش ورود دلخواه خود را انتخاب کنید؛ در صورت نداشتن حساب، به‌صورت خودکار ساخته می‌شود.
                </p>
              </div>

              {/* Segmented Auth Method Selector with Smooth Sliding Indicator */}
              <div
                role="tablist"
                aria-label="روش‌های ورود"
                className="relative grid grid-cols-3 p-1.5 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 bottom-1.5 right-1.5 w-[calc((100%-12px)/3)] rounded-lg bg-[var(--ui-surface)] shadow-sm transition-transform duration-300 ease-out"
                  style={{
                    transform:
                      tab === 'mobile'
                        ? 'translateX(0%)'
                        : tab === 'gmail'
                          ? 'translateX(-100%)'
                          : 'translateX(-200%)',
                  }}
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'mobile'}
                  onClick={() => {
                    setTab('mobile');
                    resetMessages();
                  }}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition-colors duration-200 whitespace-nowrap cursor-pointer ${
                    tab === 'mobile'
                      ? 'text-[var(--ui-primary)]'
                      : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>موبایل</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'gmail'}
                  onClick={() => {
                    setTab('gmail');
                    resetMessages();
                  }}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition-colors duration-200 whitespace-nowrap cursor-pointer ${
                    tab === 'gmail'
                      ? 'text-[var(--ui-primary)]'
                      : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>جیمیل</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'password'}
                  onClick={() => {
                    setTab('password');
                    resetMessages();
                  }}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition-colors duration-200 whitespace-nowrap cursor-pointer ${
                    tab === 'password'
                      ? 'text-[var(--ui-primary)]'
                      : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                  }`}
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>نام کاربری</span>
                </button>
              </div>

              {/* Error / Info Alerts */}
              {errorMsg && (
                <div
                  role="alert"
                  className="animate-tab-slide px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}
              {infoMsg && !errorMsg && (
                <div className="animate-tab-slide px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <div
                key={`${tab}-${mobileStep}-${gmailStep}-${passwordSubMode}`}
                className="animate-tab-slide"
              >
              {/* TAB 1: MOBILE OTP */}
              {tab === 'mobile' && (
                <>
                  {mobileStep === 'input' ? (
                    <form onSubmit={handleRequestMobileOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                          شماره موبایل
                        </label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          placeholder="09123456789"
                          required
                          className="w-full px-3.5 py-3 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num text-left"
                        />
                        <p className="text-[11px] text-[var(--ui-text-muted)] mt-1.5">
                          کد تایید پیامکی ارسال می‌شود (در حالت فعلی می‌توانید با کد{' '}
                          <span className="font-mono-num font-bold text-[var(--ui-primary)]">۹۹۹۹</span>{' '}
                          نیز وارد شوید).
                        </p>
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
                        <span>ارسال کد تایید پیامکی</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyMobileOtp} className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
                        <span>
                          شماره: <strong dir="ltr" className="font-mono-num text-[var(--ui-text)]">{mobile}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileStep('input');
                            setMobileCode('');
                            resetMessages();
                          }}
                          className="inline-flex items-center gap-1 text-[var(--ui-primary)] font-semibold hover:underline cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          <span>تغییر شماره</span>
                        </button>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                          کد تایید پیامکی
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={mobileCode}
                          onChange={(e) => setMobileCode(e.target.value)}
                          placeholder="9999"
                          required
                          autoFocus
                          className="w-full px-3.5 py-3 text-base tracking-[0.35em] text-center rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num font-bold"
                        />
                        {mobileHint && (
                          <p className="text-[11px] text-[var(--ui-text-muted)] mt-1.5">{mobileHint}</p>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                        <span>تایید و ورود به سامانه</span>
                      </button>
                    </form>
                  )}
                </>
              )}

              {/* TAB 2: GMAIL OTP */}
              {tab === 'gmail' && (
                <>
                  {gmailStep === 'input' ? (
                    <form onSubmit={handleRequestGmailOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                          نشانی جیمیل (Gmail)
                        </label>
                        <input
                          type="email"
                          dir="ltr"
                          value={gmail}
                          onChange={(e) => setGmail(e.target.value)}
                          placeholder="teacher@gmail.com"
                          required
                          className="w-full px-3.5 py-3 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
                        />
                        <p className="text-[11px] text-[var(--ui-text-muted)] mt-1.5">
                          کد ورود به نشانی جیمیل شما ارسال می‌شود (کد آزمایشی{' '}
                          <span className="font-mono-num font-bold text-[var(--ui-primary)]">۹۹۹۹</span>{' '}
                          نیز فعال است).
                        </p>
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                        <span>ادامه با جیمیل</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyGmailOtp} className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
                        <span className="truncate max-w-[260px]" dir="ltr">
                          {gmail}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setGmailStep('input');
                            setGmailCode('');
                            resetMessages();
                          }}
                          className="inline-flex items-center gap-1 text-[var(--ui-primary)] font-semibold hover:underline shrink-0 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          <span>تغییر ایمیل</span>
                        </button>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                          کد تایید ارسال‌شده به جیمیل
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={gmailCode}
                          onChange={(e) => setGmailCode(e.target.value)}
                          placeholder="9999"
                          required
                          autoFocus
                          className="w-full px-3.5 py-3 text-base tracking-[0.35em] text-center rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num font-bold"
                        />
                        {gmailHint && (
                          <p className="text-[11px] text-[var(--ui-text-muted)] mt-1.5">{gmailHint}</p>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                        <span>تایید و ورود با جیمیل</span>
                      </button>
                    </form>
                  )}
                </>
              )}

              {/* TAB 3: USERNAME + PASSWORD (LOGIN / REGISTER) */}
              {tab === 'password' && (
                <>
                  {passwordSubMode === 'login' ? (
                    <form onSubmit={handlePasswordLogin} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                          نام کاربری (یا موبایل / ایمیل)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="username"
                          required
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                          رمز عبور
                        </label>
                        <div className="relative">
                          <input
                            type={showPass ? 'text' : 'password'}
                            dir="ltr"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass((v) => !v)}
                            aria-label={showPass ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
                          >
                            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                        <span>ورود به حساب کاربری</span>
                      </button>

                      <div className="pt-2 border-t border-[var(--ui-border)] flex items-center justify-between text-xs">
                        <span className="text-[var(--ui-text-muted)]">حساب کاربری ندارید؟</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordSubMode('register');
                            resetMessages();
                          }}
                          className="inline-flex items-center gap-1 font-bold text-[var(--ui-primary)] hover:underline cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>ثبت‌نام دبیر جدید</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleRegister} className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
                            نام *
                          </label>
                          <input
                            type="text"
                            value={regFirstName}
                            onChange={(e) => setRegFirstName(e.target.value)}
                            placeholder="مثلاً مینا"
                            required
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
                            نام خانوادگی
                          </label>
                          <input
                            type="text"
                            value={regLastName}
                            onChange={(e) => setRegLastName(e.target.value)}
                            placeholder="مثلاً عاشوری"
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
                            نام کاربری (انگلیسی) *
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={regUsername}
                            onChange={(e) => setRegUsername(e.target.value)}
                            placeholder="m.ashouri"
                            required
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
                            رمز عبور (حداقل ۶ حرف) *
                          </label>
                          <input
                            type="password"
                            dir="ltr"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="••••••"
                            required
                            minLength={6}
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
                            شماره موبایل (اختیاری)
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            value={regMobile}
                            onChange={(e) => setRegMobile(e.target.value)}
                            placeholder="09123456789"
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num text-left"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
                            کد ملی ۱۰ رقمی (برای اشتراک با همکار)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={regNationalCode}
                            onChange={(e) => setRegNationalCode(e.target.value)}
                            placeholder="0012345678"
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num text-left"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                        <span>ساخت حساب رایگان و ورود</span>
                      </button>

                      <div className="pt-2 border-t border-[var(--ui-border)] flex items-center justify-between text-xs">
                        <span className="text-[var(--ui-text-muted)]">قبلاً ثبت‌نام کرده‌اید؟</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordSubMode('login');
                            resetMessages();
                          }}
                          className="font-bold text-[var(--ui-primary)] hover:underline cursor-pointer"
                        >
                          بازگشت به ورود
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
              </div>
            </div>
          </section>
        </div>
      </main>
      <ChangelogModal open={showChangelog} onClose={() => setShowChangelog(false)} />
    </div>
  );
};
