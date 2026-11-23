import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['mine','minar'],
  category: 'economy',
  description: 'mine',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastmine', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const gain = Math.floor(Math.random() * (3500 - 1500 + 1)) + 1500;
    setCooldown(msg.chat, msg.sender, 'lastmine', 300000);
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Minaste ether y obtienes *¥${gain.toLocaleString()} ${currencyOf(settings)}*.`);
  },
};
