import { pickMediaUrl } from '#utils/mediaUrl.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.data) throw new Error(json?.message || 'fuente falló');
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

export default {
  command: ['tiktok', 'tt', 'ttdl'],
  category: 'downloads',
  description: 'Descarga video de TikTok por URL.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*\n› Ejemplo: *${usedPrefix}${command} https://vm.tiktok.com/...*`);
    }
    const isUrl = /(?:https?:\/\/)?(?:www\.|vm\.|vt\.|t\.)?tiktok\.com\//i.test(text);
    if (!isUrl) {
      return msg.reply(`🦈 Necesito la *URL* del video.\n› Copia el enlace desde la app de TikTok y vuelve a intentar.`);
    }
    await msg.react('⏳');
    const apis = globalThis.APIs || {};
    let lastErr = '';
    let data = null;
    try {
      data = await ellenTiktok(text);
    } catch (e) {
      lastErr = `ellen: ${e.message}`;
    }
    const chains = [];
    if (apis.alyacore?.url) {
      chains.push(
        `${apis.alyacore.url}/dl/tiktok?url=${encodeURIComponent(text)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
    }
    if (apis.delirius?.url) chains.push(`${apis.delirius.url}/download/tiktok?url=${encodeURIComponent(text)}`);
    if (apis.zenzxz?.url) chains.push(`${apis.zenzxz.url}/download/tiktok?url=${encodeURIComponent(text)}`);
    let json = null;
    if (!data || !(pickMediaUrl(data) || data.url || data.play || (Array.isArray(data.dl) && data.dl.length))) {
      for (const endpoint of chains) {
        try {
          json = await readJson(endpoint);
          if (json) break;
        } catch (e) {
          lastErr = e.message;
        }
      }
    }
    const source = data || json;
    if (!source) return msg.reply(`🦈 TikTok no respondió bien.\n› ${lastErr || 'sin fuente'}`);
    try {
      const d = source.data || source;
      const raw =
        pickMediaUrl(d) ||
        (Array.isArray(d.dl) ? d.dl[0] : d.dl) ||
        d.url ||
        d.play ||
        d.download?.url ||
        '';
      const url = typeof raw === 'string' && /^https?:\/\//i.test(raw) ? raw : '';
      if (!url) return msg.reply('🦈 Enlace sin media válido.');
      const caption = `🦈 *TikTok*\n› ${d.title || source.title || 'Sin título'}\n› ${d.author?.nickname || d.author || source.author || ''}`;
      if (d.type === 'image' || d.images?.length) {
        const imgs = (d.images || [url]).slice(0, 5).filter((u) => /^https?:\/\//i.test(u));
        for (const u of imgs) {
          await sock.sendMessage(msg.chat, { image: { url: u }, caption }, { quoted: msg });
        }
      } else if (/\.jpg|\.jpeg|\.png/i.test(url)) {
        await sock.sendMessage(msg.chat, { image: { url }, caption }, { quoted: msg });
      } else {
        await sock.sendMessage(msg.chat, { video: { url }, caption }, { quoted: msg });
      }
      await msg.react('🦈');
    } catch (e) {
      await msg.reply(`🦈 Error tiktok: ${e.message}`);
    }
  },
};
