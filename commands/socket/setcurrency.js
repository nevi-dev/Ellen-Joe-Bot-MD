import db from '#db';

export default {
  command: ['setcurrency', 'setmoneda', 'setbotcurrency'],
  category: 'socket',
  description: 'Moneda del bot.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} deniques*`);
    db.setSettings(botJid, 'currency', text);
    await msg.reply(`🦈 Moneda → *${text}*`);
  },
};
