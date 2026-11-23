import db from '#db';
import { ensureEconomy, currencyOf } from '#services/economy.js';
import { pick } from '#utils/time.js';

export default {
  command: ['ppt'],
  category: 'economy',
  description: 'Piedra papel tijera.',
  run: async ({ msg, usedPrefix, command, chat, user, settings, args }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const choice = (args[0] || '').toLowerCase();
    const map = { piedra: 'piedra', papel: 'papel', tijera: 'tijera', rock: 'piedra', paper: 'papel', scissors: 'tijera' };
    if (!map[choice]) return msg.reply(`🦈 Uso: *${usedPrefix}${command} piedra|papel|tijera*`);
    const you = map[choice];
    const bot = pick(['piedra', 'papel', 'tijera']);
    const win = (you === 'piedra' && bot === 'tijera') || (you === 'papel' && bot === 'piedra') || (you === 'tijera' && bot === 'papel');
    const draw = you === bot;
    const amount = 1000;
    if (!draw) db.setChatUser(msg.chat, msg.sender, 'coins', user.coins + (win ? amount : -amount));
    await msg.reply(`🦈 Tú: *${you}* · Ellen: *${bot}*\n${draw ? 'Empate.' : win ? `+¥${amount}` : `−¥${amount}`} ${currencyOf(settings)}`);
  },
};
