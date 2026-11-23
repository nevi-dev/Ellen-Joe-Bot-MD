import db from '#db';

export default {
  command: ['delgenre', 'delgenero'],
  category: 'profile',
  description: 'Quitar tu género.',
  run: async ({ msg }) => {
    const u = db.getUser(msg.sender);
    if (!u.genre) return msg.reply('🦈 No tienes género guardado.');
    db.setUser(msg.sender, 'genre', '');
    await msg.reply('🦈 Género eliminado.');
  },
};
