import db from '#db';
import { botJidFromSock } from '#utils/jid.js';

export default {
  command: ['setprimary'],
  category: 'group',
  description: 'Bot primario del grupo.',
  admin: true,
  group: true,
  run: async ({ msg, sock }) => {
    const jid = botJidFromSock(sock);
    db.setChat(msg.chat, 'primaryBot', jid);
    await msg.reply(`🦈 Primario: *${jid}*`);
  },
};
