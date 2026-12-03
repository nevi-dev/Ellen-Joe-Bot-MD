import { ROWNER } from '#config/owners.js';
import { toUserJid } from '#utils/jid.js';
import { logFeedback } from '#utils/feedbackLog.js';

export default {
  command: ['report', 'reporte', 'bug'],
  category: 'main',
  description: 'Reportar un bug al creador.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <detalle>*`);
    logFeedback('report', {
      command,
      sender: msg.sender,
      senderNum: msg.senderNum,
      pushName: msg.pushName,
      chat: msg.chat,
      isGroup: msg.isGroup,
      text,
    });
    const dest = toUserJid(ROWNER);
    try {
      await sock.sendMessage(dest, {
        text: `🦈 *Reporte*\n› De: ${msg.sender}\n› Chat: ${msg.chat}\n› ${text}`,
      });
      await msg.reply('🦈 Reporte guardado y enviado al creador.');
    } catch (e) {
      await msg.reply(`🦈 Reporte guardado en el log. No pude avisar al creador: ${e.message}`);
    }
  },
};
