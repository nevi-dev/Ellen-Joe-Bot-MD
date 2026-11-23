export default {
  command: ['kick', 'ban', 'bang'],
  category: 'group',
  description: 'Expulsar usuario.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply(`🦈 Menciona o cita: *${usedPrefix}${command}*`);
    await sock.groupParticipantsUpdate(msg.chat, [target], 'remove');
    await msg.reply('🦈 Fuera.');
  },
};
