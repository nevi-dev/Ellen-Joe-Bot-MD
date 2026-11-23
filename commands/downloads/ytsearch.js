import yts from 'yt-search';
import { logError } from '#utils/errorLog.js';

export default {
  command: ['ytsearch', 'yts', 'ytbúsqueda', 'ytbusqueda'],
  category: 'downloads',
  description: 'Buscar videos en YouTube.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <query>*`);
    await msg.react('⏳');
    let list = [];
    try {
      const r = await yts(String(text).trim());
      list = (r.videos || []).slice(0, 10);
    } catch (e) {
      logError('debug', 'ytsearch:local', e, { query: text });
    }
    if (!list.length) {
      try {
        const base = globalThis.ELLEN_API?.base;
        const key = globalThis.ELLEN_API?.apiKey;
        const res = await fetch(`${base}/api/youtube/search`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(key ? { 'x-api-key': key } : {}),
          },
          body: JSON.stringify({ q: text }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) throw new Error('HTML');
        const json = await res.json();
        const data = json.data || json;
        list = (Array.isArray(data) ? data : data.results || data.videos || []).slice(0, 10);
      } catch (e) {
        logError('debug', 'ytsearch:ellenApi', e, { query: text });
      }
    }
    if (!list.length) return msg.reply(`🦈 Sin resultados para *${text}*.`);
    const lines = list.map((v, i) => {
      const title = v.title || v.name || 'Sin título';
      const url = v.url || v.link || (v.videoId ? `https://youtu.be/${v.videoId}` : '');
      const dur = v.timestamp || v.duration || '';
      const ago = v.ago || '';
      const meta = [dur, ago].filter(Boolean).join(' · ');
      return `*${i + 1}.* ${title}\n› ${meta || '—'}\n› ${url}`;
    });
    const thumb = list[0]?.image || list[0]?.thumbnail || list[0]?.img || '';
    const caption = `🦈 *YouTube · ${text}*\n\n${lines.join('\n\n')}\n\n_Descarga: *${usedPrefix}play <url|nombre>*_`;
    if (thumb) {
      try {
        await sock.sendMessage(msg.chat, { image: { url: thumb }, caption }, { quoted: msg });
        await msg.react('🦈');
        return;
      } catch (e) {
        logError('debug', 'ytsearch:sendThumb', e, { chat: msg.chat });
      }
    }
    await msg.react('🦈');
    await msg.reply(caption);
  },
};
