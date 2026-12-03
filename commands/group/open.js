export default {
  command: ['open', 'abrir'],
  category: 'group',
  description: 'Abrir grupo.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock }) => {
    await sock.groupSettingUpdate(msg.chat, 'not_announcement');
    await msg.reply('🦈 Grupo abierto.');
  },
};
