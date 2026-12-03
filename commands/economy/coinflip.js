import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['coinflip', 'flip', 'cf'],
  category: 'economy',
  description: 'Cara o cruz.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const amount = parseInt(args[0], 10);
    const side = (args[1] || 'cara').toLowerCase();
    if (!amount || amount < 1 || !['cara', 'cruz'].includes(side)) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad> cara|cruz*`);
    }
    if (amount > user.coins) return msg.reply('🦈 Fondos insuficientes.');
    const result = Math.random() < 0.5 ? 'cara' : 'cruz';
    const win = result === side;
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins + (win ? amount : -amount));
    await msg.reply(`🦈 Salió *${result}* · ${win ? 'ganas' : 'pierdes'} *¥${amount.toLocaleString()}* ${currencyOf(settings)}`);
  },
};
