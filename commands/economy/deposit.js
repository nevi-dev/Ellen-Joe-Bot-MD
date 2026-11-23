import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['deposit', 'dep', 'depositar', 'd'],
  category: 'economy',
  description: 'Depositar en el banco.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    let amount = args[0] === 'all' ? user.coins : parseInt(args[0], 10);
    if (!amount || amount < 1 || amount > user.coins) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad|all>*`);
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins - amount);
    db.setChatUser(msg.chat, msg.sender, 'bank', (user.bank || 0) + amount);
    await msg.reply(`🦈 Depositaste *¥${amount.toLocaleString()}* ${currencyOf(settings)}`);
  },
};
