export default {
  command: ['close', 'cerrar'],
  category: 'group',
  description: 'Cerrar grupo.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock }) => {
    await sock.groupSettingUpdate(msg.chat, 'announcement');
    await msg.reply('🦈 Grupo cerrado.');
  },
};
