import db from '#db';

export default {
  command: ['self', 'public', 'mode'],
  category: 'socket',
  description: 'Modo self/public.',
  owner: true,
  run: async ({ msg, usedPrefix, command, args, botJid, settings }) => {
    let mode = (args[0] || '').toLowerCase();
    if (command === 'self') mode = mode || 'on';
    if (command === 'public') mode = 'off';
    if (!['on', 'off'].includes(mode)) return msg.reply(`🦈 Uso: *${usedPrefix}self on|off*`);
    db.setSettings(botJid, 'self', mode === 'on' ? 1 : 0);
    await msg.reply(`🦈 Modo *${mode === 'on' ? 'self' : 'público'}*`);
  },
};
