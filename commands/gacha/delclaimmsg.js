import db from '#db';

export default {
  command: ['delclaimmsg', 'resetclaimmsg'],
  category: 'gacha',
  description: 'Reset mensaje de claim.',
  run: async ({ msg }) => {
    db.setUser(msg.sender, 'claimMessage', '');
    await msg.reply('🦈 Mensaje de claim restablecido.');
  },
};
