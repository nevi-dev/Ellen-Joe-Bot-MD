import { pickMediaUrl } from '#utils/mediaUrl.js';

async function ellenFb(url) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  const res = await fetch(`${base}/api/facebook`, {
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

function fallbackFb(url) {
  const apis = globalThis.APIs || {};
  const tries = [];
  if (apis.alyacore?.url) {
    tries.push(async () => {
      const res = await fetch(
        `${apis.alyacore.url}/dl/facebook?url=${encodeURIComponent(url)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.delirius?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.delirius.url}/download/facebook?url=${encodeURIComponent(url)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.zenzxz?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.zenzxz.url}/download/facebook?url=${encodeURIComponent(url)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  if (apis.vreden?.url) {
    tries.push(async () => {
      const res = await fetch(`${apis.vreden.url}/api/v1/dl/facebook?url=${encodeURIComponent(url)}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('HTML');
      return res.json();
    });
  }
  return tries;
}

export default {
  command: ['facebook', 'fb', 'fbdl'],
  category: 'downloads',
  description: 'Descarga video de Facebook.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    if (!/facebook\.com|fb\.watch/i.test(text)) {
      return msg.reply(`🦈 Eso no parece un enlace de *Facebook*.\n› Ejemplo: *${usedPrefix}${command} https://www.facebook.com/watch/?v=...*`);
    }
    await msg.react('⏳');
    let data = null;
    let lastErr = '';
    try {
      data = await ellenFb(text);
    } catch (e) {
      lastErr = e.message;
    }
    if (!data || !(pickMediaUrl(data) || data.url)) {
      for (const fn of fallbackFb(text)) {
        try {
          const j = await fn();
          const u = pickMediaUrl(j) || j?.data?.url || j?.result?.url;
          if (u) {
            data = { ...j, url: u, title: j?.data?.title || j?.result?.title || 'Facebook' };
            break;
          }
        } catch (e) {
          lastErr = e.message;
        }
      }
    }
    if (!data) return msg.reply(`🦈 Facebook no respondió bien.\n› ${lastErr || 'sin fuente'}`);
    const url = pickMediaUrl(data) || data.url;
    const caption = `🦈 *${data.title || 'Facebook'}*`;
    if (!url) return msg.reply('🦈 No pude obtener el video.');
    try {
      await sock.sendMessage(msg.chat, { video: { url }, caption }, { quoted: msg });
      await msg.react('🦈');
    } catch {
      return msg.reply('🦈 El video llegó roto. Prueba con otro enlace.');
    }
  },
};
