import db from '#db';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['delsticker', 'stickerdel'],
  category: 'stickers',
  description: 'Quitar sticker de un pack.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      if (!args.length) return msg.reply(`🦈 Uso: responde al sticker con *${usedPrefix}${command} <pack>*`);
      const packName = args.join(' ').trim();
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      const pack = packs.find((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (!pack) return msg.reply('🦈 No encontré ese pack.');
      if (!msg.quoted) return msg.reply('🦈 Responde al sticker a eliminar.');
      const media = await downloadQuotedOrOwnMedia(msg);
      if (!media?.buffer || media.type !== 'sticker') return msg.reply('🦈 Solo stickers.');
      const b64 = media.buffer.toString('base64');
      const idx = pack.stickers.findIndex((s) => s === b64);
      if (idx === -1) return msg.reply('🦈 Ese sticker no está en el pack.');
      pack.stickers.splice(idx, 1);
      pack.lastModified = String(Date.now());
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 Sticker eliminado de *${pack.name}*.`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
