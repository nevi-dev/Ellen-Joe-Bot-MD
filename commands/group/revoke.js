export default {
  command: ['revoke', 'restablecer'],
  category: 'group',
  description: 'Reset link del grupo.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock }) => {
    await sock.groupRevokeInvite(msg.chat);
    const code = await sock.groupInviteCode(msg.chat);
    await msg.reply(`🦈 Nuevo link: https://chat.whatsapp.com/${code}`);
  },
};
