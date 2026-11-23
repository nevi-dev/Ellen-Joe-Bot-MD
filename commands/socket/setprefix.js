import db from '#db';

export default {
  command: ['setprefix', 'prefix', 'setbotprefix'],
  category: 'socket',
  description: 'Cambiar prefijos.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} . / #*`);
    const list = text.split(/\s+/).filter(Boolean).slice(0, 5);
    db.setSettings(botJid, 'prefix', JSON.stringify(list));
    await msg.reply(`🦈 Prefijos: ${list.map((p) => `*${p}*`).join(' ')}`);
  },
};
