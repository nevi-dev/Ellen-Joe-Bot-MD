import db from '#db';

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function parseBirth(raw, yearNow) {
  const text = String(raw || '').trim();
  const m = text.match(/^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{4}))?$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = m[3] ? Number(m[3]) : yearNow;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (year > yearNow) return `año`;
  if (yearNow - year > 120) return `edad`;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return `${DAYS[d.getDay()]}, ${day} de ${MONTHS[month - 1]} de ${year}`;
}

export default {
  command: ['setbirth', 'setcumple'],
  category: 'profile',
  description: 'Definir tu cumpleaños.',
  run: async ({ msg, args, usedPrefix, command }) => {
    const input = args.join(' ').trim();
    if (!input) {
      return msg.reply(
        `🦈 Usa una fecha.\n› *${usedPrefix}${command} 01/01/2000*\n› *${usedPrefix}${command} 01/01*`,
      );
    }
    const yearNow = new Date().getFullYear();
    const birth = parseBirth(input, yearNow);
    if (birth === 'año') return msg.reply(`🦈 El año no puede ser mayor a *${yearNow}*.`);
    if (birth === 'edad') return msg.reply('🦈 Esa fecha no es válida.');
    if (!birth) return msg.reply(`🦈 Fecha inválida. Ejemplo: *${usedPrefix}${command} 15/08/2001*`);
    db.setUser(msg.sender, 'birth', birth);
    await msg.reply(`🦈 Cumpleaños: *${birth}*`);
  },
};
