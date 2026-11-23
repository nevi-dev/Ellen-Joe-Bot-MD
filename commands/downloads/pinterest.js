import { pickMediaUrl } from '#utils/mediaUrl.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.data) throw new Error(json?.message || 'fuente falló');
  return json;
}

function extractUrl(json) {
  const list = json?.results || json?.data || json?.result || json || [];
  if (Array.isArray(list)) {
    const first = list[0];
    if (!first) return '';
    if (typeof first === 'string') return first;
    return pickMediaUrl(first) || first.hd || first.url || first.image || first.descarga || first.thumbnail || first.img || '';
  }
  return pickMediaUrl(list) || list?.url || list?.image || '';
}

export default {
  command: ['pinterest', 'pin'],
  category: 'downloads',
  description: 'Buscar imagen en Pinterest.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <query>*`);
    await msg.react('⏳');
    const apis = globalThis.APIs || {};
    const chains = [];
    if (apis.alyacore?.url) {
      chains.push(
        `${apis.alyacore.url}/search/pinterest?query=${encodeURIComponent(text)}&key=${encodeURIComponent(apis.alyacore.key || '')}`,
      );
    }
    if (apis.delirius?.url) {
      chains.push(`${apis.delirius.url}/search/pinterest?text=${encodeURIComponent(text)}`);
    }
    if (apis.zenzxz?.url) {
      chains.push(`${apis.zenzxz.url}/search/pinterest?query=${encodeURIComponent(text)}`);
    }
    chains.push(`https://fare.ink/search/pin?q=${encodeURIComponent(text)}&limit=20`);
    let url = '';
    let lastErr = '';
    for (const endpoint of chains) {
      try {
        const json = await readJson(endpoint);
        url = extractUrl(json);
        if (url && typeof url === 'string') break;
      } catch (e) {
        lastErr = e.message;
      }
    }
    if (!url || typeof url !== 'string') {
      return msg.reply(`🦈 Pinterest no respondió bien.\n› ${lastErr || 'sin imagen'}`);
    }
    try {
      await sock.sendMessage(msg.chat, { image: { url }, caption: `🦈 *${text}*` }, { quoted: msg });
      await msg.react('🦈');
    } catch {
      return msg.reply('🦈 La imagen llegó rota. Prueba otra búsqueda.');
    }
  },
};
