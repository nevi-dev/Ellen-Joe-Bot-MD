import db from '#db';
import { logError } from '#utils/errorLog.js';

export default {
  command: ['setname', 'setbotname', 'namebot'],
  category: 'socket',
  description: 'Nombre del bot.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid, sock }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
    db.setSettings(botJid, 'namebot', text);
    db.setSettings(botJid, 'botname', text);
    try {
      await sock.updateProfileName(text);
    } catch (e) {
      logError('warn', 'setname:updateProfileName', e, { botJid, text });
    }
    await msg.reply(`🦈 Nombre → *${text}*`);
  },
};
