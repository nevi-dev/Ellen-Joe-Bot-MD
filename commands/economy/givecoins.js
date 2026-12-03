import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';
import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['givecoins', 'pay', 'coinsgive'],
  category: 'economy',
  description: 'Transferir monedas.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args, text }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const target = mentionedOrQuoted(msg, text);
    const amount = args[0] === 'all' ? user.coins : parseInt(args[0], 10);
    if (!target || !amount || amount < 1) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad> @user*`);
    if (amount > user.coins) return msg.reply('🦈 Fondos insuficientes.');
    const other = db.getChatUser(msg.chat, target);
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins - amount);
    db.setChatUser(msg.chat, target, 'coins', (other.coins || 0) + amount);
    await msg.reply(`🦈 Enviaste *¥${amount.toLocaleString()}* ${currencyOf(settings)}`);
  },
};
