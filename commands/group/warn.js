import db from '#db';
import { logError } from '#utils/errorLog.js';

export default {
  command: ['warn'],
  category: 'group',
  description: 'Advertir usuario.',
  admin: true,
  group: true,
  run: async ({ msg, sock, chat }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply('🦈 Menciona a alguien.');
    const u = db.getChatUser(msg.chat, target);
    const warns = (u.warns || 0) + 1;
    db.setChatUser(msg.chat, target, 'warns', warns);
    const limit = chat.warnLimit || 3;
    await msg.reply(`🦈 Warn *${warns}/${limit}*`);
    if (warns >= limit) {
      try {
        await sock.groupParticipantsUpdate(msg.chat, [target], 'remove');
        db.setChatUser(msg.chat, target, 'warns', 0);
        await msg.reply('🦈 Límite alcanzado · expulsado.');
      } catch (e) {
        logError('warn', 'warn:kick', e, { chat: msg.chat, target });
      }
    }
  },
};
