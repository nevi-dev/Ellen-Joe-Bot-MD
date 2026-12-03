import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['daily', 'diario'],
  category: 'economy',
  description: 'Recompensa diaria.',
  run: async ({ msg, usedPrefix, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    if (now < (user.lastdaily || 0)) {
      return msg.reply(`🦈 Ya reclamaste el daily. Vuelve en *${formatRemaining(user.lastdaily - now)}*`);
    }
    db.setCreate('users', msg.sender, 'streak', 0);
    db.setCreate('users', msg.sender, 'lastDailyGlobal', 0);
    const users = db.getUser(msg.sender);
    let streak = users.streak || 0;
    const lost = streak >= 1 && now - (users.lastDailyGlobal || 0) > oneDay * 1.5;
    if (lost) streak = 0;
    if (now - (users.lastDailyGlobal || 0) >= oneDay) {
      streak = Math.min(streak + 1, 200);
      db.setUser(msg.sender, 'streak', streak);
      db.setUser(msg.sender, 'lastDailyGlobal', now);
    }
    const reward = Math.min(20000 + (streak - 1) * 5000, 1015000);
    db.setChatUser(msg.chat, msg.sender, 'coins', (user.coins || 0) + reward);
    db.setChatUser(msg.chat, msg.sender, 'lastdaily', now + oneDay);
    await msg.reply(`🦈 Daily *¥${reward.toLocaleString()} ${currencyOf(settings)}* · día *${streak}*${lost ? '\n> Perdiste la racha.' : ''}`);
  },
};
