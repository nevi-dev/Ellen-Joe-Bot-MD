import { ensureGachaEnabled, getSerieByQuery } from '#services/character.js';

export default {
  command: ['serieinfo', 'ainfo', 'animeinfo'],
  category: 'gacha',
  description: 'Info de una serie.',
  run: async ({ msg, usedPrefix, command, chat, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <serie>*`);
    const s = getSerieByQuery(text);
    if (!s) return msg.reply('🦈 Serie no encontrada.');
    const top = (s.characters || []).slice().sort((a, b) => (b.value || 0) - (a.value || 0)).slice(0, 10);
    await msg.reply(
      `🦈 *${s.name}*\nTags: ${(s.tags || []).join(', ') || '—'}\nPersonajes: *${(s.characters || []).length}*\n\n` +
      top.map((c, i) => `${i + 1}. ${c.name} · ${Number(c.value || 0).toLocaleString()}`).join('\n')
    );
  },
};
