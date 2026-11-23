import { ensureEconomy, currencyOf, checkCooldown, addCoins, setCooldown } from '#services/economy.js';
import db from '#db';

export default {
  command: ['dungeon', 'mazmorra'],
  category: 'economy',
  description: 'Explorar mazmorra.',
  run: async ({ msg, usedPrefix, command, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if ((user.health || 0) < 40) return msg.reply('🦈 Necesitas más HP.');
    const wait = checkCooldown(user, 'lastdungeon', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    setCooldown(msg.chat, msg.sender, 'lastdungeon', 20 * 60 * 1000);
    const dmg = Math.floor(Math.random() * 35) + 10;
    const gain = Math.floor(Math.random() * 8000) + 3000;
    db.setChatUser(msg.chat, msg.sender, 'health', Math.max(0, (user.health || 100) - dmg));
    addCoins(msg.chat, msg.sender, gain);
    await msg.reply(`🦈 Mazmorra · +¥${gain.toLocaleString()} ${currencyOf(settings)} · −${dmg} HP`);
  },
};
