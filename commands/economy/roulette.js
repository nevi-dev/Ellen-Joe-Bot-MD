import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['roulette', 'rt', 'ruleta'],
  category: 'economy',
  description: 'Ruleta red/black/green.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const amount = parseInt(args[0], 10);
    const bet = (args[1] || '').toLowerCase();
    if (!amount || !['red','black','green','rojo','negro','verde'].includes(bet)) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad> red|black|green*`);
    }
    if (amount > user.coins) return msg.reply('🦈 Fondos insuficientes.');
    const n = Math.floor(Math.random() * 37);
    const color = n === 0 ? 'green' : n % 2 === 0 ? 'red' : 'black';
    const norm = { rojo: 'red', negro: 'black', verde: 'green' }[bet] || bet;
    let delta = -amount;
    if (norm === color) delta = color === 'green' ? amount * 14 : amount;
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins + delta);
    await msg.reply(`🦈 Ruleta *${n}* (${color}) · ${delta >= 0 ? '+' : ''}¥${delta.toLocaleString()} ${currencyOf(settings)}`);
  },
};
