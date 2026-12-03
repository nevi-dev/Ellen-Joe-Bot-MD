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
  command: ['apk', 'aptoide', 'apkdl'],
  category: 'downloads',
  description: 'Buscar APK.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
    await msg.react('⏳');
    const delirius = globalThis.APIs?.delirius;
    try {
      let data;
      for (const endpoint of [
        `${delirius.url}/download/apk?query=${encodeURIComponent(text)}`,
      ]) {
        try {
          const json = await readJson(endpoint);
          const item = Array.isArray(json?.data) ? json.data[0] : json?.data || json?.result;
          const url = pickMediaUrl(item) || item?.dllink || item?.download || item?.url;
          if (url) {
            data = {
              url,
              name: item?.name || item?.title || text,
              package: item?.package || item?.id || '',
              size: item?.size || '',
            };
            break;
          }
        } catch (e) {
          logError('debug', 'apk:source', e, { query: text });
        }
      }
      if (!data?.url) return msg.reply('🦈 Sin resultados APK.');
      const caption = `🦈 *APK*\n› ${data.name}${data.package ? `\n› ${data.package}` : ''}${data.size ? `\n› ${data.size}` : ''}`;
      await sock.sendMessage(msg.chat, {
        document: { url: data.url },
        mimetype: 'application/vnd.android.package-archive',
        fileName: `${data.name}.apk`,
        caption,
      });
    } catch (e) {
      await msg.reply(`🦈 Error apk: ${e.message}`);
    }
  },
};
