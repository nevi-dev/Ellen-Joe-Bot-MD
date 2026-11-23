import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, charKey } from '#services/character.js';

export default {
  command: ['sell', 'vender'],
  category: 'gacha',
  description: 'Poner personaje a la venta.',
  run: async ({ msg, usedPrefix, command, chat, user, args, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const price = parseInt(args[0], 10);
    const name = args.slice(1).join(' ') || text.replace(/^\d+\s*/, '');
    if (!price || price < 1 || !name) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <precio> <personaje>*`);
    const hits = findCharactersByQuery(name, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const c = hits[0];
    const id = String(c.id);
    if (!(user.characters || []).includes(id)) return msg.reply('🦈 No tienes ese personaje.');
    const key = `${msg.chat}__sale__${id}`;
    db.setSale(key, { id, name: c.name, price, user: msg.sender, chatId: msg.chat, at: Date.now() });
    await msg.reply(`🦈 *${c.name}* en venta por *${price.toLocaleString()}* deniques.`);
  },
};
