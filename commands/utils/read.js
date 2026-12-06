import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { downloadQuotedOrOwnMedia, pickMediaNode, getQuotedOrOwnMessage } from '#services/downloadMedia.js';

const SILENT_LOGGER = {
  info() {},
  warn() {},
  error() {},
  debug() {},
  trace() {},
  child() {
    return SILENT_LOGGER;
  },
};

async function downloadWithBaileys(msg, sock) {
  const quoted = msg.quoted;
  const fake = quoted
    ? {
        key: {
          id: quoted.id || '',
          remoteJid: msg.chat,
          fromMe: false,
          participant: quoted.sender || undefined,
        },
        message: quoted.message,
      }
    : { key: msg.key, message: msg.message };
  const ctx = { logger: SILENT_LOGGER };
  if (typeof sock?.updateMediaMessage === 'function') {
    ctx.reuploadRequest = (m) => sock.updateMediaMessage(m);
  }
  const buffer = await downloadMediaMessage(fake, 'buffer', {}, ctx);
  return buffer?.length ? Buffer.from(buffer) : null;
}

export default {
  command: ['read', 'r', 'readviewonce', 'revelar', 'ver'],
  category: 'utils',
  description: 'Revelar view-once.',
  run: async ({ msg, sock, usedPrefix, command }) => {
    const target = getQuotedOrOwnMessage(msg);
    const info = pickMediaNode(target.message);
    if (!info) return msg.reply(`🦈 Responde a un *view once* con *${usedPrefix}${command}*`);

    let media = null;
    let lastError = null;
    try {
      media = await downloadQuotedOrOwnMedia(msg);
    } catch (e) {
      lastError = e;
    }

    if (!media?.buffer) {
      try {
        const buffer = await downloadWithBaileys(msg, sock);
        if (buffer) {
          media = {
            buffer,
            mime: info.node?.mimetype || '',
            type: info.type,
            node: info.node,
          };
        }
      } catch (e) {
        lastError = lastError || e;
      }
    }

    if (!media?.buffer) {
      return msg.reply(`🦈 No pude descargar el media: ${lastError?.message || 'sin datos'}`);
    }

    const node = media.node || info.node || {};
    const mime = String(media.mime || node.mimetype || '').toLowerCase();
    const caption = `🦈 Revelado por @${msg.senderNum}`;
    const mentions = [msg.sender];

    try {
      if (/^image/i.test(mime)) {
        await sock.sendMessage(msg.chat, { image: media.buffer, caption, mentions });
      } else if (/^video/i.test(mime)) {
        await sock.sendMessage(msg.chat, {
          video: media.buffer,
          mimetype: mime || 'video/mp4',
          caption,
          mentions,
          ...(node.gifPlayback ? { gifPlayback: true } : {}),
        });
      } else if (/^audio/i.test(mime)) {
        await sock.sendMessage(msg.chat, {
          audio: media.buffer,
          mimetype: mime || 'audio/ogg',
          ptt: node.ptt !== false,
        });
      } else if (media.type === 'sticker' || /webp/.test(mime)) {
        await sock.sendMessage(msg.chat, { sticker: media.buffer });
      } else {
        await sock.sendMessage(msg.chat, {
          document: media.buffer,
          mimetype: mime || 'application/octet-stream',
          fileName: node.fileName || 'viewonce',
          caption,
          mentions,
        });
      }
    } catch (e) {
      await msg.reply(`🦈 Error read: ${e.message || e}`);
    }
  },
};
