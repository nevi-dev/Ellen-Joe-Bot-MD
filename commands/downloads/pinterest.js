import { pickMediaUrl } from '#utils/mediaUrl.js';

const MAX_IMAGES = 10;

async function readJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.data) throw new Error(json?.message || 'fuente falló');
  return json;
}

function listOf(json) {
  if (Array.isArray(json)) return json;
  for (const key of ['results', 'data', 'result']) {
    const value = json?.[key];
    if (Array.isArray(value) && value.length) return value;
    if (value && typeof value === 'object') {
      const nested = listOf(value);
      if (nested.length) return nested;
    }
  }
  return [];
}

function itemUrl(item) {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return '';
  return (
    item.hd ||
    item.url ||
    item.image ||
    item.image_url ||
    item.imageUrl ||
    item.descarga ||
    item.img ||
    item.full ||
    item.original ||
    item.thumbnail ||
    pickMediaUrl(item) ||
    ''
  );
}

function extractUrls(json) {
  const seen = new Set();
  const urls = [];
  for (const item of listOf(json)) {
    const url = itemUrl(item);
    if (typeof url !== 'string' || !/^https?:\/\/\S+/i.test(url)) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  return urls.slice(0, MAX_IMAGES);
}

export default {
  command: ['pinterest', 'pin'],
  category: 'downloads',
  description: 'Buscar imágenes en Pinterest (álbum).',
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
    chains.push(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(text)}`);
    if (apis.delirius?.url) {
      chains.push(`${apis.delirius.url}/search/pinterest?text=${encodeURIComponent(text)}`);
    }
    if (apis.zenzxz?.url) {
      chains.push(`${apis.zenzxz.url}/search/pinterest?query=${encodeURIComponent(text)}`);
    }
    chains.push(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(text)}`);

    let urls = [];
    let lastErr = '';
    for (const endpoint of chains) {
      try {
        const json = await readJson(endpoint);
        urls = extractUrls(json);
        if (urls.length) break;
      } catch (e) {
        lastErr = e.message;
      }
    }
    if (!urls.length) {
      return msg.reply(`🦈 Pinterest no respondió bien.\n› ${lastErr || 'sin imágenes'}`);
    }

    const caption = `🦈 *${text}*\n› ${urls.length} imagen${urls.length === 1 ? '' : 'es'}`;
    let parent = null;
    try {
      parent = await sock.sendMessage(msg.chat, {
        album: { expectedImageCount: urls.length, expectedVideoCount: 0 },
      });
    } catch {
      parent = null;
    }

    let sent = 0;
    for (let i = 0; i < urls.length; i++) {
      const content = { image: { url: urls[i] }, ...(i === 0 ? { caption } : {}) };
      if (parent?.key) content.albumParentKey = parent.key;
      try {
        await sock.sendMessage(msg.chat, content, i === 0 ? { quoted: msg } : undefined);
        sent += 1;
      } catch {
        if (parent?.key) {
          try {
            const { albumParentKey, ...plain } = content;
            await sock.sendMessage(msg.chat, plain, i === 0 ? { quoted: msg } : undefined);
            sent += 1;
          } catch {
          }
        }
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    if (!sent) {
      await msg.react('✖️');
      return msg.reply('🦈 Las imágenes llegaron rotas. Prueba otra búsqueda.');
    }
    await msg.react('🦈');
  },
};
