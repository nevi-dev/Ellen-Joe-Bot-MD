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
  command: ['gdrive', 'drive'],
  category: 'downloads',
  description: 'Descarga Google Drive.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    if (!/drive\.google\.com/i.test(text)) return msg.reply('🦈 Enlace Drive inválido.');
    await msg.react('⏳');
    const delirius = globalThis.APIs?.delirius;
    try {
      let data;
      for (const endpoint of [
        `${delirius.url}/download/gdrive?url=${encodeURIComponent(text)}`,
      ]) {
        try {
          const json = await readJson(endpoint);
          const url = pickMediaUrl(json) || json?.data?.downloadUrl || json?.data?.url || json?.result?.url;
          if (url) {
            data = {
              url,
              name: json?.data?.fileName || json?.data?.filename || json?.result?.filename || 'drive.bin',
              size: json?.data?.fileSize || json?.data?.size || '',
              mime: json?.data?.mimetype || 'application/octet-stream',
            };
            break;
          }
        } catch (e) {
          logError('debug', 'gdrive:source', e, { url: text });
        }
      }
      if (!data?.url) {
        const idMatch = text.match(/\/d\/([^/]+)/) || text.match(/[?&]id=([^&]+)/);
        if (idMatch?.[1]) {
          const id = idMatch[1];
          const res = await fetch(
            `https://drive.google.com/uc?id=${id}&authuser=0&export=download`,
            {
              method: 'POST',
              headers: {
                'content-length': '0',
                'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                origin: 'https://drive.google.com',
                'x-drive-first-party': 'DriveWebUi',
                'x-json-requested': 'true',
              },
            },
          );
          const raw = await res.text();
          const parsed = JSON.parse(raw.slice(4));
          if (parsed.downloadUrl) {
            data = {
              url: parsed.downloadUrl,
              name: parsed.fileName || 'drive.bin',
              size: parsed.sizeBytes ? `${(parsed.sizeBytes / 1048576).toFixed(2)} MB` : '',
              mime: 'application/octet-stream',
            };
          }
        }
      }
      if (!data?.url) return msg.reply('🦈 No pude obtener el archivo.');
      const caption = `🦈 *Google Drive*\n› ${data.name}${data.size ? `\n› ${data.size}` : ''}`;
      await sock.sendMessage(msg.chat, {
        document: { url: data.url },
        mimetype: data.mime,
        fileName: data.name,
        caption,
      });
    } catch (e) {
      await msg.reply(`🦈 Error gdrive: ${e.message}`);
    }
  },
};
