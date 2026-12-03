import db from '#db';
import { jidToNumber } from '#utils/jid.js';

export default {
  command: ['favboard', 'topfav', 'favoritetop', 'favtop'],
  category: 'gacha',
  description: 'Ranking de favoritos.',
  run: async ({ msg, sock }) => {
    const users = db.getUser();
    const list = (Array.isArray(users) ? users : [])
      .filter((u) => u.favourite)
      .slice(0, 15);
    if (!list.length) return msg.reply('🦈 Nadie tiene favorito aún.');
    const mentions = list.map((u) => u.id);
    const lines = list.map((u, i) => `${i + 1}. @${jidToNumber(u.id)} › ${u.favourite}`);
    await sock.sendMessage(msg.chat, { text: `🦈 *Favoritos*\n\n${lines.join('\n')}`, mentions });
  },
};
