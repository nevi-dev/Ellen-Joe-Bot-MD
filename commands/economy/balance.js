import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['balance', 'bal', 'coins', 'bank'],
  category: 'economy',
  description: 'Ver saldo.',
  run: async ({ msg, usedPrefix, chat, settings, text }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const target = msg.mention?.[0] || msg.sender;
    const u = db.getChatUser(msg.chat, target);
    const name = db.getUser(target)?.name || target.split('@')[0];
    await msg.reply(`🦈 *${name}*\n› Cartera: *${Number(u.coins || 0).toLocaleString()}* ${currencyOf(settings)}\n› Banco: *${Number(u.bank || 0).toLocaleString()}*`);
  },
};
