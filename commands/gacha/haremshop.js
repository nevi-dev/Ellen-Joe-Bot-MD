import db from '#db';
import { ensureGachaEnabled } from '#services/character.js';

export default {
  command: ['haremshop', 'wshop', 'tiendawaifus'],
  category: 'gacha',
  description: 'Personajes en venta del chat.',
  run: async ({ msg, usedPrefix, chat, args }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const all = db.getSale().filter((s) => s.chatId === msg.chat || String(s.id || '').startsWith(msg.chat));
    if (!all.length) return msg.reply('🦈 Tienda vacía.');
    const page = Math.max(1, parseInt(args[0] || '1', 10) || 1);
    const size = 15;
    const slice = all.slice((page - 1) * size, page * size);
    const lines = slice.map((s, i) => `${(page - 1) * size + i + 1}. *${s.name}* · ${Number(s.price).toLocaleString()} · @${String(s.user).split('@')[0]}`);
    await msg.reply(`🦈 Tienda waifus · pág ${page}\n${lines.join('\n')}`);
  },
};
