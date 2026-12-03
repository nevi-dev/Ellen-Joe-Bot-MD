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
  command: ['emojimix', 'emix', 'mixemoji'],
  category: 'stickers',
  description: 'Mezclar emojis.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const parts = String(text || '').split(/[+|]/).map((x) => x.trim()).filter(Boolean);
    if (parts.length < 2) return msg.reply(`🦈 Uso: *${usedPrefix}${command} 😎+🦈*`);
    await msg.react('⏳');
    try {
      const q = `${parts[0]}_${parts[1]}`;
      const json = await readJson(
        `https://tenor.googleapis.com/v2/featured?key=AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCYQ&contentfilter=high&media_filter=png_transparent&component=proactive&collection=emoji_kitchen_v5&q=${encodeURIComponent(q)}`,
      );
      const url = json?.results?.[0]?.url || json?.results?.[0]?.media_formats?.png_transparent?.url;
      if (!url) return msg.reply('🦈 Combinación no disponible.');
      const buffer = Buffer.from(await (await fetch(url)).arrayBuffer());
      const user = db.getUser(msg.sender);
      const sticker = new Sticker(buffer, {
        pack: user.metadatos || BRAND.packname,
        author: user.metadatos2 || BRAND.author,
        type: StickerTypes.FULL,
        quality: 90,
      });
      await sock.sendMessage(msg.chat, { sticker: await sticker.toBuffer() });
    } catch (e) {
      await msg.reply(`🦈 Error emojimix: ${e.message}`);
    }
  },
};
