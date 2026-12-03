import { jidToNumber } from '#utils/jid.js';
import { mentionedOrQuoted } from '#bus/serialize.js';
import { pick } from '#utils/time.js';

const BOLA8 = [
  'Sí, sin dudarlo.',
  'No cuentes con eso.',
  'Tal vez. Pregunta otra vez.',
  'Obvio que sí.',
  'Ni de broma.',
  'Las estrellas dicen que sí.',
  'Las estrellas dicen que no.',
  'Pregúntame luego. Estoy limpiando.',
  'Mi instinto dice que sí.',
  'El Hollow dice que mejor no.',
  'Definitivamente.',
  'No lo veo probable.',
];

const VERDADES = [
  '¿Cuál fue tu último mensaje que borraste?',
  '¿A quién de este grupo le tienes más cariño?',
  '¿Cuál es tu mayor vergüenza reciente?',
  '¿Qué canción escuchas cuando nadie te ve?',
  '¿Cuántas horas dormiste anoche?',
  '¿Cuál es el apodo que más odias?',
  '¿A quién le darías tu último denique?',
  '¿Qué talento oculto tienes?',
];

const RETOS = [
  'Escribe tres emojis que describan tu día.',
  'Manda un sticker sin explicar por qué.',
  'Cuenta un chiste malo en el grupo.',
  'Escribe tu nombre al revés.',
  'Menciona a alguien y dile algo bonito.',
  'Manda tu última captura de pantalla sin borrar nada.',
  'Habla como Ellen hasta tu próximo mensaje.',
  'Manda un audio de tres segundos cantando.',
];

const PIROPOS = [
  'Si limpiar el Hollow fuera un arte, tú serías la obra maestra.',
  'Contigo hasta las tuberías más viejas parecen nuevas.',
  'Tienes la energía de un día libre con paga doble.',
  'Eres más brillante que el suelo recién pulido.',
  'Si fueras un servicio de limpieza, te contrataría sin dudarlo.',
];

const INSULTOS = [
  'Tienes la puntería de una escoba sin cerdas.',
  'Eres el equivalente humano de un cable enredado.',
  'Tu planificación tiene la estructura de una sopa.',
  'Hasta el polvo del Hollow se organiza mejor que tú.',
  'Pareces un cubo sin fondo: mucha entrada y ningún resultado.',
];

const DATOS = [
  'Los pulpos tienen tres corazones y sangre azul.',
  'El nombre real de Ellen Joe viene de un tiburón martillo.',
  'Un día en Venus dura más que un año venusino.',
  'El papel higiénico se inventó en China en el siglo VI.',
  'El metal más abundante en la Tierra es el hierro.',
  'Los tiburones existen desde antes que los árboles.',
];

function resolveWho(msg, text) {
  const target = mentionedOrQuoted(msg, text);
  return target || msg.sender;
}

function nameOf(msg, jid) {
  return jid === msg.sender
    ? msg.pushName || jidToNumber(jid)
    : `@${jidToNumber(jid)}`;
}

export default [
  {
    command: ['8ball', 'bola8', 'oraculo'],
    category: 'games',
    description: 'Pregunta a la bola 8.',
    run: async ({ msg, usedPrefix, command, text }) => {
      const question = String(text || '').trim();
      if (!question) return msg.reply(`🦈 Uso: *${usedPrefix}${command} ¿me irá bien hoy?*`);
      await msg.reply(`🎱 *${question}*\n→ ${pick(BOLA8)}`);
    },
  },
  {
    command: ['dado', 'dice'],
    category: 'games',
    description: 'Lanza uno o varios dados.',
    run: async ({ msg, usedPrefix, command, text }) => {
      const raw = String(text || '').trim().toLowerCase();
      let count = 1;
      let sides = 6;
      const spec = raw.match(/^(\d{1,2})?\s*[dx]\s*(\d{1,4})$/i);
      if (spec) {
        count = Math.min(Math.max(parseInt(spec[1] || '1', 10) || 1, 1), 20);
        sides = Math.min(Math.max(parseInt(spec[2], 10) || 6, 2), 1000);
      } else if (raw) {
        sides = Math.min(Math.max(parseInt(raw, 10) || 6, 2), 1000);
      }
      const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
      const total = rolls.reduce((a, b) => a + b, 0);
      const detail = count > 1 ? `\n› Tiradas: ${rolls.join(' · ')}` : '';
      await msg.reply(`🎲 *${count}d${sides}* → *${total}*${detail}`);
    },
  },
  {
    command: ['moneda', 'caraocruz'],
    category: 'games',
    description: 'Lanza una moneda.',
    run: async ({ msg }) => {
      await msg.reply(`🪙 Salió *${Math.random() < 0.5 ? 'cara' : 'cruz'}*.`);
    },
  },
  {
    command: ['elegir', 'choose'],
    category: 'games',
    description: 'Elige entre opciones separadas por |.',
    run: async ({ msg, usedPrefix, command, text }) => {
      const options = String(text || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      if (options.length < 2) {
        return msg.reply(`🦈 Uso: *${usedPrefix}${command} pizza | sushi | tacos*`);
      }
      await msg.reply(`🎯 Elijo: *${pick(options)}*`);
    },
  },
  {
    command: ['verdad', 'truth'],
    category: 'games',
    description: 'Pregunta de verdad.',
    run: async ({ msg }) => {
      await msg.reply(`💬 *Verdad*\n› ${pick(VERDADES)}`);
    },
  },
  {
    command: ['reto', 'dare'],
    category: 'games',
    description: 'Reto para el grupo.',
    run: async ({ msg }) => {
      await msg.reply(`🔥 *Reto*\n› ${pick(RETOS)}`);
    },
  },
  {
    command: ['piropo', 'halago', 'compliment'],
    category: 'games',
    description: 'Dedica un piropo.',
    run: async ({ msg, text }) => {
      const target = resolveWho(msg, text);
      await msg.reply(`💐 *${nameOf(msg, target)}*\n› ${pick(PIROPOS)}`, { mentions: [target] });
    },
  },
  {
    command: ['insulto', 'roast'],
    category: 'games',
    description: 'Suelta un roast.',
    run: async ({ msg, text }) => {
      const target = resolveWho(msg, text);
      await msg.reply(`🦈 *${nameOf(msg, target)}*\n› ${pick(INSULTOS)}`, { mentions: [target] });
    },
  },
  {
    command: ['dato', 'sabiasque', 'curiosidad'],
    category: 'games',
    description: 'Dato curioso.',
    run: async ({ msg }) => {
      await msg.reply(`🧠 *Dato*\n› ${pick(DATOS)}`);
    },
  },
];
