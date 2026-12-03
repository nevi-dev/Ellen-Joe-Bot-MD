import db from '#db';

export default {
  command: ['setpackprivate', 'setpackpriv', 'packprivate'],
  category: 'stickers',
  description: 'Hacer privado un pack.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      if (!args.length) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
      const packName = args.join(' ').trim();
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      const pack = packs.find((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (!pack) return msg.reply(`🦈 No encontré *${packName}*.`);
      if (pack.spackpublic !== 1) return msg.reply(`🦈 *${pack.name}* ya es privado.`);
      pack.spackpublic = 0;
      pack.lastModified = String(Date.now());
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 *${pack.name}* ahora es privado.`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
