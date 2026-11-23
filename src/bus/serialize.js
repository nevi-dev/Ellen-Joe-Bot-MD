import { extractText } from '#utils/text.js';
import { cleanJid, isGroupJid, isLidJid, jidToNumber, toUserJid, resolveActionJid } from '#utils/jid.js';

export function serializeMessage(sock, raw) {
  const msg = raw;
  const chat = cleanJid(msg.key?.remoteJid || '');
  const isGroup = isGroupJid(chat);
  const fromMe = !!msg.key?.fromMe;
  let sender = fromMe
    ? cleanJid(sock.user?.id || '')
    : cleanJid(isGroup ? msg.key?.participant || msg.participant || '' : chat);

  if (!sender && msg.key?.participant) sender = cleanJid(msg.key.participant);
  const senderLid = isLidJid(sender) ? sender : '';
  const text = extractText(msg);
  const quotedCtx =
    msg.message?.extendedTextMessage?.contextInfo ||
    msg.message?.imageMessage?.contextInfo ||
    msg.message?.videoMessage?.contextInfo ||
    msg.message?.documentMessage?.contextInfo ||
    null;

  const quoted = quotedCtx?.quotedMessage
    ? {
        id: quotedCtx.stanzaId,
        sender: cleanJid(quotedCtx.participant || ''),
        text: '',
        message: quotedCtx.quotedMessage,
      }
    : null;

  const mentionRaw = quotedCtx?.mentionedJid || [];
  const ctx = {
    key: msg.key,
    chat,
    sender,
    senderNum: jidToNumber(sender),
    senderLid,
    isGroup,
    fromMe,
    pushName: msg.pushName || '',
    text,
    message: msg.message,
    quoted,
    mention: mentionRaw.map(cleanJid),
  };

  ctx.reply = async (content, opts = {}) => {
    const payload = typeof content === 'string' ? { text: content } : content;
    return sock.sendMessage(chat, payload, { quoted: msg, ...opts });
  };

  ctx.react = async (emoji) => {
    try {
      await sock.sendMessage(chat, { react: { text: emoji, key: msg.key } });
    } catch {

    }
  };

  ctx.resolveMention = async (jid) => resolveActionJid(jid);

  return ctx;
}

export function mentionedOrQuoted(msg, text = '') {
  if (msg.mention?.length) return toUserJid(msg.mention[0]);
  if (msg.quoted?.sender) return toUserJid(msg.quoted.sender);
  const num = String(text || '').replace(/\D/g, '');
  if (num.length >= 8) return toUserJid(num);
  return null;
}
