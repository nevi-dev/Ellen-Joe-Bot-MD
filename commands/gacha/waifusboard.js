import db from '#db';
import { ensureGachaEnabled, flattenCharacters, loadCatalog, charKey } from '#services/character.js';

export default {
  command: ['waifusboard', 'waifustop', 'topwaifus', 'wtop'],
  category: 'gacha',
  description: 'Top personajes por valor.',
  run: async ({ msg, usedPrefix, chat, args }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const catalog = loadCatalog();
    const scored = flattenCharacters(catalog).map((c) => {
      const st = db.getCharacter(charKey(msg.chat, c.id)) || db.getCharacter(String(c.id)) || {};
      return { name: c.name, value: Number(st.value || c.value || 0) };
    }).sort((a, b) => b.value - a.value);
    const page = Math.max(1, parseInt(args[0] || '1', 10) || 1);
    const size = 15;
    const slice = scored.slice((page - 1) * size, page * size);
    await msg.reply(`🦈 Top waifus · pág ${page}\n` + slice.map((c, i) => `${(page - 1) * size + i + 1}. *${c.name}* · ${c.value.toLocaleString()}`).join('\n'));
  },
};
