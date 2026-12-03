export default {
  command: ['setgpname'],
  category: 'group',
  description: 'Cambiar nombre del grupo.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock, text }) => {
    if (!text) return msg.reply('🦈 Indica el nombre.');
    await sock.groupUpdateSubject(msg.chat, text);
    await msg.reply('🦈 Nombre actualizado.');
  },
};
