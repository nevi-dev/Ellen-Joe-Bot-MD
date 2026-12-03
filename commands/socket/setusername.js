import db from '#db';

export default {
  command: ['setusername'],
  category: 'socket',
  description: 'Nombre de usuario del bot (perfil WA).',
  owner: true,
  run: async ({ msg, sock, usedPrefix, command, args, botJid }) => {
    const value = args.join(' ').trim();
    if (!value) return msg.reply(`🦈 Uso: *${usedPrefix}${command} Ellen Joe*`);
    try {
      await sock.updateProfileName(value);
      db.setSettings(botJid, 'namebot', value);
      db.setSettings(botJid, 'botname', value);
      await msg.reply(`🦈 Username del socket → *${value}*`);
    } catch (e) {
      await msg.reply(`🦈 No pude cambiar el username: ${e.message}`);
    }
  },
};
