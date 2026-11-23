import db from '#db';
import { mentionedOrQuoted } from '#bus/serialize.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['afktime', 'tiempoafk'],
  category: 'profile',
  description: 'Ver tiempo AFK.',
  run: async ({ msg, text }) => {
    const target = mentionedOrQuoted(msg, text) || msg.sender;
    const cu = db.getChatUser(msg.chat, target);
    const name = db.getUser(target)?.name || target.split('@')[0];
    if (typeof cu.afk !== 'number' || cu.afk < 0) {
      return msg.reply(`🦈 *${name}* no está AFK.`);
    }
    await msg.reply(
      `🦈 *${name}* lleva AFK *${formatRemaining(Date.now() - cu.afk)}*.\n› Motivo: *${cu.afkReason || 'sin especificar'}*`,
    );
  },
};
