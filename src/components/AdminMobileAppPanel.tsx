import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { apiJson } from '../utils/authClient';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import { CLOUDFLARE_WORKER_SOURCE, downloadCloudflareWorkerScript } from '../utils/cloudflareWorkerTemplate';
import { TELEGRAM_SERVERLESS_SOURCE, downloadTelegramServerlessScript } from '../utils/telegramServerlessTemplate';

type PushDeliveryMode = 'worker' | 'telegram';

interface AppConfigState {
  minAndroidVersionCode: number;
  latestAndroidVersionCode: number;
  forceUpdateEnabled: boolean;
  androidUpdateUrl: string;
  androidUpdateMessage: string;
  requireAppSignature: boolean;
  onlyOfficialAppId: boolean;
  hasAppSignatureSecret: boolean;
  fcmDeliveryMode: PushDeliveryMode;
  fcmWorkerUrl: string;
  hasFcmWorkerSecret: boolean;
  telegramRelayEnabled: boolean;
  telegramChatId: string;
  registeredDevices: number;
}

interface ChannelsTestResult {
  ok: boolean;
  worker: {
    configured: boolean;
    ok: boolean;
    latencyMs: number;
    fcmV1Ready?: boolean;
    telegramReady: boolean;
    hasDefaultTelegramChatId?: boolean;
    error: string;
  };
  telegram: { enabled: boolean; hasChatId: boolean; workerReady: boolean };
}

interface SendChannelResults {
  worker: { attempted: boolean; ok: boolean; sent: number; failed?: number; batches: number; latencyMs: number; error: string };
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
  fcmFailed?: number;
  workerBatches?: number;
  telegramStatus?: string;
  telegramError?: string;
  createdAt: string;
}

export const AdminMobileAppPanel: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [cfg, setCfg] = useState<AppConfigState>({
    minAndroidVersionCode: 1,
    latestAndroidVersionCode: 113,
    forceUpdateEnabled: false,
    androidUpdateUrl: 'https://ts.azmoongram.ir/',
    androidUpdateMessage: 'نسخه جدید اپلیکیشن طراح سوال منتشر شده است. لطفاً برای ادامه استفاده به‌روزرسانی کنید.',
    requireAppSignature: false,
    onlyOfficialAppId: false,
    hasAppSignatureSecret: false,
    fcmDeliveryMode: 'worker',
    fcmWorkerUrl: '',
    hasFcmWorkerSecret: false,
    telegramRelayEnabled: true,
    telegramChatId: '',
    registeredDevices: 0,
  });
  const [newSecret, setNewSecret] = useState('');
  const [newWorkerSecret, setNewWorkerSecret] = useState('');
  const [testingChannels, setTestingChannels] = useState(false);
  const [channelsTest, setChannelsTest] = useState<ChannelsTestResult | null>(null);
  const [lastSendReport, setLastSendReport] = useState<SendChannelResults | null>(null);

  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifRole, setNotifRole] = useState<'all' | 'teacher' | 'admin'>('all');
  const [notifActionType, setNotifActionType] = useState<'url' | 'app'>('url');
  const [notifLink, setNotifLink] = useState('');
  const [notifAppTarget, setNotifAppTarget] = useState('app://dashboard');
  const [history, setHistory] = useState<AppNotificationRow[]>([]);
  const [histQuery, setHistQuery] = useState('');
  const [histRoleFilter, setHistRoleFilter] = useState<'all' | 'teacher' | 'admin' | 'broadcast'>('broadcast');
  const [histChannelFilter, setHistChannelFilter] = useState<'all' | 'fcm' | 'telegram' | 'error'>('all');
  const [selectedNotif, setSelectedNotif] = useState<AppNotificationRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AppNotificationRow | null>(null);
  const [busyNotifId, setBusyNotifId] = useState<string | null>(null);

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
      if (res.worker.configured) {
        summary.push(res.worker.ok ? 'کلودفلر ورکر آنلاین' : 'کلودفلر ورکر خطا داد');
        summary.push(res.telegram.workerReady ? 'توکن تلگرام آماده' : 'توکن تلگرام روی ورکر تنظیم نشده');
      } else {
        summary.push('آدرس کلودفلر ورکر ثبت نشده');
      }
      showToast(res.worker.ok ? 'ok' : 'err', summary.join(' • '));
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
        latestAndroidVersionCode: Number(cfg.latestAndroidVersionCode) || 113,
        forceUpdateEnabled: cfg.forceUpdateEnabled,
        androidUpdateUrl: cfg.androidUpdateUrl.trim(),
        androidUpdateMessage: cfg.androidUpdateMessage.trim(),
        requireAppSignature: cfg.requireAppSignature,
        onlyOfficialAppId: cfg.onlyOfficialAppId,
        fcmDeliveryMode: cfg.fcmDeliveryMode,
        fcmWorkerUrl: cfg.fcmWorkerUrl.trim(),
        telegramRelayEnabled: cfg.telegramRelayEnabled,
        telegramChatId: cfg.telegramChatId.trim(),
      };
      if (newSecret.trim()) payload.appSignatureSecret = newSecret.trim();
      if (newWorkerSecret.trim()) payload.fcmWorkerSecret = newWorkerSecret.trim();

      await apiJson('/api/admin/app-config', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setNewSecret('');
      setNewWorkerSecret('');
      showToast('ok', 'تنظیمات نسخه، امنیت API، Cloudflare Worker و تلگرام ذخیره شد.');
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
      const resolvedLinkUrl = notifActionType === 'app' ? notifAppTarget : notifLink.trim();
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
          linkUrl: resolvedLinkUrl,
        }),
      });
      if (res?.channelResults) setLastSendReport(res.channelResults);
      setNotifTitle('');
      setNotifBody('');
      setNotifLink('');
      const fcmCount = res?.fcmSent ?? 0;
      const tgCount = res?.telegramSent ?? 0;
      const parts: string[] = ['اعلان ثبت شد'];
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

  const handleResendNotification = async (item: AppNotificationRow) => {
    setBusyNotifId(item.id);
    try {
      const res = await apiJson<{
        ok: boolean;
        fcmSent?: number;
        telegramSent?: number;
        relayError?: string;
        channelResults?: SendChannelResults;
      }>(`/api/admin/notifications/${encodeURIComponent(item.id)}/resend`, {
        method: 'POST',
      });
      if (res?.channelResults) setLastSendReport(res.channelResults);
      const fcmCount = res?.fcmSent ?? 0;
      const tgCount = res?.telegramSent ?? 0;
      const parts: string[] = ['ارسال مجدد انجام شد'];
      if (fcmCount > 0) parts.push(`FCM: ${toPersianDigits(String(fcmCount))} دستگاه`);
      if (tgCount > 0) parts.push('تلگرام ارسال شد');
      if (res?.relayError) parts.push(`هشدار: ${res.relayError}`);
      showToast(res?.relayError && fcmCount === 0 && tgCount === 0 ? 'err' : 'ok', parts.join(' · '));
      setSelectedNotif(null);
      await loadAll();
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'خطا در ارسال مجدد اعلان');
    } finally {
      setBusyNotifId(null);
    }
  };

  const handleConfirmDeleteNotification = async () => {
    if (!pendingDelete) return;
    setBusyNotifId(pendingDelete.id);
    try {
      await apiJson<{ ok: boolean }>(`/api/admin/notifications/${encodeURIComponent(pendingDelete.id)}`, {
        method: 'DELETE',
      });
      setHistory((prev) => prev.filter((row) => row.id !== pendingDelete.id));
      if (selectedNotif?.id === pendingDelete.id) setSelectedNotif(null);
      showToast('ok', 'اعلان انتخاب‌شده از تاریخچه حذف شد.');
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'خطا در حذف اعلان');
    } finally {
      setBusyNotifId(null);
      setPendingDelete(null);
    }
  };

  const notifStats = useMemo(() => {
    const total = history.length;
    const fcmTotal = history.reduce((sum, r) => sum + (Number(r.fcmSent) || 0), 0);
    const tgSentCount = history.filter((r) => r.telegramStatus === 'sent').length;
    const errorCount = history.filter(
      (r) => (Number(r.fcmFailed) || 0) > 0 || r.telegramStatus === 'failed'
    ).length;
    return { total, fcmTotal, tgSentCount, errorCount };
  }, [history]);

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (histRoleFilter !== 'broadcast' && item.targetRole !== histRoleFilter) return false;
      if (histChannelFilter === 'fcm' && (Number(item.fcmSent) || 0) <= 0) return false;
      if (histChannelFilter === 'telegram' && item.telegramStatus !== 'sent') return false;
      if (
        histChannelFilter === 'error' &&
        !((Number(item.fcmFailed) || 0) > 0 || item.telegramStatus === 'failed')
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, histQuery, histRoleFilter, histChannelFilter]);

  const formatNotifDate = (iso: string) => {
    if (!iso) return '—';
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return toPersianDigits(iso.slice(0, 16).replace('T', ' '));
    try {
      const dateStr = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
      const timeStr = new Intl.DateTimeFormat('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d);
      return `${dateStr} · ${timeStr}`;
    } catch {
      return toPersianDigits(iso.slice(0, 16).replace('T', ' '));
    }
  };

  const roleLabel = (role: string) =>
    role === 'all' ? 'همه کاربران' : role === 'teacher' ? 'معلمان' : 'مدیران';

  const safeHref = (raw: string) => (/^https?:\/\//i.test(raw.trim()) ? raw.trim() : '');
  const isInAppTarget = (raw: string) => /^app:\/\//i.test(raw.trim());
  const inAppTargetLabel = (raw: string): string => {
    const t = raw.trim().toLowerCase();
    switch (t) {
      case 'app://notifications':
        return 'صندوق اعلان‌ها';
      case 'app://exams':
      case 'app://builder':
        return 'آزمون‌ها و طراح سوال';
      case 'app://bank':
        return 'بانک سوالات عمومی';
      case 'app://colleagues':
        return 'همکاران و اشتراک‌گذاری';
      case 'app://plans':
        return 'پلن و اشتراک';
      case 'app://settings':
      case 'app://profile':
        return 'تنظیمات و پروفایل';
      default:
        return 'صفحه اصلی اپلیکیشن';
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

      {/* 3. Notification Delivery via Cloudflare Worker & Telegram */}
      <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[var(--ui-text)]">ارسال نوتیفیکیشن با Cloudflare Worker (FCM v1 + تلگرام)</h3>
              <p className="text-xs text-[var(--ui-text-muted)]">
                دستگاه‌های ثبت‌شده FCM: <strong>{toPersianDigits(String(cfg.registeredDevices))}</strong>
                {' • '}
                ارسال آنی حتی وقتی اپ بسته است (دسته‌های ۴۰تایی) + تلگرام روی کلودفلر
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
              تست زنده کلودفلر و تلگرام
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

        {/* Live 2-Channel Diagnostic Cards */}
        {channelsTest && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            <div
              className={`rounded-xl border p-3 ${
                channelsTest.worker.ok && channelsTest.worker.fcmV1Ready
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : channelsTest.worker.configured
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {channelsTest.worker.ok && channelsTest.worker.fcmV1Ready ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Cloud className="w-4 h-4 opacity-70" />
                )}
                ۱. رله Cloudflare Worker (FCM HTTP v1)
              </div>
              <div className="mt-1 opacity-90 text-[11px]">
                {channelsTest.worker.ok
                  ? `متصل (${toPersianDigits(String(channelsTest.worker.latencyMs))}ms) • FCM v1: ${channelsTest.worker.fcmV1Ready ? 'آماده' : 'FCM_SERVICE_ACCOUNT_JSON در Secrets ورکر نیست'}`
                  : channelsTest.worker.error || 'تنظیم نشده'}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                channelsTest.telegram.workerReady && channelsTest.telegram.hasChatId
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {channelsTest.telegram.workerReady && channelsTest.telegram.hasChatId ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Send className="w-4 h-4 opacity-70" />
                )}
                ۲. تلگرام (از طریق Cloudflare Worker)
              </div>
              <div className="mt-1 opacity-90 text-[11px]">
                {!channelsTest.telegram.enabled
                  ? 'تیک ارسال همزمان به تلگرام خاموش است'
                  : !channelsTest.telegram.workerReady
                    ? 'TELEGRAM_BOT_TOKEN در Secrets کلودفلر ورکر تنظیم نشده'
                    : !channelsTest.telegram.hasChatId
                      ? 'Telegram Chat ID خالی است'
                      : 'آماده ارسال آنی از طریق Cloudflare Worker'}
              </div>
            </div>
          </div>
        )}

        {/* 2 Delivery Modes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(
            [
              ['worker', 'Cloudflare Worker (پیش‌فرض)', 'اعلان درون‌برنامه‌ای + تلگرام از طریق کلودفلر'],
              ['telegram', 'فقط تلگرام (روی Cloudflare Worker)', 'ارسال مستقیم پیام به کانال/گروه از کلودفلر'],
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

        <label className="flex items-center gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.telegramRelayEnabled}
            onChange={(e) => setCfg({ ...cfg, telegramRelayEnabled: e.target.checked })}
            className="w-4 h-4 accent-sky-600"
          />
          فعال‌سازی انتشار همزمان در کانال/گروه تلگرام (پیش‌فرض روی Cloudflare Worker)
        </label>

        {/* Ready-to-use scripts for Cloudflare Worker & Telegram Serverless */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-900">تنظیمات رله Cloudflare Worker</span>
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
              <span className="text-xs font-bold text-indigo-900">تلگرام (از طریق کلودفلر / بات Serverless)</span>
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
              کافی است <code dir="ltr">TELEGRAM_BOT_TOKEN</code> را در Secrets کلودفلر ورکر بگذارید و ربات را ادمین کانال کنید؛ همه پیام‌ها بدون تحریم از طریق کلودفلر ارسال می‌شوند.
            </p>
          </div>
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
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={notifActionType}
              onChange={(e) => setNotifActionType(e.target.value as 'url' | 'app')}
              aria-label="مقصد کلیک روی اعلان"
              className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
            >
              <option value="url">مقصد: باز کردن لینک سایت در مرورگر</option>
              <option value="app">مقصد: باز کردن صفحه داخل اپلیکیشن</option>
            </select>
            {notifActionType === 'app' ? (
              <select
                value={notifAppTarget}
                onChange={(e) => setNotifAppTarget(e.target.value)}
                aria-label="انتخاب صفحه داخل اپلیکیشن"
                className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
              >
                <option value="app://dashboard">صفحه اصلی / داشبورد اپ</option>
                <option value="app://notifications">صندوق اعلان‌های اپ</option>
                <option value="app://exams">آزمون‌ها و طراح سوال</option>
                <option value="app://bank">بانک سوالات عمومی</option>
                <option value="app://colleagues">همکاران و اشتراک‌گذاری</option>
                <option value="app://plans">پلن و اشتراک</option>
                <option value="app://settings">تنظیمات و پروفایل</option>
              </select>
            ) : (
              <input
                type="url"
                dir="ltr"
                value={notifLink}
                onChange={(e) => setNotifLink(e.target.value)}
                placeholder="لینک اختیاری (https://...)"
                className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-sm"
              />
            )}
          </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 p-2.5">
              <div className="font-bold">گوشی اندروید (مستقیم از سرور)</div>
              <div className="mt-0.5">ثبت و آماده دریافت</div>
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
              <div className="font-bold">Cloudflare Worker → FCM</div>
              <div className="mt-0.5">
                {lastSendReport.worker.ok
                  ? `ارسال شد: ${toPersianDigits(String(lastSendReport.worker.sent))} دستگاه (${toPersianDigits(String(lastSendReport.worker.batches))} دسته)`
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
              <div className="font-bold">تلگرام (از طریق کلودفلر)</div>
              <div className="mt-0.5">
                {lastSendReport.telegram.ok
                  ? 'ارسال شد'
                  : lastSendReport.telegram.attempted
                    ? lastSendReport.telegram.error || 'خطا'
                    : 'تیک تلگرام خاموش است'}
              </div>
            </div>
          </div>
        )}

        {/* Full-Width Notification Analytics & Phone-Style History */}
        <div className="pt-5 border-t border-[var(--ui-border)] space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h4 className="text-base font-extrabold text-[var(--ui-text)]">تاریخچه و آمار نوتیفیکیشن‌های ارسال‌شده</h4>
              <p className="text-xs text-[var(--ui-text-muted)] mt-0.5 tabular-nums">
                نمایش {toPersianDigits(String(filteredHistory.length))} از {toPersianDigits(String(notifStats.total))} اعلان ثبت‌شده · هر کاربر حداکثر یک بار اعلان را دریافت می‌کند
              </p>
            </div>
            {(histQuery || histRoleFilter !== 'broadcast' || histChannelFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setHistQuery('');
                  setHistRoleFilter('broadcast');
                  setHistChannelFilter('all');
                }}
                className="text-xs font-semibold text-[#6f4ee0] hover:underline cursor-pointer whitespace-nowrap"
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>

          {/* 4-Column KPI + Visual Delivery Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-5 grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl border border-[var(--ui-border)] bg-gradient-to-br from-[#f3eefe] to-[var(--ui-surface)] dark:from-[#261f3a] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">کل اعلان‌ها</div>
                <div className="text-2xl font-extrabold text-[var(--ui-text)] mt-1">{toPersianDigits(String(notifStats.total))}</div>
                <div className="text-[10.5px] text-[#6f4ee0] font-semibold mt-0.5">ثبت‌شده در سرور</div>
              </div>
              <div className="rounded-2xl border border-[var(--ui-border)] bg-gradient-to-br from-[#e8f7f0] to-[var(--ui-surface)] dark:from-[#162d26] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">تحویل موفق FCM</div>
                <div className="text-2xl font-extrabold text-[#0f8459] mt-1">{toPersianDigits(String(notifStats.fcmTotal))}</div>
                <div className="text-[10.5px] text-[#0f8459] font-semibold mt-0.5">دستگاه منحصربه‌فرد</div>
              </div>
              <div className="rounded-2xl border border-[var(--ui-border)] bg-gradient-to-br from-[#fdf2e8] to-[var(--ui-surface)] dark:from-[#2f2119] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">تلگرام موفق</div>
                <div className="text-2xl font-extrabold text-[#c86c25] mt-1">{toPersianDigits(String(notifStats.tgSentCount))}</div>
                <div className="text-[10.5px] text-[#b36218] font-semibold mt-0.5">ارسال از کلودفلر</div>
              </div>
              <div className="rounded-2xl border border-[var(--ui-border)] bg-gradient-to-br from-[#fdeeef] to-[var(--ui-surface)] dark:from-[#301b22] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">اعلان دارای خطا</div>
                <div className="text-2xl font-extrabold text-[#c83344] mt-1">{toPersianDigits(String(notifStats.errorCount))}</div>
                <div className="text-[10.5px] text-[#a62534] font-semibold mt-0.5">
                  {notifStats.total > 0
                    ? `نرخ سلامت: ${toPersianDigits(String(Math.round(((notifStats.total - notifStats.errorCount) / notifStats.total) * 100)))}٪`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="xl:col-span-7 rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="text-xs font-bold text-[var(--ui-text)]">نمودار وضعیت ارسال اعلان‌های اخیر</div>
                <div className="flex items-center gap-3 text-[11px] text-[var(--ui-text-muted)]">
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#7c62e8]" />FCM موفق</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#10b981]" />تلگرام</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#e55365]" />خطا</span>
                </div>
              </div>
              {history.length === 0 ? (
                <div className="h-[116px] flex items-center justify-center text-xs text-[var(--ui-text-muted)]">
                  با ارسال اولین اعلان، نمودار تحویل اینجا رسم می‌شود.
                </div>
              ) : (
                (() => {
                  const chartItems = history.slice(0, 10).reverse();
                  const maxVal = Math.max(
                    1,
                    ...chartItems.map(
                      (r) =>
                        (Number(r.fcmSent) || 0) +
                        (r.telegramStatus === 'sent' ? 1 : 0) +
                        (Number(r.fcmFailed) || 0) +
                        (r.telegramStatus === 'failed' ? 1 : 0)
                    )
                  );
                  return (
                    <div className="h-[122px] flex items-end justify-between gap-2 px-1 pt-2 border-b border-[var(--ui-border)]">
                      {chartItems.map((r) => {
                        const fOk = Number(r.fcmSent) || 0;
                        const tOk = r.telegramStatus === 'sent' ? 1 : 0;
                        const errs = (Number(r.fcmFailed) || 0) + (r.telegramStatus === 'failed' ? 1 : 0);
                        const hPct = (v: number) => (v > 0 ? Math.max(12, Math.round((v / maxVal) * 88)) : 0);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedNotif(r)}
                            title={`${r.title} — FCM: ${fOk} | تلگرام: ${tOk} | خطا: ${errs}`}
                            className="flex-1 min-w-[20px] h-full flex flex-col items-center justify-end gap-1 group cursor-pointer"
                          >
                            <div className="w-full max-w-[34px] flex flex-col-reverse items-stretch gap-[2px] justify-start">
                              {fOk > 0 && (
                                <div
                                  className="rounded-sm bg-gradient-to-t from-[#6f4ee0] to-[#a792f5] transition-opacity group-hover:opacity-85"
                                  style={{ height: `${hPct(fOk)}px` }}
                                />
                              )}
                              {tOk > 0 && (
                                <div
                                  className="rounded-sm bg-[#10b981] transition-opacity group-hover:opacity-85"
                                  style={{ height: `${hPct(tOk)}px` }}
                                />
                              )}
                              {errs > 0 && (
                                <div
                                  className="rounded-sm bg-[#e55365] transition-opacity group-hover:opacity-85"
                                  style={{ height: `${hPct(errs)}px` }}
                                />
                              )}
                              {fOk === 0 && tOk === 0 && errs === 0 && (
                                <div className="rounded-sm bg-[var(--ui-border-strong)] h-[8px]" />
                              )}
                            </div>
                            <span className="text-[10px] text-[var(--ui-text-muted)] tabular-nums truncate max-w-full">
                              {toPersianDigits(String(r.id))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()
              )}
            </div>
          </div>

          {/* Roomy Search + Segmented Filter Controls */}
          <div className="space-y-2.5">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-[var(--ui-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="جستجو در عنوان یا متن کامل اعلان..."
                className="w-full rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] pr-10 pl-3 py-2.5 text-sm text-[var(--ui-text)]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)]">
                {(
                  [
                    { id: 'broadcast', label: 'همه مخاطبان' },
                    { id: 'all', label: 'همه کاربران' },
                    { id: 'teacher', label: 'معلمان' },
                    { id: 'admin', label: 'مدیران' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistRoleFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      histRoleFilter === opt.id
                        ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-xs border border-[var(--ui-border)]'
                        : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)]">
                {(
                  [
                    { id: 'all', label: 'همه وضعیت‌ها' },
                    { id: 'fcm', label: 'FCM موفق' },
                    { id: 'telegram', label: 'تلگرام' },
                    { id: 'error', label: 'دارای خطا' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistChannelFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      histChannelFilter === opt.id
                        ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-xs border border-[var(--ui-border)]'
                        : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] py-12 px-4 text-center space-y-2">
              <Bell className="w-7 h-7 mx-auto text-[#7c62e8] opacity-70" />
              <div className="text-sm font-bold text-[var(--ui-text)]">
                {history.length === 0 ? 'هنوز اعلانی ارسال نشده است' : 'اعلانی با این فیلتر یافت نشد'}
              </div>
              <p className="text-xs text-[var(--ui-text-muted)]">
                {history.length === 0
                  ? 'اولین اعلان خود را از فرم بالا ارسال کنید تا کارت اعلان و گزارش تحویل اینجا نمایش داده شود.'
                  : 'عبارت جستجو یا فیلترهای انتخاب‌شده را تغییر دهید.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 items-stretch">
              {filteredHistory.map((item) => {
                const fcmSent = Number(item.fcmSent) || 0;
                const fcmFailed = Number(item.fcmFailed) || 0;
                const tgStatus = item.telegramStatus || 'skipped';
                const isBusy = busyNotifId === item.id;
                const href = safeHref(item.linkUrl);
                return (
                  <article
                    key={item.id}
                    className="h-full min-w-0 rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] hover:border-[#8D71F4] hover:-translate-y-0.5 shadow-xs hover:shadow-md transition-all p-3.5 flex flex-col gap-2.5"
                  >
                    {/* Compact Card Header */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7455e6] to-[#e8844c] text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5 text-[10px] text-[var(--ui-text-muted)]">
                          <span className="font-bold text-[#6f4ee0] truncate">طراح سوال</span>
                          <span className="tabular-nums shrink-0">{formatNotifDate(item.createdAt)}</span>
                        </div>
                        <h5
                          className="text-[13.5px] font-extrabold text-[var(--ui-text)] leading-snug truncate mt-0.5"
                          title={item.title}
                        >
                          {item.title}
                        </h5>
                      </div>
                    </div>

                    {/* Compact Clamped Body Text */}
                    <div
                      className="rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] px-3 py-2 text-[12.5px] leading-relaxed text-[var(--ui-text)] whitespace-pre-wrap break-words line-clamp-3 min-h-[44px]"
                      title={item.body}
                    >
                      {item.body}
                    </div>

                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        title={href}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6f4ee0] bg-[#f3eefe]/70 border border-[#d1c1fa] rounded-lg px-2.5 py-1 hover:underline max-w-full self-start min-w-0"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{href}</span>
                      </a>
                    ) : isInAppTarget(item.linkUrl) ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f3eefe] text-[#5e3fd3] border border-[#d1c1fa] text-[11px] font-semibold max-w-full self-start">
                        <Smartphone className="w-3 h-3 shrink-0" />
                        <span className="truncate">اپ: {inAppTargetLabel(item.linkUrl)}</span>
                      </span>
                    ) : null}

                    {/* Compact Footer pinned to bottom */}
                    <div className="mt-auto flex flex-col gap-2 pt-2 border-t border-[var(--ui-border)]">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] tabular-nums">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#fff3eb] text-[#b35a19] border border-[#f5cfb3] font-semibold">
                          {roleLabel(item.targetRole)}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border font-semibold ${
                            fcmSent > 0
                              ? 'bg-[#f3eefe] text-[#5e3fd3] border-[#d1c1fa]'
                              : 'bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] border-[var(--ui-border)]'
                          }`}
                        >
                          FCM: {toPersianDigits(String(fcmSent))}
                        </span>
                        {fcmFailed > 0 && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#fdeeef] text-[#b42636] border border-[#f4c3c9] font-semibold">
                            خطا: {toPersianDigits(String(fcmFailed))}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border font-semibold ${
                            tgStatus === 'sent'
                              ? 'bg-[#e8f7f0] text-[#0f8459] border-[#b5e4ce]'
                              : tgStatus === 'failed'
                                ? 'bg-[#fdeeef] text-[#b42636] border-[#f4c3c9]'
                                : 'bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] border-[var(--ui-border)]'
                          }`}
                        >
                          تلگرام: {tgStatus === 'sent' ? 'موفق' : tgStatus === 'failed' ? 'خطا' : 'خاموش'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedNotif(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[11px] font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" /> جزئیات
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleResendNotification(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--ui-primary)] text-white text-[11px] font-semibold hover:bg-[var(--ui-primary-hover)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <RotateCcw className="w-3.5 h-3.5 shrink-0" />}
                          ارسال مجدد
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setPendingDelete(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#f4c3c9] bg-[#fdeeef] text-[#b42636] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> حذف
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Details modal */}
      {selectedNotif && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
          onClick={() => setSelectedNotif(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--ui-border)] pb-3">
              <div className="min-w-0">
                <h4 className="font-bold text-base text-[var(--ui-text)]">{selectedNotif.title}</h4>
                <p className="text-xs text-[var(--ui-text-muted)] mt-1 tabular-nums">
                  {formatNotifDate(selectedNotif.createdAt)} · {roleLabel(selectedNotif.targetRole)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                aria-label="بستن"
                className="p-1.5 rounded-lg hover:bg-[var(--ui-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] p-3.5 text-sm leading-relaxed whitespace-pre-wrap">
              {selectedNotif.body}
            </div>

            {safeHref(selectedNotif.linkUrl) ? (
              <a
                href={safeHref(selectedNotif.linkUrl)}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:underline break-all"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>{safeHref(selectedNotif.linkUrl)}</span>
              </a>
            ) : isInAppTarget(selectedNotif.linkUrl) ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f3eefe] text-[#5e3fd3] border border-[#d1c1fa] text-xs font-semibold">
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>باز کردن در اپ: {inAppTargetLabel(selectedNotif.linkUrl)}</span>
              </span>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
              <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                <div className="text-[var(--ui-text-muted)]">صندوق درون‌برنامه‌ای</div>
                <div className="font-bold text-emerald-700 mt-1">ثبت‌شده</div>
              </div>
              <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                <div className="text-[var(--ui-text-muted)]">Cloudflare → FCM</div>
                <div className="font-bold mt-1">
                  {toPersianDigits(String(selectedNotif.fcmSent || 0))} موفق
                  {(selectedNotif.fcmFailed || 0) > 0 ? ` · ${toPersianDigits(String(selectedNotif.fcmFailed))} خطا` : ''}
                </div>
                {(selectedNotif.workerBatches || 0) > 0 && (
                  <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                    {toPersianDigits(String(selectedNotif.workerBatches))} دسته ارسالی
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                <div className="text-[var(--ui-text-muted)]">تلگرام (کلودفلر)</div>
                <div className="font-bold mt-1">
                  {selectedNotif.telegramStatus === 'sent'
                    ? 'ارسال شد'
                    : selectedNotif.telegramStatus === 'failed'
                      ? 'دارای خطا'
                      : 'غیرفعال'}
                </div>
                {selectedNotif.telegramError && (
                  <div className="text-[11px] text-rose-700 mt-0.5 break-words">
                    {selectedNotif.telegramError}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--ui-border)]">
              <button
                type="button"
                onClick={() => setPendingDelete(selectedNotif)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف اعلان
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedNotif(null)}
                  className="rounded-xl border border-[var(--ui-border)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--ui-surface-muted)] cursor-pointer"
                >
                  بستن
                </button>
                <button
                  type="button"
                  disabled={busyNotifId === selectedNotif.id}
                  onClick={() => handleResendNotification(selectedNotif)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--ui-primary)',
                    color: 'var(--ui-primary-fg)',
                  }}
                >
                  {busyNotifId === selectedNotif.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" />
                  )}
                  ارسال مجدد
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete Confirm Dialog */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-bold text-sm">حذف اعلان از تاریخچه؟</h4>
            <p className="text-xs text-[var(--ui-text-muted)] leading-relaxed">
              اعلان «{pendingDelete.title}» از تاریخچه و صندوق درون‌برنامه‌ای حذف خواهد شد و قابل بازگشت نیست.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-xl border border-[var(--ui-border)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--ui-surface-muted)] cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={busyNotifId === pendingDelete.id}
                onClick={handleConfirmDeleteNotification}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {busyNotifId === pendingDelete.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                حذف قطعی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
