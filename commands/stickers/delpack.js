import db from '#db';

export default {
  command: ['delpack'],
  category: 'stickers',
  description: 'Eliminar un pack de stickers.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      if (!args.length) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
      const packName = args.join(' ').trim();
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      const idx = packs.findIndex((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (idx === -1) return msg.reply(`🦈 No existe el pack *${packName}*.`);
      const deleted = packs.splice(idx, 1)[0];
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 Pack *${deleted.name}* eliminado. Adiós.`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
