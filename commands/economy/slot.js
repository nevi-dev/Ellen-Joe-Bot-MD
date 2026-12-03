import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';
import { pick } from '#utils/time.js';

export default {
  command: ['slot', 'apostar'],
  category: 'economy',
  description: 'Tragamonedas.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const amount = parseInt(args[0], 10);
    if (!amount || amount < 1) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad>*`);
    if (amount > user.coins) return msg.reply('🦈 Fondos insuficientes.');
    const sym = ['🦈', '💎', '🍒', '7️⃣', '⭐'];
    const a = pick(sym), b = pick(sym), c = pick(sym);
    let mult = 0;
    if (a === b && b === c) mult = a === '7️⃣' ? 8 : 4;
    else if (a === b || b === c || a === c) mult = 1.5;
    const delta = mult ? Math.floor(amount * mult) : -amount;
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins + delta);
    await msg.reply(`🦈 ${a} | ${b} | ${c}\n${delta >= 0 ? '+' : ''}¥${delta.toLocaleString()} ${currencyOf(settings)}`);
  },
};
