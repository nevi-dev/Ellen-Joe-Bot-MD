export default {
  command: ['setstatus', 'bio'],
  category: 'socket',
  description: 'Estado / bio.',
  owner: true,
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <texto>*`);
    try {
      await sock.updateProfileStatus(text);
      await msg.reply('🦈 Bio actualizada.');
    } catch (e) {
      await msg.reply(`🦈 ${e.message}`);
    }
  },
};
