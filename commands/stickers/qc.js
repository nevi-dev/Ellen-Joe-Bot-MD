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
  command: ['qc', 'quote'],
  category: 'stickers',
  description: 'Sticker quote.',
  run: async ({ msg, sock, usedPrefix, command, text, args }) => {
    const body = (args.join(' ') || msg.quoted?.text || '').trim();
    if (!body) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <texto>*`);
    if (body.length > 80) return msg.reply('🦈 Máximo 80 caracteres.');
    await msg.react('⏳');
    try {
      const target = msg.quoted?.sender || msg.sender;
      const pp = await sock.profilePictureUrl(target, 'image').catch(
        () => 'https://telegra.ph/file/24fa902ead26340f3df2c.png',
      );
      const user = db.getUser(target);
      const nombre = user?.name || String(target).split('@')[0];
      const payload = {
        type: 'quote',
        format: 'png',
        backgroundColor: '#111111',
        width: 512,
        height: 768,
        scale: 2,
        messages: [
          {
            entities: [],
            avatar: true,
            from: { id: 1, name: nombre, photo: { url: pp } },
            text: body,
            replyMessage: {},
          },
        ],
      };
      const json = await readJson('https://bot.lyo.su/quote/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const buffer = Buffer.from(json.result.image, 'base64');
      const me = db.getUser(msg.sender);
      const sticker = new Sticker(buffer, {
        pack: me.metadatos || BRAND.packname,
        author: me.metadatos2 || BRAND.author,
        type: StickerTypes.FULL,
        quality: 80,
      });
      await sock.sendMessage(msg.chat, { sticker: await sticker.toBuffer() });
    } catch (e) {
      await msg.reply(`🦈 Error qc: ${e.message}`);
    }
  },
};
