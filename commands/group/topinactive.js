import db from '#db';
import { jidToNumber } from '#utils/jid.js';

export default {
  command: ['topinactive', 'inactivos', 'topinactivos', 'topinactiveusers'],
  category: 'group',
  description: 'Miembros menos activos.',
  group: true,
  admin: true,
  run: async ({ msg, sock, participants }) => {
    const users = db.getChatUser(msg.chat);
    const map = new Map();
    for (const u of Array.isArray(users) ? users : []) {
      const stats = typeof u.stats === 'object' ? u.stats : {};
      let total = 0;
      for (const day of Object.values(stats || {})) total += Number(day?.msgs || 0) + Number(day?.cmds || 0);
      map.set(u.user_id, total);
    }
    const list = (participants || [])
      .map((p) => ({ id: p.id, total: map.get(p.id) || 0 }))
      .sort((a, b) => a.total - b.total)
      .slice(0, 10);
    const mentions = list.map((u) => u.id);
    const lines = list.map((u, i) => `${i + 1}. @${jidToNumber(u.id)} › ${u.total}`);
    await sock.sendMessage(msg.chat, { text: `🦈 *Menos activos*\n\n${lines.join('\n')}`, mentions });
  },
};
