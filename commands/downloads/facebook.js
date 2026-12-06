import { pickMediaUrl } from '#utils/mediaUrl.js';
import {
  MAX_VIDEO_BYTES,
  fetchMediaBuffer,
  safeMediaName,
  toWhatsAppVideo,
} from '#utils/mediaSource.js';
import { logError } from '#utils/errorLog.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

async function alyaFb(url) {
  const api = globalThis.APIs?.alyacore;
  if (!api?.url) throw new Error('alyacore no configurada');
  const res = await fetch(
    `${api.url}/dl/facebook?url=${encodeURIComponent(url)}&key=${encodeURIComponent(api.key || '')}`,
    { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(90000) },
  );
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.resultados && !json?.data && !json?.result) {
    throw new Error(json?.message || json?.msg || 'alyacore no encontró el video');
  }
  return json;
}

function collectUrls(payload) {
  const out = [];
  const push = (value) => {
    if (typeof value === 'string' && /^https?:\/\/\S+$/i.test(value)) out.push(value);
  };
  const walk = (node, depth = 0) => {
    if (!node || depth > 3) return;
    if (typeof node === 'string') return push(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    if (typeof node !== 'object') return;
    for (const key of ['url', 'download', 'dl', 'hd', 'sd', 'play', 'src', 'link']) {
      if (typeof node[key] === 'string') push(node[key]);
    }
    for (const key of ['resultados', 'result', 'data', 'urls', 'links', 'media']) {
      if (node[key]) walk(node[key], depth + 1);
    }
  };
  push(pickMediaUrl(payload));
  walk(payload);
  return [...new Set(out)];
}

function titleOf(payload) {
  const d = payload?.data && typeof payload.data === 'object' ? payload.data : payload;
  return String(d?.title || d?.description || d?.desc || payload?.title || '').trim();
}

async function resolveShareLink(url) {
  if (!/fb\.watch|fb\.me|\/share\//i.test(url)) return url;
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(20000),
    });
    const final = res.url || '';
    if (/facebook\.com|fb\.watch/i.test(final) && final !== url) return final;
    return url;
  } catch (e) {
    logError('debug', 'facebook.resolve', e, { url });
    return url;
  }
}

async function deliver(sock, msg, candidate, title) {
  const media = await fetchMediaBuffer(candidate, { maxBytes: MAX_VIDEO_BYTES });
  const caption = `🦈 *${title || 'Facebook'}*`;
  if (media.mimetype.startsWith('image/')) {
    await sock.sendMessage(msg.chat, { image: media.buffer, caption }, { quoted: msg });
    return;
  }
  const video = await toWhatsAppVideo(media);
  await sock.sendMessage(
    msg.chat,
    {
      video: video.buffer,
      mimetype: 'video/mp4',
      fileName: safeMediaName(title || 'facebook', 'mp4'),
      caption,
    },
    { quoted: msg },
  );
}

export default {
  command: ['facebook', 'fb', 'fbdl'],
  category: 'downloads',
  description: 'Descarga video de Facebook.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const input = String(text || '').trim().split(/\s+/)[0];
    if (!input) {
      return msg.reply(
        `🦈 Uso: *${usedPrefix}${command} <url>*\n› Ejemplo: *${usedPrefix}${command} https://www.facebook.com/watch/?v=...*`,
      );
    }
    if (!/facebook\.com|fb\.watch|fb\.me/i.test(input)) {
      return msg.reply(
        `🦈 Eso no parece un enlace de *Facebook*.\n› Ejemplo: *${usedPrefix}${command} https://www.facebook.com/watch/?v=...*`,
      );
    }

    await msg.react('⏳');
    const target = await resolveShareLink(input);
    const variants = [...new Set([target, input])];
    const attempts = [];

    for (const url of variants) {
      let payload;
      try {
        payload = await alyaFb(url);
      } catch (e) {
        attempts.push(e.message);
        continue;
      }
      const candidates = collectUrls(payload);
      if (!candidates.length) {
        attempts.push('alyacore sin enlace');
        continue;
      }
      for (const candidate of candidates.slice(0, 6)) {
        try {
          await deliver(sock, msg, candidate, titleOf(payload));
          await msg.react('🦈');
          return;
        } catch (e) {
          logError('debug', 'facebook.deliver', e, { url });
          attempts.push(e.message);
        }
      }
    }

    await msg.react('✖️');
    return msg.reply(
      `🦈 Facebook no respondió bien.\n› ${attempts.slice(-3).join(' · ') || 'sin fuente'}\n› Revisa que el video sea público y vuelve a intentar.`,
    );
  },
};
