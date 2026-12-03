import db from '#db';

export default {
  command: ['setpackdesc', 'setstickerpackdesc', 'packdesc'],
  category: 'stickers',
  description: 'Cambiar descripción del pack.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      const full = args.join(' ').trim();
      const parts = full.split(/\||•|\//).map((x) => x.trim()).filter(Boolean);
      if (parts.length < 2) {
        return msg.reply(`🦈 Uso: *${usedPrefix}${command} Pack | Descripción*`);
      }
      const packName = parts[0];
      const desc = parts.slice(1).join(' ').trim();
      if (!desc || desc.length > 60) return msg.reply('🦈 Descripción vacía o > 60 caracteres.');
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      const pack = packs.find((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (!pack) return msg.reply(`🦈 No encontré *${packName}*.`);
      pack.desc = desc;
      pack.lastModified = String(Date.now());
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 Descripción de *${pack.name}* actualizada.`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
