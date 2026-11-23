import db from '#db';
import { LINKS, BRAND } from '#config';
import { botJidFromSock } from '#utils/jid.js';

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
  } catch {}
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
    try {
      if (content && typeof content === 'object' && !Array.isArray(content) && !opts.noChannelCtx) {
        const keys = Object.keys(content);
        const type = keys[0];
        const blocked = ['react', 'reaction', 'delete', 'presence', 'typing', 'read', 'edit'];
        if (CTX_TYPES.has(type) && !blocked.some((b) => keys.includes(b))) {
          content = inject(content, sock);
        }
      }
    } catch {}
    return original(jid, content, opts);
  };
  return sock;
}
