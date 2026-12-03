import { OWNERS } from '#config';
import { toUserJid } from '#utils/jid.js';
import { logError } from '#utils/errorLog.js';
import { logFeedback } from '#utils/feedbackLog.js';

export default {
  command: ['suggest', 'sug', 'sugerir'],
  category: 'main',
  description: 'Enviar sugerencia a owners.',
  run: async ({ msg, sock, text, usedPrefix, command }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <idea>*`);
    logFeedback('suggestion', {
      command,
      sender: msg.sender,
      senderNum: msg.senderNum,
      pushName: msg.pushName,
      chat: msg.chat,
      isGroup: msg.isGroup,
      text,
    });
    const body = `🦈 Sugerencia de @${msg.senderNum}\n${text}`;
    for (const [n] of OWNERS) {
      try {
        await sock.sendMessage(toUserJid(n), { text: body, mentions: [msg.sender] });
      } catch (e) {
        logError('warn', 'suggest:sendOwner', e, { owner: n, sender: msg.sender });
      }
    }
    await msg.reply('🦈 Sugerencia guardada. Los owners lo verán… si les interesa.');
  },
};
