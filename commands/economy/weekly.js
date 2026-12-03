import db from '#db';
import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['weekly', 'semanal'],
  category: 'economy',
  description: 'Recompensa semanal.',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastweekly', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const reward = 75000;
    setCooldown(msg.chat, msg.sender, 'lastweekly', 7 * 24 * 60 * 60 * 1000);
    addCoins(msg.chat, msg.sender, reward);
    await msg.reply(`🦈 Semanal · +¥${reward.toLocaleString()} ${currencyOf(settings)}`);
  },
};
