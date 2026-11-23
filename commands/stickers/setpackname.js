import db from '#db';

export default {
  command: ['setpackname', 'setstickerpackname', 'packname'],
  category: 'stickers',
  description: 'Renombrar un pack.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      const full = args.join(' ').trim();
      const parts = full.split(/\||•|\//).map((x) => x.trim()).filter(Boolean);
      if (parts.length < 2) {
        return msg.reply(`🦈 Uso: *${usedPrefix}${command} NombreActual | NuevoNombre*`);
      }
      const [packName, newName] = parts;
      if (newName.length < 4 || newName.length > 64) {
        return msg.reply('🦈 El nuevo nombre debe tener entre 4 y 64 caracteres.');
      }
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      if (packs.find((p) => p.name.toLowerCase() === newName.toLowerCase())) {
        return msg.reply('🦈 Ya tienes un pack con ese nombre.');
      }
      const pack = packs.find((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (!pack) return msg.reply(`🦈 No encontré *${packName}*.`);
      const old = pack.name;
      pack.name = newName;
      pack.lastModified = String(Date.now());
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 *${old}* → *${newName}*`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
