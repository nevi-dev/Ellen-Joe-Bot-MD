import { pickMediaUrl } from '#utils/mediaUrl.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

async function readJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.resultados && !json?.data && !json?.result) {
    throw new Error(json?.message || json?.msg || 'fuente falló');
  }
  return json;
}

async function ellenIg(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  if (!base) throw new Error('Ellen API sin base');
  const res = await fetch(`${base}/api/instagram`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(key ? { 'x-api-key': key } : {}),
    },
    body: JSON.stringify({ url, upload: true }),
    signal: AbortSignal.timeout(120000),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json.data || json;
}

function mediaOf(json) {
  const list = json?.resultados;
  const fromList = Array.isArray(list) ? list.find((r) => r?.url || typeof r === 'string') : null;
  const url =
    pickMediaUrl(json) ||
    json?.data?.url ||
    json?.result?.[0]?.url ||
    (Array.isArray(json?.data) ? json.data[0]?.url : '') ||
    (fromList && (typeof fromList === 'string' ? fromList : fromList.url)) ||
    '';
  const title = json?.data?.title || json?.data?.caption || json?.title || json?.caption || 'Instagram';
  const type = json?.data?.type || json?.type || '';
  return { url, title, type };
}

function igProviders(url) {
  const apis = globalThis.APIs || {};
  const out = [];
  if (apis.alyacore?.url) {
    out.push({
      name: 'alyacore',
      get: () =>
        readJson(
          `${apis.alyacore.url}/dl/instagram?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
        ),
    });
  }
  if (apis.yuki?.url) {
    out.push({
      name: 'yuki',
      get: () =>
        readJson(
          `${apis.yuki.url}/dl/instagram?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.yuki.key || '')}`,
        ),
    });
  }
  out.push({ name: 'ellen', get: () => ellenIg(url) });
  if (apis.delirius?.url) {
    out.push({
      name: 'delirius',
      get: () => readJson(`${apis.delirius.url}/download/instagram?url=${encodeURIComponent(url)}`),
    });
  }
  if (apis.vreden?.url) {
    out.push({
      name: 'vreden',
      get: () => readJson(`${apis.vreden.url}/api/v1/dl/instagram?url=${encodeURIComponent(url)}`),
    });
  }
  if (apis.zenzxz?.url) {
    out.push({
      name: 'zenzxz',
      get: () => readJson(`${apis.zenzxz.url}/download/instagram?url=${encodeURIComponent(url)}`),
    });
  }
  return out;
}

export default {
  command: ['instagram', 'ig', 'reel', 'igdl'],
  category: 'downloads',
  description: 'Descarga media de Instagram.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const input = String(text || '').trim().split(/\s+/)[0];
    if (!input) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    if (!/instagram\.com|instagr\.am/i.test(input)) {
      return msg.reply(
        `🦈 Eso no parece un enlace de *Instagram*.\n› Ejemplo: *${usedPrefix}${command} https://www.instagram.com/reel/...*`,
      );
    }
    await msg.react('⏳');
    const attempts = [];
    let media = null;
    for (const provider of igProviders(input)) {
      try {
        media = mediaOf(await provider.get());
        if (media.url) break;
        attempts.push(`${provider.name}: sin media`);
      } catch (e) {
        attempts.push(`${provider.name}: ${e.message}`);
      }
    }
    if (!media?.url) {
      await msg.react('✖️');
      return msg.reply(`🦈 Instagram no respondió bien.\n› ${attempts.slice(-4).join(' · ') || 'sin fuente'}`);
    }
    const caption = `🦈 ${media.title}`;
    try {
      if (String(media.url).includes('.mp4') || media.type === 'video') {
        await sock.sendMessage(msg.chat, { video: { url: media.url }, caption }, { quoted: msg });
      } else {
        await sock.sendMessage(msg.chat, { image: { url: media.url }, caption }, { quoted: msg });
      }
      await msg.react('🦈');
    } catch {
      await msg.react('✖️');
      return msg.reply('🦈 El media llegó roto. Prueba con otro enlace.');
    }
  },
};
