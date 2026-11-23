import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['setgpbanner', 'setgppic', 'setppgroup'],
  category: 'group',
  description: 'Foto del grupo.',
  admin: true,
  botAdmin: true,
  group: true,
  run: async ({ msg, sock, usedPrefix, command }) => {
    const media = await downloadQuotedOrOwnMedia(msg);
    if (!media?.buffer || media.type !== 'image') {
      return msg.reply(`🦈 Responde a una *imagen* con *${usedPrefix}${command}*`);
    }
    try {
      await sock.updateProfilePicture(msg.chat, media.buffer);
      await msg.reply('🦈 Foto del grupo actualizada.');
    } catch (e) {
      await msg.reply(`🦈 ${e.message}`);
    }
  },
};
