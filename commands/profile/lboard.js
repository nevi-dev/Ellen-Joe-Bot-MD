import db from '#db';

const xpNeed = (level) => 100 + (level || 0) * 50;

export default {
  command: ['lboard', 'lb', 'leaderboard', 'topxp'],
  category: 'profile',
  description: 'Ranking por nivel y experiencia.',
  run: async ({ msg, args, usedPrefix, command }) => {
    const users = (db.getUser() || [])
      .filter((u) => (u.level || 0) > 0 || (u.exp || 0) > 0)
      .map((u) => {
        const level = u.level || 0;
        const exp = u.exp || 0;
        const need = xpNeed(level);
        const pct = need > 0 ? Math.min(100, Math.floor((exp / need) * 100)) : 0;
        return {
          name: u.name || u.id?.split('@')[0] || 'Usuario',
          level,
          exp,
          need,
          pct,
        };
      })
      .sort((a, b) => {
        if (b.level !== a.level) return b.level - a.level;
        return b.exp - a.exp;
      });
    if (!users.length) return msg.reply('🦈 Nadie tiene XP todavía.');
    const page = Math.max(1, parseInt(args[0] || '1', 10) || 1);
    const size = 10;
    const pages = Math.max(1, Math.ceil(users.length / size));
    if (page > pages) return msg.reply(`🦈 La página *${page}* no existe. Hay *${pages}*.`);
    const start = (page - 1) * size;
    const slice = users.slice(start, start + size);
    const lines = slice.map(
      (u, i) =>
        `${start + i + 1}. *${u.name}*\n   LVL *${u.level}* · XP *${u.exp.toLocaleString()}/${u.need.toLocaleString()}* _(${u.pct}%)_`,
    );
    let out = `🦈 *Top nivel / XP*\n\n${lines.join('\n\n')}\n\n› Página *${page}* de *${pages}*`;
    if (page < pages) out += `\n› Siguiente: *${usedPrefix}${command} ${page + 1}*`;
    await msg.reply(out);
  },
};
