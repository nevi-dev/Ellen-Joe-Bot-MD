import db from '#db';

export default {
  command: ['setlink', 'setchannel', 'setbotchannel', 'setbotlink'],
  category: 'socket',
  description: 'Link / canal del bot.',
  owner: true,
  run: async ({ msg, sock, usedPrefix, command, text, botJid }) => {
    if (!text) {
      return msg.reply(
        command.includes('channel')
          ? `🦈 Uso: *${usedPrefix}${command} https://whatsapp.com/channel/XXXX*`
          : `🦈 Uso: *${usedPrefix}${command} <url>*`,
      );
    }
    const value = text.trim();
    if (command === 'setlink') {
      db.setSettings(botJid, 'link', value);
      return msg.reply('🦈 Link del socket guardado.');
    }
    const code = (value.match(
      /(?:https:\/\/)?(?:www\.)?(?:chat\.|wa\.)?whatsapp\.com\/channel\/([0-9A-Za-z]{22,24})/i,
    ) || [])[1];
    if (!code) return msg.reply('🦈 Ese no parece un enlace de canal válido.');
    try {
      const info = await sock.newsletterMetadata('invite', code);
      if (!info?.id) return msg.reply('🦈 No pude leer ese canal.');
      const name = info.thread_metadata?.name?.text || 'Canal';
      db.setSettings(botJid, 'newsletter_id', info.id);
      db.setSettings(botJid, 'nameid', name);
      db.setSettings(botJid, 'link', value.startsWith('http') ? value : `https://whatsapp.com/channel/${code}`);
      return msg.reply(`🦈 Canal del socket → *${name}*.`);
    } catch (e) {
      return msg.reply(`🦈 Falló al resolver el canal.\n› ${e.message || e}`);
    }
  },
};
