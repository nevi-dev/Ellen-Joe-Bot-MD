import db from '#db';

export default {
  command: ['delhobby', 'delpasatiempo', 'removehobby'],
  category: 'profile',
  description: 'Borrar tu pasatiempo.',
  run: async ({ msg }) => {
    const u = db.getUser(msg.sender);
    if (!u.pasatiempo) return msg.reply('🦈 No tienes pasatiempo guardado.');
    db.setUser(msg.sender, 'pasatiempo', '');
    await msg.reply('🦈 Pasatiempo eliminado.');
  },
};
