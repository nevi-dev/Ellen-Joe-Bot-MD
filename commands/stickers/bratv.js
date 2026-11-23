import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { BRAND } from '#config';
import db from '#db';
async function readJson(url, opts = {}) {
  const res = await fetch(url, opts);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

export default {
  command: ['bratv', 'bratvideo'],
  category: 'stickers',
  description: 'Brat animado.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const body = text || msg.quoted?.text || '';
    if (!body) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <texto>*`);
    await msg.react('⏳');
    try {
      let buffer;
      {
        const res = await fetch(`https://skyzxu-brat.hf.space/brat?text=${encodeURIComponent(body)}`);
        buffer = Buffer.from(await res.arrayBuffer());
      }
      const user = db.getUser(msg.sender);
      const sticker = new Sticker(buffer, {
        pack: user.metadatos || BRAND.packname,
        author: user.metadatos2 || BRAND.author,
        type: StickerTypes.FULL,
        quality: 70,
      });
      await sock.sendMessage(msg.chat, { sticker: await sticker.toBuffer() });
    } catch (e) {
      await msg.reply(`🦈 Error bratv: ${e.message}`);
    }
  },
};
