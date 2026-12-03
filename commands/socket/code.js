import { canRequestSub, markSubRequest, startSubBot, countActiveSubs } from '#connection/subbot.js';
import { normalizePhone, jidToNumber, botJidFromSock } from '#utils/jid.js';

export default {
  command: ['code', 'pair', 'pairing'],
  category: 'socket',
  description: 'Crear sub-bot con código.',
  run: async ({ msg, sock, usedPrefix, command, args, text }) => {
    const phone = normalizePhone(args[0] || text || jidToNumber(msg.sender));
    if (!phone || phone.length < 8) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <número>*\n› Ejemplo: *${usedPrefix}${command} 5215512345678*`);
    if (phone === jidToNumber(botJidFromSock(sock))) {
      return msg.reply('🦈 Ese número es el *bot principal*. Un sub-bot necesita otro número.');
    }
    const gate = canRequestSub(msg.sender);
    if (!gate.ok) return msg.reply(`🦈 Espera ${Math.ceil(gate.left / 1000)}s antes de pedir otro socket.`);
    if (countActiveSubs() >= 50) return msg.reply('🦈 Cupo de sub-bots lleno.');
    markSubRequest(msg.sender);
    await msg.reply(`🦈 Generando pairing para *${phone}*…`);
    try {
      await startSubBot({
        phoneNumber: phone,
        userId: phone,
        pairing: true,
        ownerJid: msg.sender,
        parentSock: sock,
        chatId: msg.chat,
        quoted: msg.key ? { key: msg.key, message: msg.message } : undefined,
      });
    } catch (e) {
      await msg.reply(`🦈 ${e.message}`);
    }
  },
};
