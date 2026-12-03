import db from '#db';
import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';
import { pick } from '#utils/time.js';

export default {
  command: ['crime','crimen'],
  category: 'economy',
  description: 'Crimen arriesgado.',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'lastcrime', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    setCooldown(msg.chat, msg.sender, 'lastcrime', 480000);
    if (Math.random() < 0.4) {
      const loss = Math.floor(Math.random() * 2000) + 500;
      addCoins(msg.chat, msg.sender, -loss);
      return msg.reply(`🦈 Te atraparon. −¥${loss.toLocaleString()} ${currencyOf(settings)}`);
    }
    const gain = Math.floor(Math.random() * (6000 - 1000 + 1)) + 1000;
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Crimen exitoso · +¥${gain.toLocaleString()} ${currencyOf(settings)}`);
  },
};
