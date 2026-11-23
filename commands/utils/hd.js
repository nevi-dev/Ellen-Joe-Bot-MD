import sharp from 'sharp';
import { pickMediaUrl } from '#utils/mediaUrl.js';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';
import { uploadToCdn } from '#services/cdn.js';
import { logError } from '#utils/errorLog.js';
async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

export default {
  command: ['hd', 'enhance', 'remini'],
  category: 'utils',
  description: 'Mejorar calidad de imagen.',
  run: async ({ msg, sock, usedPrefix, command }) => {
    const media = await downloadQuotedOrOwnMedia(msg);
    if (!media?.buffer || (media.type !== 'image' && media.type !== 'sticker')) {
      return msg.reply(`🦈 Responde a una *imagen* con *${usedPrefix}${command}*`);
    }
    try {
      await msg.react('⏳');
      const up = await uploadToCdn(media.buffer, {
        mime: media.mime || 'image/jpeg',
        filename: `hd_in_${Date.now()}.jpg`,
      });
      if (up.ok) {
        const delirius = globalThis.APIs?.delirius;
        if (delirius?.url) {
          try {
            const json = await readJson(
              `${delirius.url}/tools/remini?url=${encodeURIComponent(up.url)}`,
            );
            const out = pickMediaUrl(json) || json?.result || json?.data?.url || json?.url;
            if (out) {
              await sock.sendMessage(msg.chat, { image: { url: out }, caption: '🦈 HD listo.' });
              return;
            }
          } catch (e) {
            logError('debug', 'hd:delirius', e, { chat: msg.chat });
          }
        }
      }
      const out = await sharp(media.buffer)
        .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: false })
        .sharpen()
        .jpeg({ quality: 92 })
        .toBuffer();
      await sock.sendMessage(msg.chat, { image: out, caption: '🦈 Upscale local.' });
    } catch (e) {
      await msg.reply(`🦈 Error hd: ${e.message}`);
    }
  },
};
