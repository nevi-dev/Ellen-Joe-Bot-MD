export default {
  command: ['promote', 'promover'],
  category: 'group',
  description: 'Dar admin.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply('🦈 Menciona a alguien.');
    await sock.groupParticipantsUpdate(msg.chat, [target], 'promote');
    await msg.reply('🦈 Promovido.');
  },
};
