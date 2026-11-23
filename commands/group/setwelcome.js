import db from '#db';

export default {
  command: ['setwelcome'],
  category: 'group',
  description: 'Mensaje de bienvenida.',
  admin: true,
  group: true,
  run: async ({ msg, text, usedPrefix, command }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} texto* (usa @user)`);
    db.setChat(msg.chat, 'sWelcome', text);
    db.setChat(msg.chat, 'welcome', 1);
    await msg.reply('🦈 Welcome guardado.');
  },
};
