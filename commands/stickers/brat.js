import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { BRAND } from '#config';
import db from '#db';

export default {
  command: ['brat'],
  category: 'stickers',
  description: 'Sticker estilo brat.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const body = text || msg.quoted?.text || '';
    if (!body) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <texto>*`);
    await msg.react('⏳');
    try {
      const res = await fetch(`https://skyzxu-brat.hf.space/brat?text=${encodeURIComponent(body)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      const user = db.getUser(msg.sender);
      const sticker = new Sticker(buffer, {
        pack: user.metadatos || BRAND.packname,
        author: user.metadatos2 || BRAND.author,
        type: StickerTypes.FULL,
        quality: 80,
      });
      await sock.sendMessage(msg.chat, { sticker: await sticker.toBuffer() });
    } catch (e) {
      await msg.reply(`🦈 Error brat: ${e.message}`);
    }
  },
};
