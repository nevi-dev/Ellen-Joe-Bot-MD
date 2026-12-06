import { extractText } from '#utils/text.js';
import { cleanJid, isGroupJid, isLidJid, isPhoneJid, jidToNumber, toUserJid, resolveActionJid } from '#utils/jid.js';

export function serializeMessage(sock, raw) {
  const msg = raw;
  const fromMe = !!msg.key?.fromMe;
  const rawParticipant = msg.key?.participant || msg.participant || '';
  const rawRemoteJid = msg.key?.remoteJid || '';
  const botId = cleanJid(sock.user?.id || '');
  const altRaw = cleanJid(msg.key?.participantAlt || msg.key?.remoteJidAlt || '');
  let sender = fromMe ? botId : cleanJid(rawParticipant || rawRemoteJid);
  if (!sender && rawParticipant) sender = cleanJid(rawParticipant);
  let senderLid = isLidJid(sender) ? sender : '';
  if (isLidJid(sender) && isPhoneJid(altRaw)) sender = altRaw;
  else if (isPhoneJid(sender) && isLidJid(altRaw)) senderLid = altRaw;
  const chatRaw = cleanJid(rawRemoteJid) || (fromMe ? botId : sender);
  const isGroup = isGroupJid(chatRaw);
  let chat = chatRaw;
  if (!isGroup && isLidJid(chatRaw)) {
    const mapped = resolveActionJid(chatRaw);
    chat = mapped && !isLidJid(mapped) ? mapped : isPhoneJid(altRaw) ? altRaw : chatRaw;
  }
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
    const baseOpts = msg.quoted ? { quoted: msg } : {};
    return sock.sendMessage(chat, payload, { ...baseOpts, ...opts });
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

function resolveMentionTarget(raw) {
  const jid = toUserJid(raw);
  if (!jid || !isLidJid(jid)) return jid;
  const mapped = resolveActionJid(jid);
  return mapped && !isLidJid(mapped) ? mapped : jid;
}

export function mentionedOrQuoted(msg, text = '') {
  if (msg.mention?.length) return resolveMentionTarget(msg.mention[0]);
  if (msg.quoted?.sender) return resolveMentionTarget(msg.quoted.sender);
  const num = String(text || '').replace(/\D/g, '');
  if (num.length >= 8) return toUserJid(num);
  return null;
}
