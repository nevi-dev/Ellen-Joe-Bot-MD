export default {
  command: ['leave', 'salir'],
  category: 'socket',
  description: 'Salir del grupo.',
  group: true,
  owner: true,
  run: async ({ msg, sock }) => {
    await msg.reply('🦈 Me retiro.');
    await sock.groupLeave(msg.chat);
  },
};
