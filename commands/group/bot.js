import db from '#db';
import { jidToNumber } from '#utils/jid.js';

export default {
  command: ['bot', 'botoff', 'boton', 'botapagar', 'botencender'],
  category: 'group',
  description: 'Encender/apagar ESTE bot en este grupo (los demás bots no se tocan).',
  admin: true,
  group: true,
  run: async ({ msg, usedPrefix, command, args, botJid }) => {
    const selfNum = jidToNumber(botJid) || 'este bot';
    const mode = ['botoff', 'botapagar'].includes(command)
      ? 'off'
      : ['boton', 'botencender'].includes(command)
        ? 'on'
        : String(args[0] || '').toLowerCase();
    const chat = db.getChat(msg.chat);
    const isOff = Number(chat.isBanned) === 1 || db.isBotOff(msg.chat, botJid);

    if (!['on', 'off'].includes(mode)) {
      return msg.reply(
        `🦈 Estado del bot *${selfNum}* aquí: *${isOff ? 'off' : 'on'}*` +
          `\n› Cambia con *${usedPrefix}bot on* o *${usedPrefix}bot off*.` +
          `\n_El apagado es solo para este bot; los demás siguen activos._`,
      );
    }
    const ya = isOff ? 'off' : 'on';
    if (ya === mode) {
      return msg.reply(
        `🦈 El bot *${selfNum}* ya estaba *${mode === 'off' ? 'apagado' : 'encendido'}* en este grupo.`,
      );
    }
    db.setBotOff(msg.chat, botJid, mode === 'off');
    if (mode === 'off' && chat.primaryBot && jidToNumber(chat.primaryBot) === jidToNumber(botJid)) {
      // Si el primario se apaga, los demás bots del grupo deben poder responder.
      db.setChat(msg.chat, 'primaryBot', null);
    }
    await msg.reply(
      mode === 'off'
        ? `🦈 Bot *${selfNum}* *apagado* en este grupo. Los demás bots siguen respondiendo.`
        : `🦈 Bot *${selfNum}* *encendido* en este grupo. Victoria Housekeeping, a su servicio.`,
    );
  },
};
