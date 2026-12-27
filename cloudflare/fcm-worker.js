/**
 * TarahSoal Push Notification Relay — Cloudflare Worker
 * ----------------------------------------------------
 * Bridges an Iranian host (PHP / Node) to:
 *   1. Firebase Cloud Messaging (FCM HTTP v1 via Service Account JSON — recommended)
 *   2. Firebase Cloud Messaging Legacy HTTP API (optional fallback)
 *   3. Telegram Bot API (optional channel/group/admin broadcast)
 *
 * Required Cloudflare Worker Secrets (Settings -> Variables and Secrets):
 *   - WORKER_RELAY_SECRET       : Strong random secret matching Admin Panel "کلید مشترک ورکر"
 *
 * Optional Secrets depending on which channels you enable:
 *   - FCM_SERVICE_ACCOUNT_JSON  : Full JSON downloaded from Firebase -> Project settings -> Service accounts
 *   - FCM_SERVER_KEY            : Optional legacy FCM server key (deprecated by Google)
 *   - TELEGRAM_BOT_TOKEN        : Token from @BotFather (if you want Telegram forwarding)
 *   - TELEGRAM_CHAT_ID          : Default @channelusername or numeric chat ID
 */

const DEFAULT_TOPIC = 'tarahsoal_all';
const DEFAULT_CHANNEL_ID = 'tarahsoal_announcements_v2';

let cachedAccessToken = '';
let cachedTokenExpiry = 0;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function constantTimeEqual(a, b) {
  const sA = String(a || '');
  const sB = String(b || '');
  const len = Math.max(sA.length, sB.length);
  let diff = sA.length ^ sB.length;
  for (let i = 0; i < len; i++) {
    diff |= (sA.charCodeAt(i) || 0) ^ (sB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function base64UrlEncode(input) {
  const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem) {
  const clean = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getFcmV1AccessToken(serviceAccount) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedTokenExpiry > nowSec + 60) {
    return cachedAccessToken;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: serviceAccount.token_uri || 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(serviceAccount.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenResp = await fetch(serviceAccount.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenResp.ok) {
    const errText = await tokenResp.text();
    throw new Error(`OAuth token error (${tokenResp.status}): ${errText.slice(0, 200)}`);
  }

  const tokenJson = await tokenResp.json();
  cachedAccessToken = tokenJson.access_token;
  cachedTokenExpiry = nowSec + Number(tokenJson.expires_in || 3600);
  return cachedAccessToken;
}

function safeLinkTarget(url) {
  const s = String(url || '').trim();
  if (/^https?:\/\//i.test(s)) return s.slice(0, 500);
  if (/^app:\/\/(dashboard|home|notifications|exams|builder|bank|colleagues|plans|settings|profile)$/i.test(s)) {
    return s.toLowerCase();
  }
  return '';
}

function safeTopic(raw) {
  const s = String(raw || '').trim().replace(/^\/topics\//, '');
  return /^[a-zA-Z0-9-_.~%]{1,128}$/.test(s) ? s : '';
}

function safeChannelId(raw) {
  const s = String(raw || '').trim();
  return /^[a-zA-Z0-9_.-]{1,100}$/.test(s) ? s : DEFAULT_CHANNEL_ID;
}

function parseServiceAccount(env) {
  if (!env.FCM_SERVICE_ACCOUNT_JSON) return null;
  try {
    const obj = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON);
    if (obj && obj.project_id && obj.client_email && obj.private_key) {
      return obj;
    }
  } catch {
    return null;
  }
  return null;
}

function computeNotifTag(notificationId, title, body) {
  const cleanId = String(notificationId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleanId) return { id: cleanId, tag: `tarah_notif_${cleanId}` };
  const s = `${title}|${body}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16);
  return { id: hex, tag: `tarah_notif_${hex}` };
}

async function sendViaFcmV1(serviceAccount, { tokens, title, body, linkUrl, notificationId, channelId }) {
  const accessToken = await getFcmV1AccessToken(serviceAccount);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    serviceAccount.project_id
  )}/messages:send`;
  const targetChannelId = safeChannelId(channelId);

  const uniqueTokens = [...new Set(tokens.map((t) => String(t || '').trim()).filter(Boolean))].slice(0, 500);
  const { id: notifIdStr, tag: notifTag } = computeNotifTag(notificationId, title, body);
  const dataPayload = { notificationId: notifIdStr };
  if (linkUrl) dataPayload.linkUrl = linkUrl;

  let sent = 0;
  let failed = 0;
  const errors = [];

  for (let i = 0; i < uniqueTokens.length; i += 20) {
    const batch = uniqueTokens.slice(i, i + 20);
    const results = await Promise.all(
      batch.map(async (token) => {
        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: {
                token,
                notification: { title, body },
                data: dataPayload,
                android: {
                  priority: 'HIGH',
                  collapse_key: notifTag,
                  notification: {
                    channel_id: targetChannelId,
                    tag: notifTag,
                    sound: 'default',
                  },
                },
              },
            }),
          });
          if (resp.ok) return { ok: true };
          const text = await resp.text();
          return { ok: false, status: resp.status, detail: text.slice(0, 120) };
        } catch (err) {
          return { ok: false, detail: String(err?.message || err).slice(0, 120) };
        }
      })
    );
    for (const r of results) {
      if (r.ok) sent++;
      else {
        failed++;
        if (errors.length < 5) errors.push(r.detail || `HTTP ${r.status}`);
      }
    }
  }
  return { sent, failed, mode: 'fcm_v1', errors };
}

async function sendViaFcmV1Topic(serviceAccount, { topic, title, body, linkUrl, notificationId, channelId }) {
  const accessToken = await getFcmV1AccessToken(serviceAccount);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    serviceAccount.project_id
  )}/messages:send`;
  const targetChannelId = safeChannelId(channelId);
  const { id: notifIdStr, tag: notifTag } = computeNotifTag(notificationId, title, body);
  const dataPayload = { notificationId: notifIdStr };
  if (linkUrl) dataPayload.linkUrl = linkUrl;

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        topic,
        notification: { title, body },
        data: dataPayload,
        android: {
          priority: 'HIGH',
          collapse_key: notifTag,
          notification: {
            channel_id: targetChannelId,
            tag: notifTag,
            sound: 'default',
          },
        },
      },
    }),
  });
  if (resp.ok) return { sent: 1, failed: 0, mode: 'fcm_v1_topic', topic, channelId: targetChannelId, errors: [] };
  const text = await resp.text();
  return { sent: 0, failed: 1, mode: 'fcm_v1_topic', topic, channelId: targetChannelId, errors: [text.slice(0, 160)] };
}

async function sendViaFcmLegacy(serverKey, { tokens, topic, title, body, linkUrl, notificationId }) {
  const list = [...new Set((tokens || []).map((t) => String(t || '').trim()).filter(Boolean))].slice(0, 500);
  const { id: notifIdStr, tag: notifTag } = computeNotifTag(notificationId, title, body);
  const reqBody = {
    collapse_key: notifTag,
    notification: { title, body, tag: notifTag },
    data: linkUrl ? { linkUrl, notificationId: notifIdStr } : { notificationId: notifIdStr },
    priority: 'high',
  };
  if (topic) reqBody.to = `/topics/${topic}`;
  else reqBody.registration_ids = list;
  const resp = await fetch('https://fcm.googleapis.com/fcm/send', {
    method: 'POST',
    headers: {
      Authorization: `key=${serverKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(reqBody),
  });
  if (!resp.ok) {
    const text = await resp.text();
    return { sent: 0, failed: list.length, mode: 'fcm_legacy', errors: [text.slice(0, 160)] };
  }
  const data = await resp.json().catch(() => ({}));
  return {
    sent: Number(data.success ?? list.length),
    failed: Number(data.failure ?? 0),
    mode: 'fcm_legacy',
    errors: [],
  };
}

async function sendViaTelegram(env, { chatId, title, body, linkUrl }) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  const target = String(chatId || env.TELEGRAM_CHAT_ID || '').trim();
  if (!token) {
    return { sent: 0, error: 'TELEGRAM_BOT_TOKEN در Secrets کلودفلر ورکر تنظیم نشده است.' };
  }
  if (!target) {
    return { sent: 0, error: 'Telegram Chat ID در پنل ادمین یا Secrets ورکر خالی است.' };
  }

  let text = `🔔 ${title}\n\n${body}`;
  if (linkUrl && /^https?:\/\//i.test(linkUrl)) {
    text += `\n\n🔗 ${linkUrl}`;
  }

  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: target,
        text: text.slice(0, 4000),
        disable_web_page_preview: false,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return { sent: 0, error: `Telegram ${resp.status}: ${errText.slice(0, 150)}` };
    }
    return { sent: 1, error: '' };
  } catch (err) {
    return { sent: 0, error: `خطای اتصال به تلگرام: ${String(err?.message || err).slice(0, 120)}` };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    const requiredSecret = String(env.WORKER_RELAY_SECRET || '').trim();
    if (!requiredSecret) {
      return jsonResponse({ ok: false, error: 'WORKER_RELAY_SECRET is not configured on Worker.' }, 500);
    }

    const providedSecret = request.headers.get('X-Worker-Secret') || '';
    if (!constantTimeEqual(providedSecret, requiredSecret)) {
      return jsonResponse({ ok: false, error: 'Unauthorized relay request.' }, 401);
    }

    const sa = parseServiceAccount(env);
    const fcmV1Ready = Boolean(sa);
    const fcmLegacyReady = Boolean(String(env.FCM_SERVER_KEY || '').trim());
    const telegramReady = Boolean(String(env.TELEGRAM_BOT_TOKEN || '').trim());

    if (request.method === 'GET' && (path === '/health' || path === '/')) {
      return jsonResponse({
        ok: true,
        service: 'tarahsoal-push-relay',
        fcmV1Ready,
        fcmLegacyReady,
        telegramReady,
        hasDefaultTelegramChatId: Boolean(String(env.TELEGRAM_CHAT_ID || '').trim()),
        defaultTopic: DEFAULT_TOPIC,
        defaultChannelId: DEFAULT_CHANNEL_ID,
      });
    }

    if (request.method === 'POST' && (path === '/send' || path === '/')) {
      let payload;
      try {
        payload = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400);
      }

      const title = String(payload?.title || '').trim().slice(0, 180);
      const body = String(payload?.body || '').trim().slice(0, 1500);
      const linkUrl = safeLinkTarget(payload?.linkUrl);
      const notificationId = String(payload?.notificationId || '').trim().slice(0, 64);
      const topic = safeTopic(payload?.topic);
      const channelId = safeChannelId(payload?.channelId);
      const rawTokens = Array.isArray(payload?.tokens)
        ? payload.tokens.map((t) => String(t || '').trim()).filter(Boolean)
        : [];
      const tokens = [...new Set(rawTokens)];
      const sendTelegram = Boolean(payload?.telegram?.enabled);
      const telegramChatId = String(payload?.telegram?.chatId || '').trim();

      if (!title || !body) {
        return jsonResponse({ ok: false, error: 'title and body are required.' }, 400);
      }

      let fcmResult = { sent: 0, failed: 0, mode: sendTelegram ? 'telegram_only' : 'none', errors: [] };
      if (topic) {
        try {
          if (sa) {
            fcmResult = await sendViaFcmV1Topic(sa, { topic, title, body, linkUrl, notificationId, channelId });
          } else if (fcmLegacyReady) {
            fcmResult = await sendViaFcmLegacy(String(env.FCM_SERVER_KEY).trim(), {
              topic,
              title,
              body,
              linkUrl,
              notificationId,
            });
          } else {
            fcmResult = {
              sent: 0,
              failed: 0,
              mode: 'unconfigured',
              errors: ['FCM_SERVICE_ACCOUNT_JSON در Secrets کلودفلر ورکر تنظیم نشده است.'],
            };
          }
        } catch (err) {
          fcmResult = {
            sent: 0,
            failed: 1,
            mode: 'error',
            topic,
            errors: [String(err?.message || err).slice(0, 180)],
          };
        }
      } else if (tokens.length > 0) {
        try {
          if (sa) {
            fcmResult = await sendViaFcmV1(sa, { tokens, title, body, linkUrl, notificationId, channelId });
          } else if (fcmLegacyReady) {
            fcmResult = await sendViaFcmLegacy(String(env.FCM_SERVER_KEY).trim(), {
              tokens,
              title,
              body,
              linkUrl,
              notificationId,
            });
          } else {
            fcmResult = {
              sent: 0,
              failed: 0,
              mode: 'unconfigured',
              errors: ['FCM_SERVICE_ACCOUNT_JSON در Secrets کلودفلر ورکر تنظیم نشده است.'],
            };
          }
        } catch (err) {
          fcmResult = {
            sent: 0,
            failed: tokens.length,
            mode: 'error',
            errors: [String(err?.message || err).slice(0, 180)],
          };
        }
      }

      let telegramSent = 0;
      let telegramError = '';
      if (sendTelegram) {
        const tgRes = await sendViaTelegram(env, {
          chatId: telegramChatId,
          title,
          body,
          linkUrl,
        });
        telegramSent = tgRes.sent;
        telegramError = tgRes.error;
      }

      return jsonResponse({
        ok: true,
        sent: fcmResult.sent,
        failed: fcmResult.failed,
        mode: fcmResult.mode,
        errors: fcmResult.errors,
        telegramSent,
        telegramError,
      });
    }

    return jsonResponse({ ok: false, error: 'Not found.' }, 404);
  },
};
