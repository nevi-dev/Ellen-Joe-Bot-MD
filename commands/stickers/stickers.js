async function readJson(url, opts = {}) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(30000) });
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

function packLink(api, query) {
  return `${api.url}/stickerly/search?query=${encodeURIComponent(query)}&key=${encodeURIComponent(api.key || '')}`;
}

export default {
  command: ['stickers', 'stickerly', 'stikerly'],
  category: 'stickers',
  description: 'Buscar packs stickerly.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <query|enlace sticker.ly>*`);
    await msg.react('⏳');
    const api = globalThis.APIs?.alyacore;
    if (!api?.url) return msg.reply('🦈 Sin API de Stickerly configurada.');
    try {
      if (/sticker\.ly\//i.test(text)) {
        const json = await readJson(
          `${api.url}/stickerly/detail?url=${encodeURIComponent(text)}&key=${encodeURIComponent(api.key || '')}`,
        );
        const d = json?.detalles;
        if (!d) return msg.reply('🦈 Ese pack no existe o es privado.');
        const author = d.author?.name || d.author?.username || '—';
        await msg.reply(
          `🦈 *${d.name || 'Pack'}*\n› Autor: ${author}\n› Stickers: ${d.stickers?.length || 0}\n› Enlace: ${text}`,
        );
        return;
      }
      const json = await readJson(packLink(api, text));
      const list = json?.resultados || json?.result || json?.data || [];
      if (!Array.isArray(list) || !list.length) return msg.reply('🦈 Sin packs.');
      const lines = list
        .slice(0, 10)
        .map((p, i) => `*${i + 1}.* ${p.name || p.title || 'pack'}\n› ${p.stickerCount || '?'} stickers · ${p.author || '—'}\n› ${p.url || p.link || ''}`);
      await msg.reply(`🦈 *Stickerly*\n\n${lines.join('\n\n')}`);
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
