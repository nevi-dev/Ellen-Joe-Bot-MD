import { canRequestSub, markSubRequest, startSubBot, countActiveSubs } from '#connection/subbot.js';
import { normalizePhone, jidToNumber } from '#utils/jid.js';

export default {
  command: ['qr', 'serbot', 'jadibot'],
  category: 'socket',
  description: 'Crear sub-bot con QR.',
  run: async ({ msg, sock, usedPrefix, command, args }) => {
    const phone = normalizePhone(args[0] || jidToNumber(msg.sender));
    if (!phone) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <número>*`);
    const gate = canRequestSub(msg.sender);
    if (!gate.ok) return msg.reply(`🦈 Espera ${Math.ceil(gate.left / 1000)}s.`);
    if (countActiveSubs() >= 50) return msg.reply('🦈 Cupo lleno.');
    markSubRequest(msg.sender);
    await msg.reply('🦈 Preparando QR…');
    try {
      await startSubBot({
        phoneNumber: phone,
        userId: phone,
        pairing: false,
        ownerJid: msg.sender,
        parentSock: sock,
        chatId: msg.chat,
      });
    } catch (e) {
      await msg.reply(`🦈 ${e.message}`);
    }
  },
};
