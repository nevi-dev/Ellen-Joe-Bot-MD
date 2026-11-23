import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['heal', 'curar', 'pocion', 'potion'],
  category: 'economy',
  description: 'Curar salud.',
  run: async ({ msg, usedPrefix, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const cost = 2000;
    if ((user.coins || 0) < cost) return msg.reply('🦈 No te alcanza la poción.');
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins - cost);
    db.setChatUser(msg.chat, msg.sender, 'health', 100);
    db.setChatUser(msg.chat, msg.sender, 'stamina', 100);
    await msg.reply(`🦈 Curada. −¥${cost.toLocaleString()} ${currencyOf(settings)}`);
  },
};
