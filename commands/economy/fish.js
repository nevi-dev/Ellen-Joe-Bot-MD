import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['fish','pescar'],
  category: 'economy',
  description: 'fish',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastfish', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const gain = Math.floor(Math.random() * (3000 - 1200 + 1)) + 1200;
    setCooldown(msg.chat, msg.sender, 'lastfish', 240000);
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Pescaste algo raro y ganas *¥${gain.toLocaleString()} ${currencyOf(settings)}*.`);
  },
};
