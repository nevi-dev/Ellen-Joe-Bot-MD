import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['setpfp', 'seticon', 'setpp', 'setboticon', 'setimage'],
  category: 'socket',
  description: 'Foto de perfil del bot.',
  owner: true,
  run: async ({ msg, sock, usedPrefix, command }) => {
    const media = await downloadQuotedOrOwnMedia(msg);
    if (!media?.buffer || media.type !== 'image') {
      return msg.reply(`🦈 Responde a una *imagen* con *${usedPrefix}${command}*`);
    }
    try {
      await sock.updateProfilePicture(sock.user.id, media.buffer);
      await msg.reply('🦈 Foto actualizada.');
    } catch (e) {
      await msg.reply(`🦈 ${e.message}`);
    }
  },
};
