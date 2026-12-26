import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { apiJson } from '../utils/authClient';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import { CLOUDFLARE_WORKER_SOURCE, downloadCloudflareWorkerScript } from '../utils/cloudflareWorkerTemplate';
import { TELEGRAM_SERVERLESS_SOURCE, downloadTelegramServerlessScript } from '../utils/telegramServerlessTemplate';

type PushDeliveryMode = 'auto' | 'direct' | 'worker' | 'telegram';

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
  fcmDeliveryMode: PushDeliveryMode;
  fcmWorkerUrl: string;
  hasFcmWorkerSecret: boolean;
  fcmProjectId: string;
  hasFcmServerKey: boolean;
  telegramRelayEnabled: boolean;
  telegramChatId: string;
  registeredDevices: number;
}

interface ChannelsTestResult {
  ok: boolean;
  direct: { reachable: boolean; status: number; latencyMs: number; error: string };
  worker: {
    configured: boolean;
    ok: boolean;
    latencyMs: number;
    fcmV1Ready: boolean;
    fcmLegacyReady: boolean;
    telegramReady: boolean;
    error: string;
  };
  telegram: { enabled: boolean; hasChatId: boolean; workerReady: boolean };
}

interface SendChannelResults {
  direct: { attempted: boolean; ok: boolean; sent: number; latencyMs: number; error: string };
  worker: { attempted: boolean; ok: boolean; sent: number; batches: number; latencyMs: number; error: string };
  telegram: { attempted: boolean; ok: boolean; sent: number; error: string };
  inApp: { ok: boolean };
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
    latestAndroidVersionCode: 107,
    forceUpdateEnabled: false,
    androidUpdateUrl: 'https://ts.azmoongram.ir/',
    androidUpdateMessage: 'نسخه جدید اپلیکیشن طراح سوال منتشر شده است. لطفاً برای ادامه استفاده به‌روزرسانی کنید.',
    requireAppSignature: false,
    onlyOfficialAppId: false,
    hasAppSignatureSecret: false,
    fcmEnabled: false,
    fcmDeliveryMode: 'auto',
    fcmWorkerUrl: '',
    hasFcmWorkerSecret: false,
    fcmProjectId: '',
    hasFcmServerKey: false,
    telegramRelayEnabled: false,
    telegramChatId: '',
    registeredDevices: 0,
  });
  const [newSecret, setNewSecret] = useState('');
  const [newWorkerSecret, setNewWorkerSecret] = useState('');
  const [newFcmKey, setNewFcmKey] = useState('');
  const [testingChannels, setTestingChannels] = useState(false);
  const [channelsTest, setChannelsTest] = useState<ChannelsTestResult | null>(null);
  const [lastSendReport, setLastSendReport] = useState<SendChannelResults | null>(null);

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

  const generateWorkerSecret = () => {
    const arr = new Uint8Array(24);
    window.crypto.getRandomValues(arr);
    const hex = Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setNewWorkerSecret(hex);
  };

  const handleTestAllChannels = async () => {
    setTestingChannels(true);
    setChannelsTest(null);
    try {
      const res = await apiJson<ChannelsTestResult>('/api/admin/app-config/test-channels', {
        method: 'POST',
        body: JSON.stringify({
          fcmWorkerUrl: cfg.fcmWorkerUrl.trim(),
          fcmWorkerSecret: newWorkerSecret.trim(),
        }),
      });
      setChannelsTest(res);
      const summary: string[] = [];
      summary.push(res.direct.reachable ? 'گوگل مستقیم باز است' : 'گوگل مستقیم محدود/بسته است');
      if (res.worker.configured) {
        summary.push(res.worker.ok ? 'کلودفلر ورکر آنلاین' : 'کلودفلر ورکر خطا داد');
      }
      showToast(res.direct.reachable || res.worker.ok ? 'ok' : 'err', summary.join(' • '));
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'خطا در تست مسیرهای ارسال');
    } finally {
      setTestingChannels(false);
    }
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        minAndroidVersionCode: Number(cfg.minAndroidVersionCode) || 1,
        latestAndroidVersionCode: Number(cfg.latestAndroidVersionCode) || 107,
        forceUpdateEnabled: cfg.forceUpdateEnabled,
        androidUpdateUrl: cfg.androidUpdateUrl.trim(),
        androidUpdateMessage: cfg.androidUpdateMessage.trim(),
        requireAppSignature: cfg.requireAppSignature,
        onlyOfficialAppId: cfg.onlyOfficialAppId,
        fcmEnabled: cfg.fcmEnabled,
        fcmDeliveryMode: cfg.fcmDeliveryMode,
        fcmWorkerUrl: cfg.fcmWorkerUrl.trim(),
        fcmProjectId: cfg.fcmProjectId.trim(),
        telegramRelayEnabled: cfg.telegramRelayEnabled,
        telegramChatId: cfg.telegramChatId.trim(),
      };
      if (newSecret.trim()) payload.appSignatureSecret = newSecret.trim();
      if (newWorkerSecret.trim()) payload.fcmWorkerSecret = newWorkerSecret.trim();
      if (newFcmKey.trim()) payload.fcmLegacyServerKey = newFcmKey.trim();

      await apiJson('/api/admin/app-config', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setNewSecret('');
      setNewWorkerSecret('');
      setNewFcmKey('');
      showToast('ok', 'تنظیمات نسخه، امنیت API و مسیرهای ارسال اعلان ذخیره شد.');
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
    setLastSendReport(null);
    try {
      const res = await apiJson<{
        ok: boolean;
        fcmSent?: number;
        telegramSent?: number;
        deliveryMode?: string;
        relayError?: string;
        channelResults?: SendChannelResults;
      }>('/api/admin/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          title: notifTitle.trim(),
          body: notifBody.trim(),
          targetRole: notifRole,
          linkUrl: notifLink.trim(),
        }),
      });
      if (res?.channelResults) setLastSendReport(res.channelResults);
      setNotifTitle('');
      setNotifBody('');
      setNotifLink('');
      const fcmCount = res?.fcmSent ?? 0;
      const tgCount = res?.telegramSent ?? 0;
      const parts: string[] = ['اعلان در سرور ثبت شد'];
      if (fcmCount > 0) parts.push(`FCM: ${toPersianDigits(String(fcmCount))} دستگاه`);
      if (tgCount > 0) parts.push('تلگرام ارسال شد');
      if (res?.relayError) parts.push(`هشدار: ${res.relayError}`);
      showToast(res?.relayError && fcmCount === 0 && tgCount === 0 ? 'err' : 'ok', parts.join(' • '));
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

      {/* 3. Push Notification Settings (All 3 Channels + Live Probe) */}
      <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[var(--ui-text)]">مدیریت ۳ مسیر ارسال اعلان (مستقیم + کلودفلر ورکر + تلگرام سرورلس)</h3>
              <p className="text-xs text-[var(--ui-text-muted)]">
                دستگاه‌های ثبت‌شده FCM: <strong>{toPersianDigits(String(cfg.registeredDevices))}</strong>
                {' • '}
                دسته‌بندی ۴۰تایی و تایم‌اوت کوتاه بدون هنگ سرور
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={testingChannels}
              onClick={handleTestAllChannels}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 px-3 py-2 text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {testingChannels ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
              تست زنده همه مسیرها
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveConfig}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              ذخیره همه تنظیمات
            </button>
          </div>
        </div>

        {/* Live 3-Channel Diagnostic Cards */}
        {channelsTest && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div
              className={`rounded-xl border p-3 ${
                channelsTest.direct.reachable
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {channelsTest.direct.reachable ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                ۱. اتصال مستقیم Google FCM
              </div>
              <div className="mt-1 opacity-90 text-[11px]">
                {channelsTest.direct.reachable
                  ? `باز و در دسترس (${toPersianDigits(String(channelsTest.direct.latencyMs))}ms • HTTP ${channelsTest.direct.status})`
                  : channelsTest.direct.error || 'مسدود یا تایم‌اوت'}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                channelsTest.worker.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : channelsTest.worker.configured
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {channelsTest.worker.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Cloud className="w-4 h-4 opacity-70" />
                )}
                ۲. رله Cloudflare Worker
              </div>
              <div className="mt-1 opacity-90 text-[11px]">
                {channelsTest.worker.ok
                  ? `آنلاین (${toPersianDigits(String(channelsTest.worker.latencyMs))}ms) • FCM v1: ${channelsTest.worker.fcmV1Ready ? 'بله' : 'خیر'}`
                  : channelsTest.worker.error || 'تنظیم نشده'}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                channelsTest.telegram.workerReady
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {channelsTest.telegram.workerReady ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Send className="w-4 h-4 opacity-70" />
                )}
                ۳. تلگرام / Serverless Bot
              </div>
              <div className="mt-1 opacity-90 text-[11px]">
                {channelsTest.telegram.workerReady
                  ? 'آماده ارسال همزمان از ورکر'
                  : 'قابل استفاده با فایل آماده Telegram Serverless'}
              </div>
            </div>
          </div>
        )}

        {/* 4 Delivery Modes */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {(
            [
              ['auto', 'خودکار (پیشنهادی)', 'مستقیم ← ورکر ۴۰تایی ← تلگرام'],
              ['direct', 'فقط مستقیم Google', 'مناسب سرور بدون تحریم'],
              ['worker', 'فقط Cloudflare Worker', 'مناسب سرور ایران (بسته ۴۰تایی)'],
              ['telegram', 'فقط تلگرام', 'ارسال به کانال/گروه از ورکر'],
            ] as Array<[PushDeliveryMode, string, string]>
          ).map(([mode, title, sub]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setCfg({ ...cfg, fcmDeliveryMode: mode })}
              className={`p-2.5 rounded-xl border text-right text-xs transition-colors cursor-pointer ${
                cfg.fcmDeliveryMode === mode
                  ? 'border-sky-500 bg-sky-50 text-sky-900 font-bold'
                  : 'border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]'
              }`}
            >
              <div>{title}</div>
              <div className="text-[10px] font-normal opacity-80 mt-0.5">{sub}</div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.fcmEnabled}
              onChange={(e) => setCfg({ ...cfg, fcmEnabled: e.target.checked })}
              className="w-4 h-4 accent-amber-600"
            />
            ارسال پوش نوتیفیکیشن اپلیکیشن (FCM)
          </label>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.telegramRelayEnabled}
              onChange={(e) => setCfg({ ...cfg, telegramRelayEnabled: e.target.checked })}
              className="w-4 h-4 accent-sky-600"
            />
            انتشار همزمان در کانال/گروه تلگرام
          </label>
        </div>

        {/* Ready-to-use scripts for Option 2 (Cloudflare Worker) & Option 3 (Telegram Serverless) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-900">مسیر ۲: کد آماده Cloudflare Worker</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(CLOUDFLARE_WORKER_SOURCE);
                    showToast('ok', 'کد Cloudflare Worker کپی شد.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> کپی
                </button>
                <button
                  type="button"
                  onClick={downloadCloudflareWorkerScript}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
                >
                  <Download className="w-3 h-3" /> دانلود
                </button>
              </div>
            </div>
            <input
              type="url"
              dir="ltr"
              value={cfg.fcmWorkerUrl}
              onChange={(e) => setCfg({ ...cfg, fcmWorkerUrl: e.target.value })}
              placeholder="https://tarahsoal-push-relay.YOUR-SUBDOMAIN.workers.dev/send"
              className="w-full rounded-lg border border-[var(--ui-border)] bg-white px-2.5 py-1.5 text-xs font-mono"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                dir="ltr"
                value={newWorkerSecret}
                onChange={(e) => setNewWorkerSecret(e.target.value)}
                placeholder={cfg.hasFcmWorkerSecret ? 'کلید مشترک ذخیره شده (برای تغییر وارد کنید)' : 'کلید مشترک WORKER_RELAY_SECRET'}
                className="flex-1 rounded-lg border border-[var(--ui-border)] bg-white px-2.5 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={generateWorkerSecret}
                className="px-2.5 rounded-lg border border-sky-300 bg-white text-[11px] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
                title="تولید کلید تصادفی"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
              {newWorkerSecret && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(newWorkerSecret);
                    showToast('ok', 'کلید ورکر کپی شد.');
                  }}
                  className="px-2.5 rounded-lg border border-[var(--ui-border)] bg-white hover:bg-slate-50 cursor-pointer"
                  title="کپی کلید"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-indigo-900">مسیر ۳: ربات Telegram Serverless</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(TELEGRAM_SERVERLESS_SOURCE);
                    showToast('ok', 'کد آماده Telegram Serverless کپی شد.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> کپی
                </button>
                <button
                  type="button"
                  onClick={downloadTelegramServerlessScript}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                >
                  <Download className="w-3 h-3" /> دانلود
                </button>
              </div>
            </div>
            <input
              type="text"
              dir="ltr"
              value={cfg.telegramChatId}
              onChange={(e) => setCfg({ ...cfg, telegramChatId: e.target.value })}
              placeholder="@tarahsoal_channel یا -100123456789"
              className="w-full rounded-lg border border-[var(--ui-border)] bg-white px-2.5 py-1.5 text-xs font-mono"
            />
            <p className="text-[11px] text-indigo-900/80 leading-relaxed">
              کد بالا مستقیم روی زیرساخت تلگرام اجرا می‌شود و با دستور <code dir="ltr">/push عنوان | متن</code> بدون تحریم به FCM و کانال تلگرام ارسال می‌کند.
            </p>
          </div>
        </div>

        {/* Direct FCM credentials (used by Option 1 & Auto-Fallback) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">شناسه پروژه Firebase (اختیاری)</span>
            <input
              type="text"
              dir="ltr"
              value={cfg.fcmProjectId}
              onChange={(e) => setCfg({ ...cfg, fcmProjectId: e.target.value })}
              placeholder="tarrah-soal-app"
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-xs font-mono"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--ui-text-muted)]">
              کلید مستقیم سرور FCM {cfg.hasFcmServerKey ? '(ذخیره شده)' : '(اختیاری — برای مسیر ۱)'}
            </span>
            <input
              type="password"
              dir="ltr"
              value={newFcmKey}
              onChange={(e) => setNewFcmKey(e.target.value)}
              placeholder={cfg.hasFcmServerKey ? 'برای جایگزینی وارد کنید...' : 'کلید سرور FCM مستقیم'}
              className="w-full rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-xs font-mono"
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

        {/* Per-channel live delivery confirmation report */}
        {lastSendReport && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 p-2.5">
              <div className="font-bold">زنگوله و پس‌زمینه اپ</div>
              <div className="mt-0.5">ثبت و آماده دریافت ✅</div>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                lastSendReport.direct.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : lastSendReport.direct.attempted
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <div className="font-bold">مستقیم Google FCM</div>
              <div className="mt-0.5">
                {lastSendReport.direct.ok
                  ? `موفق (${toPersianDigits(String(lastSendReport.direct.sent))} دستگاه)`
                  : lastSendReport.direct.attempted
                    ? lastSendReport.direct.error || 'خطا'
                    : 'استفاده نشد'}
              </div>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                lastSendReport.worker.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : lastSendReport.worker.attempted
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <div className="font-bold">Cloudflare Worker</div>
              <div className="mt-0.5">
                {lastSendReport.worker.ok
                  ? `موفق (${toPersianDigits(String(lastSendReport.worker.batches))} بسته • ${toPersianDigits(String(lastSendReport.worker.sent))} دستگاه)`
                  : lastSendReport.worker.attempted
                    ? lastSendReport.worker.error || 'خطا'
                    : 'استفاده نشد'}
              </div>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                lastSendReport.telegram.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : lastSendReport.telegram.attempted
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <div className="font-bold">کانال/ربات تلگرام</div>
              <div className="mt-0.5">
                {lastSendReport.telegram.ok
                  ? 'ارسال شد ✅'
                  : lastSendReport.telegram.attempted
                    ? lastSendReport.telegram.error || 'خطا'
                    : 'استفاده نشد'}
              </div>
            </div>
          </div>
        )}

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
