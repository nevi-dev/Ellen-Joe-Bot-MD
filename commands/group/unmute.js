import db from '#db';
import { jidToNumber } from '#utils/jid.js';

export default {
  command: ['unmute', 'desilenciar'],
  category: 'group',
  description: 'Quitar el silencio a un usuario.',
  admin: true,
  group: true,
  run: async ({ msg, usedPrefix, command }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply(`🦈 Menciona o cita a quien desilenciar: *${usedPrefix}${command}*`);
    db.setChatUser(msg.chat, target, 'muted', 0);
    await msg.reply(`🦈 @${jidToNumber(target)} ya puede hablar.`, { mentions: [target] });
  },
};
