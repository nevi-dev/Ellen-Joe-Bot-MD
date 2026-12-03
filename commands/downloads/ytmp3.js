import { searchYouTube } from '#utils/ytSearch.js';
import { pickMediaUrl } from '#utils/mediaUrl.js';
import { resolve as ytLibResolve } from '#utils/ytLib.js';

export function ytUrl(input) {
  const s = String(input || '').trim();
  return /youtu\.?be/i.test(s) ? s : '';
}

export async function searchVideo(q) {
  const v = (await searchYouTube(q, 1))[0];
  if (!v) throw new Error('Sin resultados en YouTube');
  return v;
}

async function readJson(url, opts = {}) {
  const res = await fetch(url, opts);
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
    payload?.download
  );
}

async function ellenAudio(url) {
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
    body: JSON.stringify({ url, type: 'audio', upload: true }),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json.data || json;
}

function getAudioProviders(url) {
  const providers = [
    {
      name: 'ellen',
      getSource: async () => {
        const data = await ellenAudio(url);
        const u = firstUrl(data) || data?.audio || data?.downloadUrl;
        if (!u) throw new Error('ellen sin url');
        return { url: u, title: data?.title || data?.filename || 'ellen' };
      },
    },
  ];

  // Scrappers como lib (fallback si Ellen falla)
  providers.push({
    name: 'ytlib',
    getSource: async () => {
      const res = await ytLibResolve(url, 'audio');
      if (!res?.url) throw new Error('ytlib sin url');
      return { url: res.url, title: res.title || 'ytlib' };
    },
  });

  const apis = globalThis.APIs || {};
  const addFallback = (name, fn) => {
    providers.push({
      name,
      getSource: async () => {
        const u = await fn();
        if (!u) throw new Error(`${name} sin url`);
        return { url: u, title: 'ellen' };
      },
    });
  };

  if (apis.alyacore?.url) {
    addFallback('alyacore', async () => {
      const j = await readJson(
        `${apis.alyacore.url}/dl/fastytmp3?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
      return firstUrl(j);
    });
  }
  if (apis.lempi?.url) {
    addFallback('lempi', async () => {
      const j = await readJson(`${apis.lempi.url}/dl/yta?url=${encodeURIComponent(url)}&apikey=${apis.lempi.key}`);
      return firstUrl(j);
    });
  }
  if (apis.vreden?.url) {
    addFallback('vreden', async () => {
      const j = await readJson(`${apis.vreden.url}/api/v1/ytdl/ytmp3?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.zenzxz?.url) {
    addFallback('zenzxz', async () => {
      const j = await readJson(`${apis.zenzxz.url}/downloader/ytmp3?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.siputzx?.url) {
    addFallback('siputzx', async () => {
      const j = await readJson(`${apis.siputzx.url}/api/d/ytmp3?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.ootaizumi?.url) {
    addFallback('ootaizumi', async () => {
      const j = await readJson(`${apis.ootaizumi.url}/downloader/yta?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.result || j);
    });
  }
  if (apis.delirius?.url) {
    addFallback('delirius', async () => {
      const j = await readJson(`${apis.delirius.url}/download/ytmp3?url=${encodeURIComponent(url)}`);
      return firstUrl(j?.data || j?.result || j);
    });
  }

  return providers;
}

export async function resolveAudio(url) {
  const attempts = [];
  for (const p of getAudioProviders(url)) {
    try {
      const res = await p.getSource();
      return { ...res, source: p.name };
    } catch (e) {
      attempts.push(`${p.name}: ${e.message}`);
    }
  }
  throw new Error(attempts.join(' · ') || 'sin fuente');
}

export default {
  command: ['play', 'mp3', 'ytmp3', 'ytaudio', 'playaudio'],
  category: 'downloads',
  description: 'Audio de YouTube por nombre o URL.',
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
    let dur = '';
    let views = '';
    let author = '';
    if (!url) {
      try {
        const v = await searchVideo(text);
        url = v.url;
        title = v.title || '';
        thumb = v.image || v.thumbnail || '';
        dur = v.timestamp || '';
        views = v.views ? Number(v.views).toLocaleString('es') : '';
        author = v.author?.name || '';
      } catch (e) {
        await msg.react('✖️');
        return msg.reply(`🦈 No encontré nada para *${text}*.\n› ${e.message}`);
      }
    }
    const info = `🦈 *${title || url}*\n› Canal: *${author || '—'}*\n› Duración: *${dur || '—'}*\n› Vistas: *${views || '—'}*\n› Enlace: ${url}`;
    if (thumb) {
      try {
        await sock.sendMessage(msg.chat, { image: { url: thumb }, caption: info }, { quoted: msg });
      } catch {
        await msg.reply(info);
      }
    } else {
      await msg.reply(info);
    }

    const attempts = [];
    for (const p of getAudioProviders(url)) {
      let src;
      try {
        src = await p.getSource();
      } catch (e) {
        attempts.push(`${p.name}: ${e.message}`);
        continue;
      }

      try {
        const safeName = `${(title || src.title || 'ellen').replace(/[^\w\s\-()]/g, '').slice(0, 60)}.mp3`;
        await sock.sendMessage(
          msg.chat,
          {
            audio: { url: src.url },
            mimetype: 'audio/mpeg',
            fileName: safeName,
          },
          { quoted: msg },
        );
        await msg.react('🦈');
        return;
      } catch (e) {
        attempts.push(`${p.name} envío: ${e.message}`);
      }
    }

    await msg.react('✖️');
    return msg.reply(
      `🦈 No pude bajar o enviar el audio.\n› Fuentes: ${attempts.join(' · ') || 'sin fuente'}\n› Prueba más tarde o con otra URL.`,
    );
  },
};
