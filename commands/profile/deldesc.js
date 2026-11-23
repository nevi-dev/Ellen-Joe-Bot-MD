import db from '#db';

export default {
  command: ['deldesc', 'deldescription', 'delbio'],
  category: 'profile',
  description: 'Borrar tu descripción.',
  run: async ({ msg }) => {
    const u = db.getUser(msg.sender);
    if (!u.description) return msg.reply('🦈 No tienes descripción.');
    db.setUser(msg.sender, 'description', '');
    await msg.reply('🦈 Descripción eliminada.');
  },
};
