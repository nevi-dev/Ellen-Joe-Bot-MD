import db from '#db';

export default {
  command: ['warns'],
  category: 'group',
  description: 'Ver warns.',
  group: true,
  run: async ({ msg, chat }) => {
    const target = msg.mention?.[0] || msg.quoted?.sender || msg.sender;
    const u = db.getChatUser(msg.chat, target);
    await msg.reply(`🦈 Warns: *${u.warns || 0}/${chat.warnLimit || 3}*`);
  },
};
