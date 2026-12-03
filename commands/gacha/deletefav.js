import db from '#db';

export default {
  command: ['deletefav', 'delfav'],
  category: 'gacha',
  description: 'Quitar favorito.',
  run: async ({ msg }) => {
    db.setUser(msg.sender, 'favourite', '');
    await msg.reply('🦈 Favorito eliminado.');
  },
};
