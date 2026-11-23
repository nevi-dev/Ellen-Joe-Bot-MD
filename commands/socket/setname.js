import db from '#db';

export default {
  command: ['setname', 'setbotname', 'namebot'],
  category: 'socket',
  description: 'Nombre del bot.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid, sock }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
    db.setSettings(botJid, 'namebot', text);
    db.setSettings(botJid, 'botname', text);
    try { await sock.updateProfileName(text); } catch {}
    await msg.reply(`🦈 Nombre → *${text}*`);
  },
};
