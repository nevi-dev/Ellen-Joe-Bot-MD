import db from '#db';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['addsticker', 'stickeradd'],
  category: 'stickers',
  description: 'Agregar sticker a un pack.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      if (!args.length) return msg.reply(`🦈 Uso: responde a un sticker con *${usedPrefix}${command} <pack>*`);
      const packName = args.join(' ').trim();
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      const pack = packs.find((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (!pack) return msg.reply('🦈 No encontré ese pack.');
      if (!msg.quoted) return msg.reply('🦈 Responde a un sticker.');
      const media = await downloadQuotedOrOwnMedia(msg);
      if (!media?.buffer || media.type !== 'sticker') return msg.reply('🦈 Solo stickers (webp).');
      if (pack.stickers.length >= 50) return msg.reply('🦈 Máximo 50 stickers por pack.');
      const b64 = media.buffer.toString('base64');
      if (pack.stickers.includes(b64)) return msg.reply(`🦈 Ese sticker ya está en *${pack.name}*.`);
      pack.stickers.push(b64);
      pack.lastModified = String(Date.now());
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 Sticker agregado a *${pack.name}* (${pack.stickers.length}/50).`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
