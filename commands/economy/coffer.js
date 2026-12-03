import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['cofre', 'coffer'],
  category: 'economy',
  description: 'Cofre diario.',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastcoffer', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const reward = Math.floor(Math.random() * 15000) + 5000;
    setCooldown(msg.chat, msg.sender, 'lastcoffer', 24 * 60 * 60 * 1000);
    addCoins(msg.chat, msg.sender, reward);
    await msg.reply(`🦈 Cofre · +¥${reward.toLocaleString()} ${currencyOf(settings)}`);
  },
};
