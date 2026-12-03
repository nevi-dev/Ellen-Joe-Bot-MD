import { ensureGachaEnabled, seriesList } from '#services/character.js';

export default {
  command: ['serielist', 'slist', 'animelist'],
  category: 'gacha',
  description: 'Listar series del catálogo.',
  run: async ({ msg, usedPrefix, chat, args }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const page = Math.max(1, parseInt(args[0] || '1', 10) || 1);
    const all = seriesList().sort((a, b) => a.name.localeCompare(b.name));
    const size = 20;
    const slice = all.slice((page - 1) * size, page * size);
    if (!slice.length) return msg.reply('🦈 Página vacía.');
    const lines = slice.map((s, i) => `${(page - 1) * size + i + 1}. *${s.name}* (${s.count})`);
    await msg.reply(`🦈 Series · pág ${page}/${Math.ceil(all.length / size)}\n${lines.join('\n')}`);
  },
};
