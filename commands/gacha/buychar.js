import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, charKey } from '#services/character.js';
import { currencyOf } from '#services/economy.js';

export default {
  command: ['buychar', 'buycharacter', 'buyc'],
  category: 'gacha',
  description: 'Comprar personaje en venta.',
  run: async ({ msg, usedPrefix, command, chat, user, text, settings }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <personaje>*`);
    const hits = findCharactersByQuery(text, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const c = hits[0];
    const saleKey = `${msg.chat}__sale__${c.id}`;
    const venta = db.getSale(saleKey);
    if (!venta) return msg.reply('🦈 Ese personaje no está en venta aquí.');
    if (venta.user === msg.sender) return msg.reply('🦈 Ya es tuyo.');
    if ((user.coins || 0) < venta.price) return msg.reply(`🦈 Te faltan ${currencyOf(settings)}.`);

    const seller = db.getChatUser(msg.chat, venta.user);
    db.setChatUser(msg.chat, msg.sender, 'coins', (user.coins || 0) - venta.price);
    db.setChatUser(msg.chat, venta.user, 'coins', (seller.coins || 0) + venta.price);

    const id = String(c.id);
    const ck = charKey(msg.chat, id);
    let character = db.getCharacter(ck) || { name: c.name, value: c.value || 0, votes: 0 };
    character.user = msg.sender;
    character.claimedAt = Date.now();
    db.setCharacter(ck, character);

    if (!user.characters.includes(id)) user.characters.push(id);
    db.setChatUser(msg.chat, msg.sender, 'characters', user.characters);
    seller.characters = (seller.characters || []).filter((x) => x !== id);
    db.setChatUser(msg.chat, venta.user, 'characters', seller.characters);
    db.deleteSale(saleKey);
    await msg.reply(`🦈 Compraste *${c.name}* por *${venta.price.toLocaleString()}* ${currencyOf(settings)}.`);
  },
};
