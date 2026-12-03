import db from '#db';
import { BRAND } from '#config';

export default {
  command: ['newpack', 'newstickerpack'],
  category: 'stickers',
  description: 'Crear paquete de stickers.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      const name = args.join(' ').trim();
      if (!name || name.length < 4 || name.length > 64) {
        return msg.reply(`🦈 El nombre del pack debe tener entre 4 y 64 caracteres.\n› *${usedPrefix}${command} MiPack*`);
      }
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      if (packs.find((p) => p.name.toLowerCase() === name.toLowerCase())) {
        return msg.reply('🦈 Ya tienes un pack con ese nombre.');
      }
      const user = db.getUser(msg.sender);
      packs.push({
        id: String(Date.now()),
        lastModified: String(Date.now()),
        name,
        author: BRAND.author || 'Ellen Joe',
        desc: `Pack de ${user.name || msg.pushName || 'alguien'}`,
        stickers: [],
        spackpublic: 0,
      });
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(
        `🦈 Pack *${name}* creado.\n› Agrega stickers: *${usedPrefix}addsticker ${name}* (responde a un sticker)`,
      );
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
