export default {
  command: ['join', 'unete', 'unir'],
  category: 'socket',
  description: 'Unirse a un grupo por link.',
  owner: true,
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text || !/chat\.whatsapp\.com\//i.test(text)) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} <link>*`);
    }
    const code = text.split('chat.whatsapp.com/')[1]?.split(/[?\s]/)[0];
    if (!code) return msg.reply('🦈 Link inválido.');
    try {
      await sock.groupAcceptInvite(code);
      await msg.reply('🦈 Entrando…');
    } catch (e) {
      await msg.reply(`🦈 No pude entrar: ${e.message}`);
    }
  },
};
