import db from '#db';

export default {
  command: ['setpackpublic', 'setpackpub', 'packpublic'],
  category: 'stickers',
  description: 'Hacer público un pack.',
  run: async ({ msg, usedPrefix, command, args }) => {
    try {
      if (!args.length) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
      const packName = args.join(' ').trim();
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      const pack = packs.find((p) => p.name.toLowerCase() === packName.toLowerCase());
      if (!pack) return msg.reply(`🦈 No encontré *${packName}*.`);
      if (pack.spackpublic === 1) return msg.reply(`🦈 *${pack.name}* ya es público.`);
      pack.spackpublic = 1;
      pack.lastModified = String(Date.now());
      db.setStickersPack(msg.sender, 'packs', packs);
      await msg.reply(`🦈 *${pack.name}* ahora es público.`);
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
