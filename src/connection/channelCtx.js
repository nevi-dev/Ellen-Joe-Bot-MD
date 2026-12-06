import db from '#db';
import { LINKS, BRAND } from '#config';
import { botJidFromSock, normalizeSendJid } from '#utils/jid.js';
import { logError } from '#utils/errorLog.js';

const MIN_GAP_MS = 700;
const RATE_RETRY_MS = [4000, 8000, 15000];
const SEND_TIMEOUT_MS = 45000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('sendMessage timeout')), ms);
    }),
  ]);
}

function isRateLimit(err) {
  const text = String(err?.message || err || '').toLowerCase();
  return text.includes('rate-overlimit') || text.includes('too many') || text.includes('429');
}

async function throttle(sock) {
  const now = Date.now();
  const wait = Math.max(0, (sock.__ellenLastSend || 0) + MIN_GAP_MS - now);
  sock.__ellenLastSend = now + wait;
  if (wait > 0) await sleep(wait);
}

const CTX_TYPES = new Set([
  'text',
  'image',
  'video',
  'audio',
  'document',
  'sticker',
  'location',
  'liveLocation',
  'contact',
  'contactsArray',
  'plan',
]);

function newsletterInfo(sock) {
  const jid = botJidFromSock(sock);
  let id = LINKS.newsletterJid;
  let name = BRAND.newsletterName;
  try {
    const s = db.getSettings(jid);
    if (s?.newsletter_id) id = s.newsletter_id;
    if (s?.nameid) name = s.nameid;
  } catch (e) {
    logError('debug', 'channelCtx:newsletterInfo', e, { jid });
  }
  return {
    newsletterJid: id,
    serverMessageId: '1',
    newsletterName: name,
  };
}

function inject(payload, sock) {
  const info = newsletterInfo(sock);
  const prev = payload.contextInfo || {};
  return {
    ...payload,
    contextInfo: {
      ...prev,
      isForwarded: true,
      forwardedNewsletterMessageInfo: prev.forwardedNewsletterMessageInfo || info,
      externalAdReply: prev.externalAdReply,
    },
  };
}

export function attachChannelContext(sock) {
  if (!sock || sock.__ellenChannelCtx) return sock;
  const original = sock.sendMessage.bind(sock);
  sock.__ellenChannelCtx = true;
  sock.sendMessage = async (jid, content, opts = {}) => {
    jid = normalizeSendJid(jid);
    try {
      if (content && typeof content === 'object' && !Array.isArray(content) && !opts.noChannelCtx) {
        const keys = Object.keys(content);
        const type = keys[0];
        const blocked = ['react', 'reaction', 'delete', 'presence', 'typing', 'read', 'edit'];
        if (CTX_TYPES.has(type) && !blocked.some((b) => keys.includes(b))) {
          content = inject(content, sock);
        }
      }
    } catch (e) {
      logError('debug', 'channelCtx:inject', e, { jid });
    }
    await throttle(sock);
    for (let attempt = 0; ; attempt++) {
      try {
        const sent = await withTimeout(original(jid, content, opts), SEND_TIMEOUT_MS);
        const id = sent?.key?.id;
        if (id) {
          if (!sock.__ellenSentIds) sock.__ellenSentIds = new Set();
          sock.__ellenSentIds.add(id);
          if (sock.__ellenSentIds.size > 200) {
            sock.__ellenSentIds.delete(sock.__ellenSentIds.values().next().value);
          }
        }
        return sent;
      } catch (e) {
        if (attempt >= RATE_RETRY_MS.length || !isRateLimit(e)) throw e;
        logError('warn', 'channelCtx:rateLimit', e, { jid, intento: attempt + 1 });
        await sleep(RATE_RETRY_MS[attempt]);
      }
    }
  };
  return sock;
}
