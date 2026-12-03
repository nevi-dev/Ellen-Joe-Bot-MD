import db from '#db';

const GENRES = [
  'Hombre',
  'Mujer',
  'Femboy',
  'Transgénero',
  'Gay',
  'Lesbiana',
  'No Binario',
  'Pansexual',
  'Bisexual',
  'Asexual',
  'Therian',
];

export default {
  command: ['setgenre', 'setgenero'],
  category: 'profile',
  description: 'Definir tu género.',
  run: async ({ msg, args, usedPrefix, command }) => {
    const input = args.join(' ').trim().toLowerCase();
    if (!input) {
      return msg.reply(
        `🦈 Indica un género.\n› *${usedPrefix}${command} hombre*\n› *${usedPrefix}${command} 2*`,
      );
    }
    let genre = null;
    if (/^\d+$/.test(input)) {
      const idx = parseInt(input, 10) - 1;
      if (idx >= 0 && idx < GENRES.length) genre = GENRES[idx];
    } else {
      genre = GENRES.find((g) => g.toLowerCase() === input) || null;
    }
    if (!genre) {
      const list = GENRES.map((g, i) => `${i + 1}. ${g}`).join('\n');
      return msg.reply(`🦈 Género inválido.\n\n${list}`);
    }
    db.setUser(msg.sender, 'genre', genre);
    await msg.reply(`🦈 Género: *${genre}*`);
  },
};
