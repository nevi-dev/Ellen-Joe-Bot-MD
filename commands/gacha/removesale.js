import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog } from '#services/character.js';

export default {
  command: ['removesale', 'removerventa'],
  category: 'gacha',
  description: 'Quitar personaje de la venta.',
  run: async ({ msg, usedPrefix, command, chat, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <personaje>*`);
    const hits = findCharactersByQuery(text, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const key = `${msg.chat}__sale__${hits[0].id}`;
    const venta = db.getSale(key);
    if (!venta || venta.user !== msg.sender) return msg.reply('🦈 No tienes esa venta.');
    db.deleteSale(key);
    await msg.reply(`🦈 Venta de *${hits[0].name}* cancelada.`);
  },
};
