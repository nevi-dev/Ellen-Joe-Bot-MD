import db from '#db';

export default {
  command: ['count', 'msgcount', 'msg'],
  category: 'group',
  description: 'Contador de mensajes propios.',
  group: true,
  run: async ({ msg }) => {
    const cu = db.getChatUser(msg.chat, msg.sender);
    const stats = cu.stats && typeof cu.stats === 'object' ? cu.stats : {};
    let msgs = 0;
    let cmds = 0;
    for (const day of Object.values(stats)) {
      msgs += Number(day?.msgs || 0);
      cmds += Number(day?.cmds || 0);
    }
    await msg.reply(`🦈 Tu actividad aquí:\n› Mensajes: *${msgs}*\n› Comandos: *${cmds}*`);
  },
};
