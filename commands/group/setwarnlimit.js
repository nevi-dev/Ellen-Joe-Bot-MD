import db from '#db';

export default {
  command: ['setwarnlimit'],
  category: 'group',
  description: 'Límite de warns.',
  admin: true,
  group: true,
  run: async ({ msg, args }) => {
    const n = parseInt(args[0], 10);
    if (!n || n < 1) return msg.reply('🦈 Indica un número ≥ 1.');
    db.setChat(msg.chat, 'warnLimit', n);
    await msg.reply(`🦈 Límite de warns: *${n}*`);
  },
};
