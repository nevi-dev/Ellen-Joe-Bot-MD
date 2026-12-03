import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['withdraw', 'with', 'retirar'],
  category: 'economy',
  description: 'Retirar del banco.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    let amount = args[0] === 'all' ? user.bank : parseInt(args[0], 10);
    if (!amount || amount < 1 || amount > user.bank) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad|all>*`);
    db.setChatUser(msg.chat, msg.sender, 'bank', user.bank - amount);
    db.setChatUser(msg.chat, msg.sender, 'coins', (user.coins || 0) + amount);
    await msg.reply(`🦈 Retiraste *¥${amount.toLocaleString()}* ${currencyOf(settings)}`);
  },
};
