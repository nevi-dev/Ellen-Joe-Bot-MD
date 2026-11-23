import { ROWNER } from '#config/owners.js';
import { toUserJid } from '#utils/jid.js';

export default {
  command: ['report', 'reporte', 'bug'],
  category: 'main',
  description: 'Reportar un bug al creador.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <detalle>*`);
    const dest = toUserJid(ROWNER);
    try {
      await sock.sendMessage(dest, {
        text: `🦈 *Reporte*\n› De: ${msg.sender}\n› Chat: ${msg.chat}\n› ${text}`,
      });
      await msg.reply('🦈 Reporte enviado al creador.');
    } catch (e) {
      await msg.reply(`🦈 No pude enviar el reporte: ${e.message}`);
    }
  },
};
