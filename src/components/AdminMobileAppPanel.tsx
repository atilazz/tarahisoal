import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Copy, KeyRound, Loader2, RefreshCw, Save, Send, ShieldCheck, Smartphone } from 'lucide-react';
import { apiJson } from '../utils/authClient';
import { toPersianDigits } from '../utils/mixedTextHelpers';

interface AppConfigState {
  minAndroidVersionCode: number;
  latestAndroidVersionCode: number;
  forceUpdateEnabled: boolean;
  androidUpdateUrl: string;
  androidUpdateMessage: string;
  requireAppSignature: boolean;
  onlyOfficialAppId: boolean;
  hasAppSignatureSecret: boolean;
  fcmEnabled: boolean;
  fcmProjectId: string;
  hasFcmServerKey: boolean;
  registeredDevices: number;
}

interface AppNotificationRow {
  id: string;
  title: string;
  body: string;
  targetRole: string;
  linkUrl: string;
  fcmSent: number;
  createdAt: string;
}

export const AdminMobileAppPanel: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [cfg, setCfg] = useState<AppConfigState>({
    minAndroidVersionCode: 1,
    latestAndroidVersionCode: 104,
    forceUpdateEnabled: false,
    androidUpdateUrl: 'https://ts.azmoongram.ir/',
    androidUpdateMessage: 'نسخه جدید اپلیکیشن طراح سوال منتشر شده است. لطفاً برای ادامه استفاده به‌روزرسانی کنید.',
    requireAppSignature: false,
    onlyOfficialAppId: false,
    hasAppSignatureSecret: false,
    fcmEnabled: false,
    fcmProjectId: '',
    hasFcmServerKey: false,
    registeredDevices: 0,
  });
  const [newSecret, setNewSecret] = useState('');
  const [newFcmKey, setNewFcmKey] = useState('');

  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifRole, setNotifRole] = useState<'all' | 'teacher' | 'admin'>('all');
  const [notifLink, setNotifLink] = useState('');
  const [history, setHistory] = useState<AppNotificationRow[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, nRes] = await Promise.all([
        apiJson<{ ok: boolean; config: AppConfigState }>('/api/admin/app-config'),
        apiJson<{ ok: boolean; notifications: AppNotificationRow[] }>('/api/admin/notifications'),
      ]);
      if (cRes?.config) setCfg(cRes.config);
      if (Array.isArray(nRes?.notifications)) setHistory(nRes.notifications);
    } catch (e) {
      setToast({ kind: 'err', text: e instanceof Error ? e.message : 'خطا در دریافت تنظیمات اپلیکیشن' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 4500);
  };

  const generateRandomSecret = () => {
    const arr = new Uint8Array(24);
    window.crypto.getRandomValues(arr);
    const hex = Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setNewSecret(hex);
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        minAndroidVersionCode: Number(cfg.minAndroidVersionCode) || 1,
        latestAndroidVersionCode: Number(cfg.latestAndroidVersionCode) || 104,
        forceUpdateEnabled: cfg.forceUpdateEnabled,
        androidUpdateUrl: cfg.androidUpdateUrl.trim(),
        androidUpdateMessage: cfg.androidUpdateMessage.trim(),
        requireAppSignature: cfg.requireAppSignature,
        onlyOfficialAppId: cfg.onlyOfficialAppId,
        fcmEnabled: cfg.fcmEnabled,
        fcmProjectId: cfg.fcmProjectId.trim(),
      };
      if (newSecret.trim()) payload.appSignatureSecret = newSecret.trim();
      if (newFcmKey.trim()) payload.fcmLegacyServerKey = newFcmKey.trim();

      await apiJson('/api/admin/app-config', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setNewSecret('');
      setNewFcmKey('');
      showToast('ok', 'تنظیمات نسخه، امنیت API و پوش نوتیفیکیشن ذخیره شد.');
      await loadAll();
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'خطا در ذخیره تنظیمات');
    } finally {
      setSaving(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notifTitle.trim() || !notifBody.trim()) {
      showToast('err', 'عنوان و متن پیام اعلان را وارد کنید.');
      return;
    }
    setSending(true);
    try {
      const res = await apiJson<{ ok: boolean; fcmSent?: number }>('/api/admin/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          title: notifTitle.trim(),
          body: notifBody.trim(),
          targetRole: notifRole,
          linkUrl: notifLink.trim(),
        }),
      });
      setNotifTitle('');
      setNotifBody('');
      setNotifLink('');
      const fcmCount = res?.fcmSent ?? 0;
      showToast(
        'ok',
        fcmCount > 0
          ? `اعلان ثبت شد و به ${toPersianDigits(String(fcmCount))} دستگاه از طریق FCM ارسال گردید.`
          : 'اعلان در سرور ثبت شد و بلافاصله در زنگوله اعلان‌های اپلیکیشن نمایش داده می‌شود.'
      );
      await loadAll();
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'خطا در ارسال اعلان');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-[var(--ui-text-muted)] gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        در حال دریافت تنظیمات اپلیکیشن اندروید...
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {toast && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            toast.kind === 'ok'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 1. Force Update & Version Control */}
      <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[var(--ui-text)]">کنترل نسخه و اجبار به آپدیت اپلیکیشن اندروید</h3>
              <p className="text-xs text-[var(--ui-text-muted)]">
                نسخه‌های با کد پایین‌تر از حداقل مجاز پاسخ HTTP 426 دریافت کرده و صفحه اجباری آپدیت را می‌بینند.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="p-2 rounded-lg border border-[var(--ui-border)] hover:bg-[var(--ui-surface-muted)]"
            title="بروزرسانی"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.forceUpdateEnabled}
            onChange={(e) => setCfg({ ...cfg, forceUpdateEnabled: e.target.checked })}
            className="w-4 h-4 accent-sky-600"
          />
          فعال‌سازی مسدودسازی نسخه‌های قدیمی و اجبار به آپدیت
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">حداقل کد نسخه مجاز (versionCode)</span>
            <input
              type="number"
              min={1}
              value={cfg.minAndroidVersionCode}
              onChange={(e) => setCfg({ ...cfg, minAndroidVersionCode: Number(e.target.value) || 1 })}
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">آخرین کد نسخه منتشرشده</span>
            <input
              type="number"
              min={1}
              value={cfg.latestAndroidVersionCode}
              onChange={(e) => setCfg({ ...cfg, latestAndroidVersionCode: Number(e.target.value) || 104 })}
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs md:col-span-2">
            <span className="font-medium text-[var(--ui-text-muted)]">لینک دانلود مستقیم نسخه جدید (APK یا استور)</span>
            <input
              type="url"
              dir="ltr"
              value={cfg.androidUpdateUrl}
              onChange={(e) => setCfg({ ...cfg, androidUpdateUrl: e.target.value })}
              placeholder="https://ts.azmoongram.ir/downloads/tarrahsoal.apk"
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs md:col-span-2">
            <span className="font-medium text-[var(--ui-text-muted)]">پیام نمایش‌داده‌شده روی صفحه آپدیت</span>
            <textarea
              rows={2}
              value={cfg.androidUpdateMessage}
              onChange={(e) => setCfg({ ...cfg, androidUpdateMessage: e.target.value })}
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            />
          </label>
        </div>
      </section>

      {/* 2. API Official App Security */}
      <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[var(--ui-text)]">امنیت اختصاصی API (محدودسازی به اپلیکیشن رسمی)</h3>
            <p className="text-xs text-[var(--ui-text-muted)]">
              بررسی شناسه اپلیکیشن و امضای زمانی HMAC-SHA256 با پنجره ۵ دقیقه‌ای برای جلوگیری از اتصال غیرمجاز و Replay Attack.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.onlyOfficialAppId}
              onChange={(e) => setCfg({ ...cfg, onlyOfficialAppId: e.target.checked })}
              className="w-4 h-4 accent-emerald-600"
            />
            فقط درخواست‌های دارای شناسه رسمی <code dir="ltr" className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">com.blpsoftar.tarahsoal</code> مجاز باشند
          </label>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.requireAppSignature}
              onChange={(e) => setCfg({ ...cfg, requireAppSignature: e.target.checked })}
              className="w-4 h-4 accent-emerald-600"
            />
            الزامی کردن امضای رمزنگاری‌شده HMAC-SHA256 در هدر درخواست‌ها
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">
              کلید مشترک امضای API {cfg.hasAppSignatureSecret ? '(کلید فعلی در سرور تنظیم شده)' : '(هنوز تنظیم نشده)'}
            </span>
            <button
              type="button"
              onClick={generateRandomSecret}
              className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
            >
              <KeyRound className="w-3.5 h-3.5" />
              تولید کلید تصادفی
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={newSecret}
              onChange={(e) => setNewSecret(e.target.value)}
              placeholder={cfg.hasAppSignatureSecret ? 'برای تغییر، کلید جدید وارد کنید...' : 'کلید امنیتی جدید...'}
              className="flex-1 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-xs font-mono"
            />
            {newSecret && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(newSecret);
                  showToast('ok', 'کلید کپی شد. قبل از فعال‌سازی در اپلیکیشن هم قرار دهید.');
                }}
                className="px-3 rounded-xl border border-[var(--ui-border)] hover:bg-[var(--ui-surface-muted)]"
                title="کپی کلید"
              >
                <Copy className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            نکته امنیتی: پیش از روشن کردن «الزامی کردن امضا»، همان کلید را در فایل تنظیمات اندروید (<code dir="ltr">APP_SIGNATURE_SECRET</code>) نیز قرار دهید. برای امنیت کامل در نسخه انتشار گوگل‌پلی از Play Integrity API استفاده کنید.
          </p>
        </div>
      </section>

      {/* 3. Push Notification Settings */}
      <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[var(--ui-text)]">تنظیمات پوش نوتیفیکیشن (Firebase FCM)</h3>
              <p className="text-xs text-[var(--ui-text-muted)]">
                تعداد دستگاه‌های ثبت‌شده: <strong>{toPersianDigits(String(cfg.registeredDevices))}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveConfig}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-bold disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            ذخیره همه تنظیمات
          </button>
        </div>

        <label className="flex items-center gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.fcmEnabled}
            onChange={(e) => setCfg({ ...cfg, fcmEnabled: e.target.checked })}
            className="w-4 h-4 accent-amber-600"
          />
          فعال‌سازی ارسال پوش نوتیفیکیشن اینترنتی (FCM)
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">شناسه پروژه Firebase (اختیاری)</span>
            <input
              type="text"
              dir="ltr"
              value={cfg.fcmProjectId}
              onChange={(e) => setCfg({ ...cfg, fcmProjectId: e.target.value })}
              placeholder="tarrah-soal-app"
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">
              کلید سرور FCM {cfg.hasFcmServerKey ? '(ذخیره شده)' : '(اختیاری)'}
            </span>
            <input
              type="password"
              dir="ltr"
              value={newFcmKey}
              onChange={(e) => setNewFcmKey(e.target.value)}
              placeholder={cfg.hasFcmServerKey ? 'برای جایگزینی وارد کنید...' : 'کلید سرور FCM'}
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            />
          </label>
        </div>
      </section>

      {/* 4. Broadcast Notification Composer */}
      <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 space-y-4">
        <h3 className="font-bold text-sm text-[var(--ui-text)]">ارسال اعلان جدید به اپلیکیشن</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.target.value)}
            placeholder="عنوان اعلان (مثلاً: انتشار نسخه جدید)"
            className="md:col-span-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
          />
          <select
            value={notifRole}
            onChange={(e) => setNotifRole(e.target.value as 'all' | 'teacher' | 'admin')}
            className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
          >
            <option value="all">همه کاربران</option>
            <option value="teacher">فقط معلمان</option>
            <option value="admin">فقط مدیران</option>
          </select>
          <textarea
            rows={3}
            value={notifBody}
            onChange={(e) => setNotifBody(e.target.value)}
            placeholder="متن پیام اعلان..."
            className="md:col-span-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
          />
          <input
            type="url"
            dir="ltr"
            value={notifLink}
            onChange={(e) => setNotifLink(e.target.value)}
            placeholder="لینک اختیاری (https://...)"
            className="md:col-span-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={sending}
            onClick={handleSendNotification}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-bold disabled:opacity-60"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            ارسال اعلان به اپ
          </button>
        </div>

        {history.length > 0 && (
          <div className="pt-3 border-t border-[var(--ui-border)] space-y-2">
            <div className="text-xs font-bold text-[var(--ui-text-muted)]">تاریخچه آخرین اعلان‌های ارسالی</div>
            {history.slice(0, 10).map((item) => (
              <div key={item.id} className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-xs text-[var(--ui-text)]">{item.title}</div>
                  <div className="text-xs text-[var(--ui-text-muted)] mt-0.5">{item.body}</div>
                </div>
                <span className="text-[10px] shrink-0 px-2 py-0.5 rounded-full bg-white border border-[var(--ui-border)] text-[var(--ui-text-muted)]">
                  {item.targetRole === 'all' ? 'همه' : item.targetRole === 'teacher' ? 'معلمان' : 'مدیران'}
                  {item.fcmSent > 0 ? ` • FCM: ${toPersianDigits(String(item.fcmSent))}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
