import db from '#db';

const FLAGS = {
  welcome: 'welcome',
  goodbye: 'goodbye',
  nsfw: 'nsfw',
  alerts: 'alerts',
  detect: 'alerts',
  gacha: 'gacha',
  economy: 'economy',
  antilinks: 'antilinks',
  antilink: 'antilinks',
  antistatus: 'antistatus',
  antiestados: 'antistatus',
  antiflood: 'antiflood',
  antispam: 'antiflood',
  adminonly: 'adminonly',
  onlyadmin: 'adminonly',
  rpg: 'gacha',
  alertas: 'alerts',
  antienlaces: 'antilinks',
  bienvenida: 'welcome',
  despedida: 'goodbye',
  audios: 'audios',
  audio: 'audios',
  menus: 'audios',
};

export default {
  command: [
    'welcome',
    'goodbye',
    'nsfw',
    'alerts',
    'alertas',
    'detect',
    'gacha',
    'economy',
    'economia',
    'antilinks',
    'antilink',
    'antienlaces',
    'antistatus',
    'antiestados',
    'antiflood',
    'antispam',
    'adminonly',
    'onlyadmin',
    'rpg',
    'bienvenida',
    'despedida',
    'audios',
    'audio',
  ],
  category: 'group',
  description: 'Toggles de grupo on/off.',
  admin: true,
  group: true,
  run: async ({ msg, usedPrefix, command, args }) => {
    const key = FLAGS[command] || command;
    const mode = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(mode)) return msg.reply(`🦈 Uso: *${usedPrefix}${command} on|off*`);
    db.setChat(msg.chat, key, mode === 'on' ? 1 : 0);
    await msg.reply(`🦈 *${key}* → *${mode}*`);
  },
};
