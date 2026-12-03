import { pickMediaUrl } from '#utils/mediaUrl.js';
import { logError } from '#utils/errorLog.js';

async function ellenSpotify(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  const res = await fetch(`${base}/api/spotify`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(key ? { 'x-api-key': key } : {}),
    },
    body: JSON.stringify({ url, action: 'download', upload: true }),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json;
}

function fallbackSpotify(q) {
  const apis = globalThis.APIs || {};
  const tries = [];
  if (apis.delirius?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.delirius.url}/download/spotify?url=${encodeURIComponent(q)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.vreden?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.vreden.url}/api/v1/download/spotify?url=${encodeURIComponent(q)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  return tries;
}

export default {
  command: ['spotify', 'spdl', 'spoti'],
  category: 'downloads',
  description: 'Descarga audio de Spotify.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url|query>*`);
    await msg.react('⏳');
    let data = null;
    let lastErr = '';
    try {
      data = await ellenSpotify(text);
    } catch (e) {
      lastErr = e.message;
    }
    if (!data || !(data.downloadUrl || pickMediaUrl(data))) {
      for (const fn of fallbackSpotify(text)) {
        try {
          const j = await fn();
          const u = pickMediaUrl(j) || j?.data?.url || j?.result?.url;
          if (u) {
            data = { ...j, downloadUrl: u, title: j?.data?.title || j?.result?.title || j?.title || 'Spotify' };
            break;
          }
        } catch (e) {
          lastErr = e.message;
        }
      }
    }
    if (!data) return msg.reply(`🦈 Spotify no respondió bien.\n› ${lastErr || 'sin fuente'}`);
    const url = data.downloadUrl || pickMediaUrl(data) || data.audio || data.url;
    if (!url) return msg.reply('🦈 Sin audio disponible para esa pista.');
    const thumb = data.thumbnail || data.image || '';
    const title = data.title || 'Spotify';
    const artist = data.artist || '';
    if (thumb) {
      try {
        await sock.sendMessage(
          msg.chat,
          { image: { url: thumb }, caption: `🦈 *${title}*\n› ${artist || '—'}` },
          { quoted: msg },
        );
      } catch (e) {
        logError('debug', 'spotify:thumb', e, { chat: msg.chat, title });
      }
    }
    await sock.sendMessage(
      msg.chat,
      { audio: { url }, mimetype: 'audio/mpeg', fileName: `${String(title).replace(/[^\w\s\-()]/g, '').slice(0, 60)}.mp3` },
      { quoted: msg },
    );
    await msg.react('🦈');
  },
};
