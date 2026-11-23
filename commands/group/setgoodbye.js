import db from '#db';

export default {
  command: ['setgoodbye'],
  category: 'group',
  description: 'Mensaje de despedida.',
  admin: true,
  group: true,
  run: async ({ msg, text, usedPrefix, command }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} texto*`);
    db.setChat(msg.chat, 'sGoodbye', text);
    db.setChat(msg.chat, 'goodbye', 1);
    await msg.reply('🦈 Goodbye guardado.');
  },
};
