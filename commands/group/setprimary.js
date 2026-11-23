import db from '#db';
import { botJidFromSock, jidToNumber, normalizePhone } from '#utils/jid.js';

export default {
  command: ['setprimary', 'primario'],
  category: 'group',
  description: 'Bot primario del grupo.',
  admin: true,
  group: true,
  run: async ({ msg, sock, args, usedPrefix }) => {
    const self = botJidFromSock(sock);
    const raw = String(args[0] || '').toLowerCase();
    const current = db.getChat(msg.chat).primaryBot;

    if (['off', 'reset', 'ninguno', 'todos'].includes(raw)) {
      db.setChat(msg.chat, 'primaryBot', null);
      return msg.reply('🦈 Primario desactivado: responden todos los bots del grupo.');
    }

    const mentioned = msg.mention?.[0] || '';
    const target = mentioned || (raw && !raw.startsWith('@') ? raw : raw.replace(/^@/, ''));
    if (!target) {
      db.setChat(msg.chat, 'primaryBot', self);
      return msg.reply(
        `🦈 Primario: *${self}*\n› Cambiar a otro bot: *${usedPrefix}setprimary @bot*\n› Quitar: *${usedPrefix}setprimary off*`,
      );
    }

    const num = normalizePhone(jidToNumber(target) || target);
    if (!num) {
      return msg.reply(
        `🦈 Uso: *${usedPrefix}setprimary* · *${usedPrefix}setprimary @bot* · *${usedPrefix}setprimary off*` +
          (current ? `\n› Actual: *${current}*` : ''),
      );
    }
    const jid = `${num}@s.whatsapp.net`;
    db.setChat(msg.chat, 'primaryBot', jid);
    await msg.reply(`🦈 Primario: *${jid}*\n› Quitar: *${usedPrefix}setprimary off*`);
  },
};
