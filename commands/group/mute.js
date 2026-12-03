import db from '#db';
import { jidToNumber } from '#utils/jid.js';

export default {
  command: ['mute', 'silenciar'],
  category: 'group',
  description: 'Silenciar a un usuario: se le borran sus mensajes y no puede usar comandos.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, usedPrefix, command }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply(`🦈 Menciona o cita a quien silenciar: *${usedPrefix}${command}*`);
    db.setChatUser(msg.chat, target, 'muted', 1);
    await msg.reply(`🦈 @${jidToNumber(target)} fue silenciado.`, { mentions: [target] });
  },
};
