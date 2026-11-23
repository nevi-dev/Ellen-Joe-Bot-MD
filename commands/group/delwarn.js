import db from '#db';

export default {
  command: ['delwarn'],
  category: 'group',
  description: 'Quitar warns.',
  admin: true,
  group: true,
  run: async ({ msg, args }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply('🦈 Menciona a alguien.');
    if ((args[0] || '').toLowerCase() === 'all') {
      db.setChatUser(msg.chat, target, 'warns', 0);
      return msg.reply('🦈 Warns en 0.');
    }
    const u = db.getChatUser(msg.chat, target);
    db.setChatUser(msg.chat, target, 'warns', Math.max(0, (u.warns || 0) - 1));
    await msg.reply('🦈 −1 warn.');
  },
};
