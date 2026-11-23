import db from '#db';

export default {
  command: ['bot', 'botoff', 'boton', 'botapagar', 'botencender'],
  category: 'group',
  description: 'Encender/apagar el bot en este grupo.',
  admin: true,
  group: true,
  run: async ({ msg, sock, usedPrefix, command, args }) => {
    const mode = ['botoff', 'botapagar'].includes(command)
      ? 'off'
      : ['boton', 'botencender'].includes(command)
        ? 'on'
        : String(args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(mode)) {
      const estado = Number(db.getChat(msg.chat).isBanned) ? 'off' : 'on';
      return msg.reply(
        `🦈 Estado del bot aquí: *${estado}*\n› Cambia con *${usedPrefix}bot on* o *${usedPrefix}bot off*.`,
      );
    }
    const chat = db.getChat(msg.chat);
    const ya = Number(chat.isBanned) ? 'off' : 'on';
    if (ya === mode) {
      return msg.reply(`🦈 El bot ya estaba *${mode === 'off' ? 'apagado' : 'encendido'}* en este grupo.`);
    }
    db.setChat(msg.chat, 'isBanned', mode === 'off' ? 1 : 0);
    await msg.reply(
      mode === 'off'
        ? '🦈 Bot *apagado* en este grupo. Silencio profesional… hasta que me enciendas.'
        : '🦈 Bot *encendido* en este grupo. Victoria Housekeeping, a su servicio.',
    );
  },
};
