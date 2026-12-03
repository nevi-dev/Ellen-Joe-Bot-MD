import { pickMediaUrl } from '#utils/mediaUrl.js';
import { logError } from '#utils/errorLog.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const MAX_IMAGES = 20;
const MAX_VIDEO_BYTES = 64 * 1024 * 1024;

async function readJson(url, opts = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000), ...opts });
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.data) throw new Error(json?.message || json?.msg || 'fuente falló');
  return json;
}

async function ellenTiktok(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  const res = await fetch(`${base}/api/tiktok`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(key ? { 'x-api-key': key } : {}),
    },
    body: JSON.stringify({ url, upload: false }),
    signal: AbortSignal.timeout(120000),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json;
}

async function tikwm(url) {
  const json = await readJson(
    `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1&count=20`,
  );
  if (json?.code !== 0 || !json?.data) throw new Error(json?.msg || 'tikwm falló');
  return json;
}

function firstUrl(text) {
  const match = String(text || '').match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : '';
}

function isTikTokUrl(url) {
  return /^(?:https?:\/\/)?(?:[\w-]+\.)?tiktok\.com\//i.test(String(url || ''));
}

async function resolveShareLink(url) {
  if (!/(?:vm|vt)\.tiktok\.com\/|tiktok\.com\/t\//i.test(url)) return url;
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(20000),
    });
    const final = res.url || '';
    return /tiktok\.com\/@[^/]+\/(?:video|photo)\/\d+/i.test(final) ? final.split('?')[0] : url;
  } catch (e) {
    logError('debug', 'tiktok.resolve', e, { url });
    return url;
  }
}

function usableUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\/\S+/i.test(value)) return '';
  if (/uguu\.se\//i.test(value)) return '';
  return value;
}

function collectImages(d) {
  const out = [];
  const add = (value) => {
    if (!value) return;
    if (typeof value === 'string') {
      const url = usableUrl(value);
      if (url) out.push(url);
      return;
    }
    if (typeof value === 'object') {
      add(value.url || value.display || value.original || value.download || value.src);
    }
  };
  if (Array.isArray(d.images)) d.images.forEach(add);
  if (Array.isArray(d.urls)) d.urls.forEach(add);
  if (Array.isArray(d.slides)) d.slides.forEach(add);
  if (Array.isArray(d.cdn)) d.cdn.forEach((item) => (item?.success === false ? null : add(item?.url)));
  return [...new Set(out)];
}

function collectVideo(d) {
  const raw = d.play || d.hdplay || d.wmplay || d.video || (typeof d.dl === 'string' ? d.dl : '') || pickMediaUrl(d);
  return usableUrl(raw);
}

function normalize(payload) {
  const d = payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data) ? payload.data : payload;
  const author = typeof d.author === 'string' ? d.author : d.author?.nickname || d.author?.unique_id || '';
  return {
    title: String(d.title || d.desc || '').replace(/\s+/g, ' ').trim(),
    author: String(author || '').replace(/\s+/g, ' ').trim(),
    type: d.type,
    images: collectImages(d),
    video: collectVideo(d),
  };
}

async function fetchBuffer(url, maxBytes = MAX_VIDEO_BYTES) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Referer: 'https://www.tiktok.com/' },
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const size = Number(res.headers.get('content-length') || 0);
  if (size > maxBytes) throw new Error('archivo demasiado grande');
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error('descarga vacía');
  if (buffer.length > maxBytes) throw new Error('archivo demasiado grande');
  return buffer;
}

function fallbackEndpoints(text) {
  const apis = globalThis.APIs || {};
  const out = [];
  if (apis.alyacore?.url) {
    out.push(
      `${apis.alyacore.url}/dl/tiktok?url=${encodeURIComponent(text)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
    );
  }
  if (apis.yuki?.url) {
    out.push(`${apis.yuki.url}/dl/tiktok?url=${encodeURIComponent(text)}&key=${encodeURIComponent(apis.yuki.key || '')}`);
  }
  if (apis.delirius?.url) out.push(`${apis.delirius.url}/download/tiktok?url=${encodeURIComponent(text)}`);
  if (apis.zenzxz?.url) out.push(`${apis.zenzxz.url}/download/tiktok?url=${encodeURIComponent(text)}`);
  return out;
}

function captionOf(info, extra = '') {
  const title = info.title ? (info.title.length > 180 ? `${info.title.slice(0, 180)}…` : info.title) : '';
  const lines = ['🦈 *TikTok*'];
  if (title) lines.push(`› ${title}`);
  if (info.author) lines.push(`› ${info.author}`);
  if (extra) lines.push(`› ${extra}`);
  return lines.join('\n');
}

async function sendImage(sock, chat, url, content, quote) {
  try {
    const buffer = await fetchBuffer(url, 20 * 1024 * 1024);
    await sock.sendMessage(chat, { ...content, image: buffer }, quote);
    return true;
  } catch (e) {
    logError('debug', 'tiktok.image.buffer', e, { url });
  }
  try {
    await sock.sendMessage(chat, { ...content, image: { url } }, quote);
    return true;
  } catch (e) {
    logError('debug', 'tiktok.image', e, { url });
    return false;
  }
}

export default {
  command: ['tiktok', 'tt', 'ttdl'],
  category: 'downloads',
  description: 'Descarga video o fotos de TikTok por URL.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const input = firstUrl(text);
    if (!input) {
      return msg.reply(
        `🦈 Uso: *${usedPrefix}${command} <url>*\n› Ejemplo: *${usedPrefix}${command} https://www.tiktok.com/@user/video/123456789*`,
      );
    }
    if (!isTikTokUrl(input)) {
      return msg.reply('🦈 Necesito la *URL* del video.\n› Copia el enlace desde la app de TikTok y vuelve a intentar.');
    }

    await msg.react('⏳');
    const target = await resolveShareLink(input);
    const attempts = [];
    let info = null;

    try {
      info = normalize(await tikwm(target));
    } catch (e) {
      attempts.push(`tikwm: ${e.message}`);
    }
    if (!info?.images.length && !info?.video) {
      try {
        info = normalize(await ellenTiktok(target));
      } catch (e) {
        attempts.push(`ellen: ${e.message}`);
      }
    }
    if (!info?.images.length && !info?.video) {
      for (const endpoint of fallbackEndpoints(target)) {
        try {
          const candidate = normalize(await readJson(endpoint));
          if (candidate.images.length || candidate.video) {
            info = candidate;
            break;
          }
          attempts.push('fuente sin media');
        } catch (e) {
          attempts.push(e.message);
        }
      }
    }
    if (!info?.images.length && !info?.video) {
      await msg.react('✖️');
      return msg.reply(`🦈 TikTok no respondió bien.\n› ${attempts.slice(-3).join(' · ') || 'sin fuente'}`);
    }

    const isAlbum = info.type === 'image' || info.images.length > 0;
    try {
      if (isAlbum) {
        const imgs = info.images.slice(0, MAX_IMAGES);
        const extra = `${imgs.length}${info.images.length > imgs.length ? `/${info.images.length}` : ''} imagen${
          imgs.length === 1 ? '' : 'es'
        }`;
        const caption = captionOf(info, extra);
        if (!imgs.length) {
          await msg.react('✖️');
          return msg.reply('🦈 Publicación sin imágenes legibles.');
        }
        if (imgs.length === 1) {
          const ok = await sendImage(sock, msg.chat, imgs[0], { caption }, { quoted: msg });
          if (!ok) {
            await msg.react('✖️');
            return msg.reply('🦈 La imagen no se pudo enviar. Intenta de nuevo.');
          }
        } else {
          let parent = null;
          try {
            parent = await sock.sendMessage(msg.chat, {
              album: { expectedImageCount: imgs.length, expectedVideoCount: 0 },
            });
          } catch (e) {
            logError('debug', 'tiktok.album', e);
            parent = null;
          }
          let sent = 0;
          for (let i = 0; i < imgs.length; i++) {
            const content = { ...(i === 0 ? { caption } : {}) };
            if (parent?.key) content.albumParentKey = parent.key;
            const ok = await sendImage(sock, msg.chat, imgs[i], content, i === 0 ? { quoted: msg } : undefined);
            if (ok) sent += 1;
            await new Promise((r) => setTimeout(r, 200));
          }
          if (!sent) {
            await msg.react('✖️');
            return msg.reply('🦈 Las imágenes no se pudieron enviar. Intenta de nuevo.');
          }
        }
      } else {
        const caption = captionOf(info);
        let delivered = false;
        try {
          const buffer = await fetchBuffer(info.video);
          await sock.sendMessage(
            msg.chat,
            { video: buffer, mimetype: 'video/mp4', fileName: 'tiktok.mp4', caption },
            { quoted: msg },
          );
          delivered = true;
        } catch (e) {
          logError('warn', 'tiktok.video', e, { url: info.video });
        }
        if (!delivered) {
          await sock.sendMessage(msg.chat, { video: { url: info.video }, caption }, { quoted: msg });
        }
      }
      await msg.react('🦈');
    } catch (e) {
      await msg.react('✖️');
      await msg.reply(`🦈 Error tiktok: ${e.message}`);
    }
  },
};
