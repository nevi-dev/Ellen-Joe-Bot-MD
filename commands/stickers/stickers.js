async function readJson(url, opts = {}) {
  const res = await fetch(url, opts);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}
export default {
  command: ['stickers', 'stickerly', 'stikerly'],
  category: 'stickers',
  description: 'Buscar packs stickerly.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <query>*`);
    await msg.react('⏳');
    const delirius = globalThis.APIs?.delirius;
    try {
      const json = await readJson(
        `${delirius.url}/stickerly?query=${encodeURIComponent(text)}`,
      );
      const list = json?.data || json?.result || [];
      if (!Array.isArray(list) || !list.length) return msg.reply('🦈 Sin packs.');
      const lines = list.slice(0, 10).map((p, i) => `*${i + 1}.* ${p.name || p.title || 'pack'}\n› ${p.url || p.link || ''}`);
      await msg.reply(`🦈 *Stickerly*\n\n${lines.join('\n\n')}`);
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
