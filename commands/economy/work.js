import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['w','work','chambear','trabajar'],
  category: 'economy',
  description: 'work',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastwork', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const gain = Math.floor(Math.random() * (4000 - 2000 + 1)) + 2000;
    setCooldown(msg.chat, msg.sender, 'lastwork', 180000);
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Victoria Housekeeping te asignó una tarea y cobras *¥${gain.toLocaleString()} ${currencyOf(settings)}*.`);
  },
};
