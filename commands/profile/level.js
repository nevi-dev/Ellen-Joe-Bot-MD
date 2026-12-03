import db from '#db';
import { mentionedOrQuoted } from '#bus/serialize.js';

const xpNeed = (level) => 100 + (level || 0) * 50;

export default {
  command: ['level', 'lvl', 'nivel'],
  category: 'profile',
  description: 'Ver nivel y experiencia.',
  run: async ({ msg, text }) => {
    const target = mentionedOrQuoted(msg, text) || msg.sender;
    const u = db.getUser(target);
    const name = u.name || target.split('@')[0];
    const level = u.level || 0;
    const exp = u.exp || 0;
    const need = xpNeed(level);
    const pct = need > 0 ? Math.min(100, Math.floor((exp / need) * 100)) : 0;
    const ranked = (db.getUser(null, { orderBy: 'level' }) || []).slice().sort((a, b) => {
      if ((b.level || 0) !== (a.level || 0)) return (b.level || 0) - (a.level || 0);
      return (b.exp || 0) - (a.exp || 0);
    });
    const rank = ranked.findIndex((r) => r.id === target) + 1;
    await msg.reply(
      `🦈 *${name}*\n› Nivel: *${level}*\n› XP: *${exp.toLocaleString()} / ${need.toLocaleString()}* _(${pct}%)_\n› Puesto: *#${rank || '—'}*\n› Comandos: *${Number(u.usedcommands || 0).toLocaleString()}*`,
    );
  },
};
