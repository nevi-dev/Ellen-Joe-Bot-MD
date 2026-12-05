import { searchYouTube } from '#utils/ytSearch.js';
import { pickMediaUrl } from '#utils/mediaUrl.js';
import { resolve as ytLibResolve } from '#utils/ytLib.js';
import {
  MAX_VIDEO_BYTES,
  fetchMediaBuffer,
  safeMediaName,
  toWhatsAppVideo,
} from '#utils/mediaSource.js';
import { logError } from '#utils/errorLog.js';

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
  const res = await fetch(url, { signal: AbortSignal.timeout(45000), ...opts });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`respuesta HTML ${res.status}`);
  const json = await res.json();
  if (json?.status === false || json?.success === false) {
    throw new Error(json?.message || json?.error?.message || 'fuente falló');
  }
  return json;
}

function firstUrl(payload) {
  return (
    pickMediaUrl(payload) ||
    payload?.result?.download?.url ||
    payload?.result?.download ||
    payload?.result?.url ||
    payload?.download?.url ||
    payload?.download ||
    payload?.dl
  );
}

async function ellenVideo(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  if (!base) throw new Error('Ellen API sin base');
  const res = await fetch(`${base}/api/youtube`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(key ? { 'x-api-key': key } : {}),
    },
    body: JSON.stringify({ url, type: 'video', upload: true }),
    signal: AbortSignal.timeout(180000),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json.data || json;
}

function videoProviders(url) {
  const apis = globalThis.APIs || {};
  const out = [];

  if (apis.alyacore?.url) {
    out.push(async () => {
      const j = await readJson(
        `${apis.alyacore.url}/dl/ytmp4v2?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
      const d = j?.data || j?.result || j;
      const u = firstUrl(d);
      if (!u) throw new Error('alyacore sin url');
      return { url: u, title: d?.title || j?.title || 'YouTube' };
    });
  }

  out.push(async () => {
    const data = await ellenVideo(url);
    const u = firstUrl(data) || data?.video || data?.downloadUrl;
    if (!u) throw new Error('ellen sin url');
    return { url: u, title: data?.title || 'ellen' };
  });

  out.push(async () => {
    const res = await ytLibResolve(url, 'video');
    if (!res?.url) throw new Error('ytlib sin url');
    return { url: res.url, title: res.title || 'ytlib' };
  });

  if (apis.lempi?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.lempi.url}/dl/ytv?url=${encodeURIComponent(url)}&apikey=${apis.lempi.key}`);
      return { url: firstUrl(j), title: j?.title || 'YouTube' };
    });
  }
  if (apis.vreden?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.vreden.url}/api/v1/ytdl/ytmp4?url=${encodeURIComponent(url)}`);
      return { url: firstUrl(j?.result || j), title: j?.result?.title || 'YouTube' };
    });
  }
  if (apis.zenzxz?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.zenzxz.url}/downloader/ytmp4?url=${encodeURIComponent(url)}`);
      return { url: firstUrl(j?.result || j), title: j?.result?.title || 'YouTube' };
    });
  }
  if (apis.siputzx?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.siputzx.url}/api/d/ytmp4?url=${encodeURIComponent(url)}`);
      return { url: firstUrl(j?.result || j), title: j?.result?.title || 'YouTube' };
    });
  }
  if (apis.ootaizumi?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.ootaizumi.url}/downloader/ytv?url=${encodeURIComponent(url)}`);
      return { url: firstUrl(j?.result || j), title: j?.result?.title || 'YouTube' };
    });
  }
  if (apis.delirius?.url) {
    out.push(async () => {
      const j = await readJson(`${apis.delirius.url}/download/ytmp4?url=${encodeURIComponent(url)}`);
      return { url: firstUrl(j?.data || j?.result || j), title: j?.data?.title || 'YouTube' };
    });
  }

  return out;
}

async function resolveVideo(url) {
  const attempts = [];
  for (const fn of videoProviders(url)) {
    try {
      const res = await fn();
      if (res?.url) return res;
      attempts.push('fuente sin url');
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
      const media = await fetchMediaBuffer(out.url, { maxBytes: MAX_VIDEO_BYTES });
      const video = await toWhatsAppVideo(media);
      await sock.sendMessage(
        msg.chat,
        {
          video: video.buffer,
          mimetype: 'video/mp4',
          fileName: safeMediaName(title || out.title, 'mp4'),
          caption: `🦈 *${title || out.title || 'YouTube'}*`,
        },
        { quoted: msg },
      );
      await msg.react('🦈');
    } catch (e) {
      logError('warn', 'ytmp4.send', e, { url: out.url });
      await msg.react('✖️');
      return msg.reply(`🦈 El video llegó roto (${e.message}).`);
    }
  },
};
