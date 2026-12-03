import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['slut','prostituirse'],
  category: 'economy',
  description: 'slut',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastslut', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const gain = Math.floor(Math.random() * (5000 - 800 + 1)) + 800;
    setCooldown(msg.chat, msg.sender, 'lastslut', 600000);
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Un cliente dudoso te pagó *¥${gain.toLocaleString()} ${currencyOf(settings)}*.`);
  },
};
