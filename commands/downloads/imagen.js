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
  const list = json?.results || json?.data || json?.result || json?.images || json || [];
  if (Array.isArray(list)) {
    const first = list[0];
    if (!first) return '';
    if (typeof first === 'string') return first;
    return pickMediaUrl(first) || first.url || first.image || first.origin?.url || first.thumbnail || first.img || '';
  }
  return pickMediaUrl(list) || list?.url || list?.image || '';
}

export default {
  command: ['imagen', 'img', 'image', 'gimage'],
  category: 'downloads',
  description: 'Buscar imagen en la web.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <query>*`);
    await msg.react('⏳');
    const apis = globalThis.APIs || {};
    const chains = [];
    if (apis.delirius?.url) {
      chains.push(`${apis.delirius.url}/gimage?query=${encodeURIComponent(text)}`);
      chains.push(`${apis.delirius.url}/search/gimage?query=${encodeURIComponent(text)}`);
    }
    if (apis.zenzxz?.url) {
      chains.push(`${apis.zenzxz.url}/search/googleimage?query=${encodeURIComponent(text)}`);
    }
    if (apis.siputzx?.url) {
      chains.push(`${apis.siputzx.url}/api/search/gimage?query=${encodeURIComponent(text)}`);
    }
    if (apis.yuki?.url) {
      chains.push(
        `${apis.yuki.url}/search/image?q=${encodeURIComponent(text)}&api_key=${encodeURIComponent(apis.yuki.key || '')}`,
      );
    }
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
      return msg.reply(`🦈 No encontré la imagen.\n› ${lastErr || 'sin resultados'}`);
    }
    try {
      await sock.sendMessage(msg.chat, { image: { url }, caption: `🦈 ${text}` }, { quoted: msg });
      await msg.react('🦈');
    } catch {
      return msg.reply('🦈 La imagen llegó rota. Prueba otra búsqueda.');
    }
  },
};
