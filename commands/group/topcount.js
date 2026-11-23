import db from '#db';
import { jidToNumber } from '#utils/jid.js';

export default {
  command: ['topcount', 'topmsg', 'topmsgcount', 'topmensajes', 'topmessages', 'mensajes', 'messages'],
  category: 'group',
  description: 'Top mensajes del grupo.',
  group: true,
  run: async ({ msg, sock }) => {
    const users = db.getChatUser(msg.chat);
    const ranked = (Array.isArray(users) ? users : [])
      .map((u) => {
        const stats = typeof u.stats === 'object' ? u.stats : {};
        let msgs = 0;
        let cmds = 0;
        for (const day of Object.values(stats || {})) {
          msgs += Number(day?.msgs || 0);
          cmds += Number(day?.cmds || 0);
        }
        return { id: u.user_id, total: msgs + cmds, msgs, cmds };
      })
      .filter((u) => u.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    if (!ranked.length) return msg.reply('🦈 Aún no hay estadísticas.');
    const mentions = ranked.map((u) => u.id);
    const lines = ranked.map((u, i) => `${i + 1}. @${jidToNumber(u.id)} › ${u.total} (${u.cmds} cmds)`);
    await sock.sendMessage(msg.chat, { text: `🦈 *Top actividad*\n\n${lines.join('\n')}`, mentions });
  },
};
