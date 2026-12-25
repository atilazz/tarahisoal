import React, { useRef, useState } from 'react';
import type { AuthUser } from '../types/auth';
import { AVATAR_PRESETS, PresetAvatarSvg, UserAvatar } from '../data/avatars';
import { apiJson } from '../utils/authClient';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Save,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';

interface ProfileSettingsViewProps {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  onUserUpdated,
}) => {
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [username, setUsername] = useState(user.username);
  const [nationalCode, setNationalCode] = useState(user.nationalCode);
  const [jobTitle, setJobTitle] = useState(user.jobTitle);
  const [schoolName, setSchoolName] = useState(user.schoolName);
  const [selectedAvatarId, setSelectedAvatarId] = useState(user.avatarId || 'avatar-1');
  const [usePresetAvatar, setUsePresetAvatar] = useState(!user.customAvatarUrl);

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement>(null);

  // Mobile verification state
  const [newMobile, setNewMobile] = useState(user.mobile);
  const [mobileCodeSent, setMobileCodeSent] = useState(false);
  const [mobileOtp, setMobileOtp] = useState('');
  const [busyMobile, setBusyMobile] = useState(false);

  // Email verification state
  const [newEmail, setNewEmail] = useState(user.email);
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [busyEmail, setBusyEmail] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busyPass, setBusyPass] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const notifyOk = (msg: string) => {
    setErrorMsg(null);
    setSuccessMsg(msg);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiJson<{ user: AuthUser }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          firstName,
          lastName,
          username,
          nationalCode,
          jobTitle,
          schoolName,
          avatarId: selectedAvatarId,
          clearCustomAvatar: usePresetAvatar,
        }),
      });
      onUserUpdated(res.user);
      notifyOk('مشخصات کاربری و آواتار شما با موفقیت ذخیره شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ذخیره پروفایل.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadCustomAvatar = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAvatar(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر.'));
        reader.readAsDataURL(file);
      });
      const res = await apiJson<{ user?: AuthUser }>('/api/uploads', {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          dataBase64: base64,
          category: 'avatar',
        }),
      });
      if (res.user) {
        onUserUpdated(res.user);
        setUsePresetAvatar(false);
      }
      notifyOk('عکس پروفایل سفارشی شما ذخیره شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آپلود عکس پروفایل.');
    } finally {
      setUploadingAvatar(false);
      if (avatarFileRef.current) avatarFileRef.current.value = '';
    }
  };

  const handleRequestMobileVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyMobile(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ message: string; target: string }>(
        '/api/profile/request-contact-code',
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'mobile', target: newMobile }),
        }
      );
      setNewMobile(res.target);
      setMobileCodeSent(true);
      notifyOk(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال کد تایید موبایل.');
    } finally {
      setBusyMobile(false);
    }
  };

  const handleConfirmMobileVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyMobile(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ user: AuthUser; message: string }>(
        '/api/profile/verify-contact-code',
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'mobile', target: newMobile, code: mobileOtp }),
        }
      );
      onUserUpdated(res.user);
      setMobileCodeSent(false);
      setMobileOtp('');
      notifyOk(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'کد تایید موبایل نادرست است.');
    } finally {
      setBusyMobile(false);
    }
  };

  const handleRequestEmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyEmail(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ message: string; target: string }>(
        '/api/profile/request-contact-code',
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'email', target: newEmail }),
        }
      );
      setNewEmail(res.target);
      setEmailCodeSent(true);
      notifyOk(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال کد تایید ایمیل.');
    } finally {
      setBusyEmail(false);
    }
  };

  const handleConfirmEmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyEmail(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ user: AuthUser; message: string }>(
        '/api/profile/verify-contact-code',
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'email', target: newEmail, code: emailOtp }),
        }
      );
      onUserUpdated(res.user);
      setEmailCodeSent(false);
      setEmailOtp('');
      notifyOk(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'کد تایید ایمیل نادرست است.');
    } finally {
      setBusyEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyPass(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ user: AuthUser; message: string }>('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      notifyOk(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در تغییر رمز عبور.');
    } finally {
      setBusyPass(false);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
        >
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Profile + 15 Avatars Section */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[var(--ui-border)]">
          <div className="flex items-center gap-4">
            {usePresetAvatar ? (
              <PresetAvatarSvg avatarId={selectedAvatarId} className="w-16 h-16 shrink-0" />
            ) : (
              <UserAvatar
                avatarId={selectedAvatarId}
                customAvatarUrl={user.customAvatarUrl}
                alt={user.fullName}
                className="w-16 h-16"
              />
            )}
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ui-text)]">{user.fullName}</h2>
              <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                {user.jobTitle || 'دبیر'} · نام کاربری: <span dir="ltr">{user.username}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              ref={avatarFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handleUploadCustomAvatar(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarFileRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-hover)] text-[var(--ui-text)] cursor-pointer"
            >
              {uploadingAvatar ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>آپلود عکس دلخواه</span>
            </button>
          </div>
        </div>

        {/* 15 Avatar Picker */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[var(--ui-text)]">
              انتخاب آواتار آماده ({toPersianDigits(String(AVATAR_PRESETS.length))} طرح)
            </label>
            {user.customAvatarUrl && !usePresetAvatar && (
              <span className="text-[11px] text-emerald-700 font-semibold">
                عکس سفارشی فعال است (با انتخاب هر آواتار زیر جایگزین می‌شود)
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2.5">
            {AVATAR_PRESETS.map((av) => {
              const active = usePresetAvatar && selectedAvatarId === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => {
                    setSelectedAvatarId(av.id);
                    setUsePresetAvatar(true);
                  }}
                  title={av.labelFa}
                  className={`p-1 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                    active
                      ? 'ring-2 ring-[var(--ui-primary)] ring-offset-2 scale-105'
                      : 'opacity-80 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  <PresetAvatarSvg avatarId={av.id} className="w-11 h-11" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Personal Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-[var(--ui-border)]">
          <div>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">نام</label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">نام خانوادگی</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">نام کاربری</label>
            <input
              type="text"
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
              کد ملی ۱۰ رقمی (برای اشتراک با همکاران)
            </label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={nationalCode}
              onChange={(e) => setNationalCode(e.target.value)}
              placeholder="0012345678"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">سمت / عنوان آموزشی</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="مثلاً دبیر زبان انگلیسی"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">نام مدرسه / هنرستان</label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="مثلاً هنرستان کاردانش هدف ۲"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>ذخیره مشخصات و آواتار</span>
          </button>
        </div>
      </form>

      {/* Mobile & Email Verified Change Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mobile Verification */}
        <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--ui-text)]">شماره موبایل (با تایید پیامکی)</h3>
              <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                شماره فعلی:{' '}
                <strong dir="ltr" className="font-mono-num text-[var(--ui-text)]">
                  {user.mobile ? toPersianDigits(user.mobile) : 'ثبت نشده'}
                </strong>
              </p>
            </div>
            <Smartphone className="w-5 h-5 text-[var(--ui-primary)]" />
          </div>

          {!mobileCodeSent ? (
            <form onSubmit={handleRequestMobileVerify} className="space-y-3">
              <input
                type="tel"
                dir="ltr"
                value={newMobile}
                onChange={(e) => setNewMobile(e.target.value)}
                placeholder="09123456789"
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num text-left"
              />
              <button
                type="submit"
                disabled={busyMobile}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busyMobile ? 'در حال ارسال...' : 'ارسال کد تایید به شماره موبایل جدید'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmMobileVerify} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={mobileOtp}
                onChange={(e) => setMobileOtp(e.target.value)}
                placeholder="کد تایید (یا ۹۹۹۹)"
                required
                className="w-full px-3.5 py-2.5 text-sm text-center tracking-[0.25em] rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busyMobile}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer"
                >
                  تایید و ثبت شماره
                </button>
                <button
                  type="button"
                  onClick={() => setMobileCodeSent(false)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[var(--ui-surface-muted)] text-[var(--ui-text)] cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Email Verification */}
        <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--ui-text)]">نشانی ایمیل / جیمیل (با کد تایید)</h3>
              <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                ایمیل فعلی:{' '}
                <strong dir="ltr" className="text-[var(--ui-text)]">
                  {user.email || 'ثبت نشده'}
                </strong>
              </p>
            </div>
            <Mail className="w-5 h-5 text-[var(--ui-primary)]" />
          </div>

          {!emailCodeSent ? (
            <form onSubmit={handleRequestEmailVerify} className="space-y-3">
              <input
                type="email"
                dir="ltr"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="teacher@gmail.com"
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
              />
              <button
                type="submit"
                disabled={busyEmail}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busyEmail ? 'در حال ارسال...' : 'ارسال کد تایید به ایمیل جدید'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmEmailVerify} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value)}
                placeholder="کد تایید (یا ۹۹۹۹)"
                required
                className="w-full px-3.5 py-2.5 text-sm text-center tracking-[0.25em] rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busyEmail}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer"
                >
                  تایید و ثبت ایمیل
                </button>
                <button
                  type="button"
                  onClick={() => setEmailCodeSent(false)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[var(--ui-surface-muted)] text-[var(--ui-text)] cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Password Setup / Change */}
      <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-[var(--ui-primary)]" />
          <div>
            <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
              {user.hasPassword ? 'تغییر رمز عبور' : 'تنظیم رمز عبور برای ورود با نام کاربری'}
            </h3>
            <p className="text-xs text-[var(--ui-text-muted)]">
              با تنظیم رمز عبور می‌توانید علاوه بر موبایل/جیمیل، با نام کاربری و رمز عبور نیز وارد شوید.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          {user.hasPassword && (
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">رمز عبور فعلی</label>
              <input
                type="password"
                dir="ltr"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
              />
            </div>
          )}
          <div className={user.hasPassword ? 'sm:col-span-5' : 'sm:col-span-8'}>
            <label className="block text-xs font-bold text-[var(--ui-text)] mb-1">
              رمز عبور جدید (حداقل ۶ کاراکتر)
            </label>
            <input
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] text-left"
            />
          </div>
          <div className={user.hasPassword ? 'sm:col-span-3' : 'sm:col-span-4'}>
            <button
              type="submit"
              disabled={busyPass}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {busyPass ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>ذخیره رمز عبور</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
