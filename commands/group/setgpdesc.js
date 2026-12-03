export default {
  command: ['setgpdesc'],
  category: 'group',
  description: 'Cambiar descripción.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock, text }) => {
    if (!text) return msg.reply('🦈 Indica la descripción.');
    await sock.groupUpdateDescription(msg.chat, text);
    await msg.reply('🦈 Descripción actualizada.');
  },
};
