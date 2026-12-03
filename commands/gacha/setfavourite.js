import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog } from '#services/character.js';

export default {
  command: ['setfavourite', 'setfav'],
  category: 'gacha',
  description: 'Marcar claim favorito.',
  run: async ({ msg, usedPrefix, command, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <personaje>*`);
    const hits = findCharactersByQuery(text, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const id = String(hits[0].id);
    if (!(user.characters || []).includes(id)) return msg.reply('🦈 No lo tienes.');
    db.setUser(msg.sender, 'favourite', id);
    await msg.reply(`🦈 Favorito: *${hits[0].name}*`);
  },
};
