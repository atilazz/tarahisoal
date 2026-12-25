import { toPersianDigits } from './mixedTextHelpers';

let inMemoryAuthToken: string | null = null;
const unauthorizedListeners = new Set<() => void>();

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token && token.trim() ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  const res = await fetch(input, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
  if (res.status === 401 && !input.startsWith('/api/auth/')) {
    inMemoryAuthToken = null;
    unauthorizedListeners.forEach((fn) => fn());
  }
  return res;
}

export async function apiJson<T>(input: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await apiFetch(input, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || 'خطا در ارتباط با سرور.');
  }
  return data;
}

export function formatBytesPersian(bytes: number): string {
  const safe = Math.max(0, Number(bytes) || 0);
  if (safe < 1024) {
    return `${toPersianDigits(String(Math.round(safe)))} بایت`;
  }
  if (safe < 1024 * 1024) {
    const kb = (safe / 1024).toFixed(1).replace(/\.0$/, '').replace('.', '/');
    return `${toPersianDigits(kb)} کیلوبایت`;
  }
  if (safe >= 1000 * 1024 * 1024) {
    const gbRaw = safe >= 1024 * 1024 * 1024 ? safe / (1024 * 1024 * 1024) : 1;
    const gb = gbRaw.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1').replace('.', '/');
    return `${toPersianDigits(gb)} گیگابایت`;
  }
  const mb = (safe / (1024 * 1024)).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1').replace('.', '/');
  return `${toPersianDigits(mb)} مگابایت`;
}

export function formatJalaliTodayLabel(): string {
  try {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return fmt.format(now);
  } catch {
    return 'امروز';
  }
}

export function formatJalaliDateShort(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}
