import db from '#db';
import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';

export default {
  command: ['adventure', 'aventura'],
  category: 'economy',
  description: 'Aventura en el Hollow.',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if ((user.health || 0) < 30) return msg.reply('🦈 Salud baja. Usa *heal*.');
    const wait = checkCooldown(user, 'lastadventure', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    setCooldown(msg.chat, msg.sender, 'lastadventure', 12 * 60 * 1000);
    const dmg = Math.floor(Math.random() * 25) + 5;
    const gain = Math.floor(Math.random() * 5000) + 2000;
    db.setChatUser(msg.chat, msg.sender, 'health', Math.max(0, (user.health || 100) - dmg));
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Aventura OK · +¥${gain.toLocaleString()} ${currencyOf(settings)} · −${dmg} HP`);
  },
};
