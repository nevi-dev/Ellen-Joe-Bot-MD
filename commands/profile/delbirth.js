import db from '#db';

export default {
  command: ['delbirth', 'delcumple'],
  category: 'profile',
  description: 'Borrar tu cumpleaños.',
  run: async ({ msg }) => {
    const u = db.getUser(msg.sender);
    if (!u.birth) return msg.reply('🦈 No tienes cumpleaños guardado.');
    db.setUser(msg.sender, 'birth', '');
    await msg.reply('🦈 Cumpleaños eliminado.');
  },
};
