import db from '#db';

export default {
  command: ['setmeta', 'wm', 'setstickermeta'],
  category: 'stickers',
  description: 'Metadata de stickers.',
  run: async ({ msg, usedPrefix, command, text }) => {
    if (!text || !text.includes('|')) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} pack | autor*`);
    }
    const [pack, author] = text.split('|').map((x) => x.trim());
    db.setUser(msg.sender, 'metadatos', pack || '');
    db.setUser(msg.sender, 'metadatos2', author || '');
    await msg.reply(`🦈 Metadata guardada.\n› Pack: *${pack}*\n› Autor: *${author}*`);
  },
};
