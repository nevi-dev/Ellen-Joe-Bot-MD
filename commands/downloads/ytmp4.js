import { searchYouTube } from '#utils/ytSearch.js';
import { pickMediaUrl } from '#utils/mediaUrl.js';
import { resolve as ytLibResolve } from '#utils/ytLib.js';

function ytUrl(input) {
  const s = String(input || '').trim();
  return /youtu\.?be/i.test(s) ? s : '';
}

async function searchVideo(q) {
  const v = (await searchYouTube(q, 1))[0];
  if (!v) throw new Error('Sin resultados en YouTube');
  return v;
}

async function readJson(url, opts = {}) {
  const res = await fetch(url, opts);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`respuesta HTML ${res.status}`);
  const json = await res.json();
  if (json?.status === false || json?.success === false) throw new Error(json?.message || json?.error?.message || 'fuente falló');
  return json;
}

function firstUrl(payload) {
  return (
    pickMediaUrl(payload) ||
    payload?.result?.download?.url ||
    payload?.result?.download ||
    payload?.result?.url ||
    payload?.download?.url ||
    payload?.download
  );
}

async function ellenVideo(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  const res = await fetch(`${base}/api/youtube`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(key ? { 'x-api-key': key } : {}),
    },
    body: JSON.stringify({ url, type: 'video', upload: true }),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json.data || json;
}

// Scrappers como lib (fallback si Ellen falla)
function ytLibSource(url) {
  return async () => {
    const res = await ytLibResolve(url, 'video');
    if (!res?.url) throw new Error('ytlib sin url');
    return res.url;
  };
}

function fallbackVideoSources(url) {
  const apis = globalThis.APIs || {};
  const out = [ytLibSource(url)];
  if (apis.alyacore?.url) {
    out.push(async () => {
      const j = await readJson(
        `${apis.alyacore.url}/dl/ytmp4v2?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
      return firstUrl(j);
    });
  }
  if (apis.lempi?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.lempi.url}/dl/ytv?url=${encodeURIComponent(url)}&apikey=${apis.lempi.key}`);
      return firstUrl(j);
    });
  }
  if (apis.vreden?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.vreden.url}/api/v1/ytdl/ytmp4?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.zenzxz?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.zenzxz.url}/downloader/ytmp4?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.siputzx?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.siputzx.url}/api/d/ytmp4?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.ootaizumi?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.ootaizumi.url}/downloader/ytv?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.delirius?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.delirius.url}/download/ytmp4?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.data || j?.result || j);
    });
  }
  return out;
}

async function resolveVideo(url) {
  const attempts = [];
  try {
    const data = await ellenVideo(url);
    const u = firstUrl(data) || data?.video || data?.downloadUrl;
    if (u) return { url: u, title: data?.title || 'ellen', source: 'ellen' };
    attempts.push('ellen sin url');
  } catch (e) {
    attempts.push(`ellen: ${e.message}`);
  }
  for (const fn of fallbackVideoSources(url)) {
    try {
      const u = await fn();
      if (u) return { url: u, title: 'ellen', source: 'fallback' };
      attempts.push('fallback sin url');
    } catch (e) {
      attempts.push(e.message);
    }
  }
  throw new Error(attempts.join(' · ') || 'sin fuente');
}

export default {
  command: ['play2', 'mp4', 'ytmp4', 'ytvideo', 'playvideo'],
  category: 'downloads',
  description: 'Video de YouTube por nombre o URL.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) {
      return msg.reply(
        `🦈 Uso: *${usedPrefix}${command} <nombre|url>*\n› Ejemplo: *${usedPrefix}${command} ellen joe demo*`,
      );
    }
    await msg.react('⏳');
    let url = ytUrl(text);
    let title = '';
    let thumb = '';
    if (!url) {
      try {
        const v = await searchVideo(text);
        url = v.url;
        title = v.title || '';
        thumb = v.image || v.thumbnail || '';
      } catch (e) {
        await msg.react('✖️');
        return msg.reply(`🦈 No encontré nada para *${text}*.\n› ${e.message}`);
      }
    }
    let out;
    try {
      out = await resolveVideo(url);
    } catch (e) {
      await msg.react('✖️');
      return msg.reply(
        `🦈 No pude bajar el video.\n› Fuentes: ${e.message}\n› Prueba más tarde o con otra URL.`,
      );
    }
    try {
      await sock.sendMessage(
        msg.chat,
        {
          video: { url: out.url },
          caption: `🦈 *${title || out.title || 'YouTube'}*`,
        },
        { quoted: msg },
      );
      await msg.react('🦈');
    } catch (e) {
      return msg.reply(`🦈 El video llegó roto (${e.message}).`);
    }
  },
};
