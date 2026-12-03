import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['say', 'decir', 'eco'],
  category: 'utils',
  description: 'Repetir texto o reenviar media citado.',
  run: async ({ msg, sock, text, usedPrefix, command }) => {
    const src = msg.quoted || msg;
    const payload = { quoted: null };
    const m = src.message || {};
    const hasImage = !!m.imageMessage;
    const hasVideo = !!m.videoMessage;
    const hasAudio = !!m.audioMessage;
    const hasSticker = !!m.stickerMessage;
    const original = String(src.text || src.caption || '').trim();
    const out = String(text || '').trim() || original;
    if (!out && !hasImage && !hasVideo && !hasAudio && !hasSticker) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} <texto>* o responde a un mensaje.`);
    }
    try {
      if (hasImage || hasVideo || hasAudio || hasSticker) {
        const media = await downloadQuotedOrOwnMedia(msg);
        if (!media) return msg.reply('🦈 No pude leer ese media.');
        if (hasImage) {
          return sock.sendMessage(msg.chat, { image: media.buffer, caption: out }, payload);
        }
        if (hasVideo) {
          return sock.sendMessage(msg.chat, { video: media.buffer, mimetype: 'video/mp4', caption: out }, payload);
        }
        if (hasAudio) {
          return sock.sendMessage(msg.chat, { audio: media.buffer, mimetype: 'audio/mpeg', fileName: 'ellen.mp3', ...payload });
        }
        return sock.sendMessage(msg.chat, { sticker: media.buffer, ...payload });
      }
      const mentionMatch = out.match(/\d{8,}/g) || [];
      const mentions = mentionMatch.map((n) => `${n}@s.whatsapp.net`);
      await sock.sendMessage(msg.chat, { text: out, mentions }, payload);
    } catch (e) {
      return msg.reply(`🦈 No pude repetir eso: ${e.message}`);
    }
  },
};
