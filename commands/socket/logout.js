import { stopSubBot } from '#connection/subbot.js';
import { jidToNumber, botJidFromSock } from '#utils/jid.js';
import db from '#db';

export default {
  command: ['logout', 'borrarbot', 'delsession'],
  category: 'socket',
  description: 'Cerrar y borrar sesión del sub.',
  run: async ({ msg, sock, isRowner, isSubBot }) => {
    const botJid = botJidFromSock(sock);
    const botNum = jidToNumber(botJid);
    const senderNum = jidToNumber(msg.sender);
    if (!isSubBot && !isRowner) return msg.reply('🦈 Usa este comando desde el *sub-bot* o como rowner.');
    const settings = db.getSettings(botJid);
    const settingsOwner = jidToNumber(settings?.owner || '');
    if (!isRowner && senderNum !== botNum && senderNum !== settingsOwner) {
      return msg.reply('🦈 Solo el dueño de este socket.');
    }
    await msg.reply('🦈 Cerrando sesión…');
    await stopSubBot(botNum || senderNum, { wipe: true });
  },
};
