export default {
  command: ['link'],
  category: 'group',
  description: 'Link del grupo.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock }) => {
    const code = await sock.groupInviteCode(msg.chat);
    await msg.reply(`🦈 https://chat.whatsapp.com/${code}`);
  },
};
