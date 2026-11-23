import db from '#db';
import { ensureEconomy, currencyOf, checkCooldown, setCooldown } from '#services/economy.js';
import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['steal', 'robar', 'rob'],
  category: 'economy',
  description: 'Robar monedas.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, text }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const wait = checkCooldown(user, 'laststeal', '', usedPrefix, command);
    if (wait) return msg.reply(wait);
    const target = mentionedOrQuoted(msg, text);
    if (!target || target === msg.sender) return msg.reply('🦈 Menciona a alguien.');
    const other = db.getChatUser(msg.chat, target);
    setCooldown(msg.chat, msg.sender, 'laststeal', 15 * 60 * 1000);
    if ((other.coins || 0) < 100 || Math.random() < 0.45) {
      const fine = Math.min(user.coins || 0, 1500);
      db.setChatUser(msg.chat, msg.sender, 'coins', (user.coins || 0) - fine);
      return msg.reply(`🦈 Fallaste. Multa *¥${fine.toLocaleString()}*`);
    }
    const stolen = Math.floor(other.coins * (0.05 + Math.random() * 0.15));
    db.setChatUser(msg.chat, target, 'coins', other.coins - stolen);
    db.setChatUser(msg.chat, msg.sender, 'coins', (user.coins || 0) + stolen);
    await msg.reply(`🦈 Robaste *¥${stolen.toLocaleString()}* ${currencyOf(settings)}`);
  },
};
