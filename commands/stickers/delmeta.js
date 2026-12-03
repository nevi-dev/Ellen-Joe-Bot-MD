import db from '#db';

export default {
  command: ['delmeta', 'delstickermeta'],
  category: 'stickers',
  description: 'Borrar metadata stickers.',
  run: async ({ msg }) => {
    db.setUser(msg.sender, 'metadatos', '');
    db.setUser(msg.sender, 'metadatos2', '');
    await msg.reply('🦈 Metadata borrada.');
  },
};
