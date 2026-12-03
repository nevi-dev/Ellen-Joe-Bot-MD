import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['monthly', 'mensual'],
  category: 'economy',
  description: 'Recompensa mensual.',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastmonthly', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const reward = 300000;
    setCooldown(msg.chat, msg.sender, 'lastmonthly', 30 * 24 * 60 * 60 * 1000);
    addCoins(msg.chat, msg.sender, reward);
    await msg.reply(`🦈 Mensual · +¥${reward.toLocaleString()} ${currencyOf(settings)}`);
  },
};
