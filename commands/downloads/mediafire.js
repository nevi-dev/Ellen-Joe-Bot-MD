import { pickMediaUrl } from '#utils/mediaUrl.js';
import { logError } from '#utils/errorLog.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

export default {
  command: ['mediafire', 'mf'],
  category: 'downloads',
  description: 'Descarga MediaFire.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    if (!/mediafire\.com/i.test(text)) return msg.reply('🦈 Enlace MediaFire inválido.');
    await msg.react('⏳');
    const delirius = globalThis.APIs?.delirius;
    try {
      let data;
      for (const endpoint of [
        `${delirius.url}/download/mediafire?url=${encodeURIComponent(text)}`,
      ]) {
        try {
          const json = await readJson(endpoint);
          const url = pickMediaUrl(json) || json?.data?.url || json?.data?.download || json?.result?.url;
          if (url) {
            data = {
              url,
              name: json?.data?.filename || json?.data?.title || json?.result?.filename || 'archivo',
              size: json?.data?.size || json?.result?.size || '',
              mime: json?.data?.mime || json?.data?.mimetype || 'application/octet-stream',
            };
            break;
          }
        } catch (e) {
          logError('debug', 'mediafire:source', e, { url: text });
        }
      }
      if (!data?.url) return msg.reply('🦈 No pude obtener el archivo.');
      const caption = `🦈 *MediaFire*\n› ${data.name}${data.size ? `\n› ${data.size}` : ''}`;
      await sock.sendMessage(msg.chat, {
        document: { url: data.url },
        mimetype: data.mime,
        fileName: data.name,
        caption,
      });
    } catch (e) {
      await msg.reply(`🦈 Error mediafire: ${e.message}`);
    }
  },
};
