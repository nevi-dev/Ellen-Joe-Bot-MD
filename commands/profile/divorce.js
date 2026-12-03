import db from '#db';

export default {
  command: ['divorce', 'divorcio', 'divorciar'],
  category: 'profile',
  description: 'Divorciarte.',
  run: async ({ msg }) => {
    const u = db.getUser(msg.sender);
    if (!u.marry) {
      const word = u.genre === 'Mujer' ? 'casada' : u.genre === 'Hombre' ? 'casado' : 'casadx';
      return msg.reply(`🦈 No estás ${word}.`);
    }
    const partnerId = u.marry;
    const partner = db.getUser(partnerId);
    const myName = u.name || msg.sender.split('@')[0];
    const theirName = partner?.name || partnerId.split('@')[0];
    db.setUser(msg.sender, 'marry', '');
    db.setUser(partnerId, 'marry', '');
    await msg.reply(`🦈 *${myName}* se divorció de *${theirName}*.`);
  },
};
