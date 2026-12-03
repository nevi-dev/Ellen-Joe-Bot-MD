import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';

export default {
  command: ['economyboard', 'eboard', 'baltop'],
  category: 'economy',
  description: 'Ranking de monedas.',
  run: async ({ msg, usedPrefix, chat, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const list = db.getChatUser(msg.chat, null, { orderBy: 'coins', limit: 50 });
    const page = Math.max(1, parseInt(args[0] || '1', 10) || 1);
    const size = 10;
    const slice = list.slice((page - 1) * size, page * size);
    const lines = slice.map((u, i) => {
      const name = db.getUser(u.user_id)?.name || u.user_id.split('@')[0];
      return `${(page - 1) * size + i + 1}. *${name}* · ${(u.coins + (u.bank || 0)).toLocaleString()}`;
    });
    await msg.reply(`🦈 Top ${currencyOf(settings)}\n${lines.join('\n') || 'Vacío'}`);
  },
};
