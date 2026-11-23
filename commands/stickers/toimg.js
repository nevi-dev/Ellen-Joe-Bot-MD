import sharp from 'sharp';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['toimg', 'toimage', 'jpg'],
  category: 'stickers',
  description: 'Sticker a imagen.',
  run: async ({ msg, sock, usedPrefix, command }) => {
    const media = await downloadQuotedOrOwnMedia(msg);
    if (!media?.buffer || media.type !== 'sticker') {
      return msg.reply(`🦈 Responde a un *sticker* con *${usedPrefix}${command}*`);
    }
    try {
      const png = await sharp(media.buffer).png().toBuffer();
      await sock.sendMessage(msg.chat, { image: png, caption: '🦈 Listo.' });
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
