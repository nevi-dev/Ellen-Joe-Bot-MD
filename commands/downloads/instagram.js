import { pickMediaUrl } from '#utils/mediaUrl.js';

async function ellenIg(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  const res = await fetch(`${base}/api/instagram`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(key ? { 'x-api-key': key } : {}),
    },
    body: JSON.stringify({ url, upload: true }),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error(`Ellen API HTML ${res.status}`);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json?.error?.message || json?.error || json?.message || `HTTP ${res.status}`);
  }
  return json.data || json;
}

function fallbackIg(url) {
  const apis = globalThis.APIs || {};
  const tries = [];
  if (apis.alyacore?.url) {
    tries.push(async () => {
      const res = await fetch(
        `${apis.alyacore.url}/dl/instagram?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.yuki?.url) {
    tries.push(async () => {
      const res = await fetch(
        `${apis.yuki.url}/dl/instagram?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.yuki.key || '')}`,
      );
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.delirius?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.delirius.url}/download/instagram?url=${encodeURIComponent(url)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.vreden?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.vreden.url}/api/v1/dl/instagram?url=${encodeURIComponent(url)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.zenzxz?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.zenzxz.url}/download/instagram?url=${encodeURIComponent(url)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  return tries;
}

export default {
  command: ['instagram', 'ig', 'reel', 'igdl'],
  category: 'downloads',
  description: 'Descarga media de Instagram.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    if (!/instagram\.com|instagr\.am/i.test(text)) {
      return msg.reply(`🦈 Eso no parece un enlace de *Instagram*.\n› Ejemplo: *${usedPrefix}${command} https://www.instagram.com/reel/...*`);
    }
    await msg.react('⏳');
    let data = null;
    let lastErr = '';
    try {
      data = await ellenIg(text);
    } catch (e) {
      lastErr = e.message;
    }
    if (!data || !(pickMediaUrl(data) || data.url)) {
      for (const fn of fallbackIg(text)) {
        try {
          const j = await fn();
          const u = pickMediaUrl(j) || j?.data?.url || j?.result?.[0]?.url || (Array.isArray(j?.data) ? j.data[0]?.url : '');
          if (u) {
            data = { ...j, url: u, title: j?.data?.title || j?.result?.title || 'Instagram' };
            break;
          }
        } catch (e) {
          lastErr = e.message;
        }
      }
    }
    if (!data) return msg.reply(`🦈 Instagram no respondió bien.\n› ${lastErr || 'sin fuente'}`);
    const url = pickMediaUrl(data) || data.url;
    const caption = `🦈 ${data.title || data.caption || 'Instagram'}`;
    if (!url) return msg.reply('🦈 No pude obtener el media.');
    try {
      if (String(url).includes('.mp4') || data.type === 'video') {
        await sock.sendMessage(msg.chat, { video: { url }, caption }, { quoted: msg });
      } else {
        await sock.sendMessage(msg.chat, { image: { url }, caption }, { quoted: msg });
      }
      await msg.react('🦈');
    } catch {
      return msg.reply('🦈 El media llegó roto. Prueba con otro enlace.');
    }
  },
};
