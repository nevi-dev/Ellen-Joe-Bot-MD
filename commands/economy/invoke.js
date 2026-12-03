import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['invoke', 'ritual', 'invocar'],
  category: 'economy',
  description: 'Ritual de deniques.',
  run: async ({ msg, settings, chat, usedPrefix }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const cur = currencyOf(settings);
    const cu = db.getChatUser(msg.chat, msg.sender);
    const cd = 60 * 60 * 1000;
    if (Date.now() - (cu.lastinvoke || 0) < cd) {
      const left = cd - (Date.now() - (cu.lastinvoke || 0));
      return msg.reply(`🦈 Ritual en enfriamiento · ${Math.ceil(left / 60000)} min.`);
    }
    const gain = 100 + Math.floor(Math.random() * 400);
    db.setChatUser(msg.chat, msg.sender, 'coins', (cu.coins || 0) + gain);
    db.setChatUser(msg.chat, msg.sender, 'lastinvoke', Date.now());
    await msg.reply(`🦈 Ritual completo. +*${gain}* ${cur}.`);
  },
};
