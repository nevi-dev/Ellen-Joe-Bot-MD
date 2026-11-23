import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['hunt','cazar'],
  category: 'economy',
  description: 'hunt',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lasthunt', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const gain = Math.floor(Math.random() * (3200 - 1400 + 1)) + 1400;
    setCooldown(msg.chat, msg.sender, 'lasthunt', 300000);
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Cazaste en el Hollow y ganas *¥${gain.toLocaleString()} ${currencyOf(settings)}*.`);
  },
};
