import { ensureEconomy, currencyOf } from '#services/economy.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['einfo', 'economyinfo', 'infoeconomy', 'cooldowns'],
  category: 'economy',
  description: 'Cooldowns de economía.',
  run: async ({ msg, usedPrefix, chat, user, settings }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const fields = ['lastwork','lastdaily','lastweekly','lastcrime','lastmine','lastfish','lasthunt','lastadventure','lastdungeon','laststeal'];
    const lines = fields.map((f) => {
      const v = user[f] || 0;
      const ready = Date.now() >= v ? 'listo' : formatRemaining(v - Date.now());
      return `› ${f.replace('last', '')}: *${ready}*`;
    });
    await msg.reply(`🦈 Economía (${currencyOf(settings)})\n› HP: *${user.health}*\n${lines.join('\n')}`);
  },
};
