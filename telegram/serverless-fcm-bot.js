/**
 * TarahSoal Bot for Telegram Serverless (Early Access)
 * Docs: https://core.telegram.org/bots/serverless
 * -------------------------------------------------------------------
 * Runs directly on Telegram's infrastructure using built-in `api`, `db`, `fetch`.
 * Zero VPS needed, zero Iran block when calling Google FCM from Telegram!
 *
 * Configure these in your Telegram Serverless environment / constants:
 *   - ADMIN_TELEGRAM_IDS : Array of allowed Telegram numeric user IDs
 *   - TARGET_CHAT_ID     : Optional @channelusername or numeric chat ID for broadcasts
 *   - FCM_SERVICE_ACCOUNT_JSON : Optional Firebase Service Account JSON (for direct FCM v1 relay)
 *   - RELAY_SHARED_KEY   : Secret keyword checked on relayed #TSPUSH messages from your site
 */

const ADMIN_TELEGRAM_IDS = []; // e.g. [123456789]
const TARGET_CHAT_ID = ''; // e.g. '@tarahsoal_channel'
const RELAY_SHARED_KEY = ''; // Optional secret prefix to authenticate automated relays

let cachedToken = '';
let cachedTokenExp = 0;

function b64Url(input) {
  const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToBuf(pem) {
  const clean = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

async function mintFcmAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedTokenExp > now + 60) return cachedToken;

  const header = b64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToBuf(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${b64Url(new Uint8Array(sig))}`;

  const resp = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!resp.ok) throw new Error(`OAuth HTTP ${resp.status}`);
  const data = await resp.json();
  cachedToken = data.access_token;
  cachedTokenExp = now + Number(data.expires_in || 3600);
  return cachedToken;
}

async function sendToFcmTopic(sa, title, body, topic = 'tarahsoal_all') {
  const accessToken = await mintFcmAccessToken(sa);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`;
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
        android: {
          priority: 'HIGH',
          notification: { channel_id: 'tarahsoal_announcements', sound: 'default' },
        },
      },
    }),
  });
  return { ok: resp.ok, status: resp.status };
}

export default async function (update, context) {
  const msg = update?.message || update?.channel_post;
  if (!msg || !msg.text) return;

  const chatId = msg.chat?.id;
  const fromId = msg.from?.id;
  const text = String(msg.text || '').trim();

  // Save subscribers who press /start into built-in SQLite DB
  if (text.startsWith('/start') && typeof db !== 'undefined') {
    await db.exec(
      'CREATE TABLE IF NOT EXISTS subscribers (chat_id TEXT PRIMARY KEY, joined_at TEXT)'
    );
    await db.run(
      'INSERT OR REPLACE INTO subscribers (chat_id, joined_at) VALUES (?, ?)',
      [String(chatId), new Date().toISOString()]
    );
    await api.sendMessage({
      chat_id: chatId,
      text: 'خوش آمدید! اعلان‌های سامانه طراح سوال برای شما فعال شد.',
    });
    return;
  }

  // Only allow configured admins (or matching RELAY_SHARED_KEY for automated messages)
  const isAdmin = ADMIN_TELEGRAM_IDS.length > 0 && ADMIN_TELEGRAM_IDS.includes(fromId);
  const hasRelayKey = RELAY_SHARED_KEY && text.startsWith(`#TSPUSH:${RELAY_SHARED_KEY}\n`);

  if (!isAdmin && !hasRelayKey) {
    if (text.startsWith('/push')) {
      await api.sendMessage({
        chat_id: chatId,
        text: 'دسترسی مجاز نیست. شناسه عددی تلگرام شما در ADMIN_TELEGRAM_IDS ثبت نشده است.',
      });
    }
    return;
  }

  // Parse: /push عنوان | متن پیام
  if (text.startsWith('/push ') || hasRelayKey) {
    const raw = hasRelayKey ? text.slice(`#TSPUSH:${RELAY_SHARED_KEY}\n`.length) : text.slice(6);
    const parts = raw.split('|');
    const title = String(parts[0] || '').trim();
    const body = String(parts.slice(1).join('|') || '').trim();
    if (!title || !body) {
      await api.sendMessage({ chat_id: chatId, text: 'فرمت صحیح:\n/push عنوان اعلان | متن پیام' });
      return;
    }

    // 1. Optional FCM HTTP v1 broadcast directly from Telegram infrastructure!
    let fcmInfo = 'FCM: غیرفعال';
    const saRaw = typeof env !== 'undefined' ? env.FCM_SERVICE_ACCOUNT_JSON : '';
    if (saRaw) {
      try {
        const sa = JSON.parse(saRaw);
        const fcmRes = await sendToFcmTopic(sa, title, body);
        fcmInfo = fcmRes.ok ? 'FCM: ارسال موفق ✅' : `FCM: خطا (HTTP ${fcmRes.status})`;
      } catch (err) {
        fcmInfo = `FCM: خطا (${err?.message || err})`;
      }
    }

    // 2. Broadcast to Telegram channel (if configured)
    let tgCount = 0;
    if (TARGET_CHAT_ID) {
      await api.sendMessage({ chat_id: TARGET_CHAT_ID, text: `🔔 ${title}\n\n${body}` });
      tgCount++;
    }

    // 3. Report status back to admin
    await api.sendMessage({
      chat_id: chatId,
      text: `نتیجه ارسال:\n• ${fcmInfo}\n• کانال تلگرام: ${tgCount > 0 ? 'ارسال شد ✅' : 'تنظیم نشده'}`,
    });
  }
}
