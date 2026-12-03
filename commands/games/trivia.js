import { ensureEconomy, addCoins, currencyOf } from '#services/economy.js';

const BANK = [
  { q: '¿Cuál es el planeta más grande del sistema solar?', options: ['Saturno', 'Júpiter', 'Neptuno', 'Marte'], answer: 1 },
  { q: '¿Quién escribió "Cien años de soledad"?', options: ['Mario Vargas Llosa', 'Pablo Neruda', 'Gabriel García Márquez', 'Jorge Luis Borges'], answer: 2 },
  { q: '¿Cuántos corazones tiene un pulpo?', options: ['Uno', 'Dos', 'Tres', 'Cuatro'], answer: 2 },
  { q: '¿Cuál es el océano más grande?', options: ['Atlántico', 'Índico', 'Ártico', 'Pacífico'], answer: 3 },
  { q: '¿En qué país se inventó el papel?', options: ['Egipto', 'China', 'Grecia', 'India'], answer: 1 },
  { q: '¿Cuál es el metal más abundante en la Tierra?', options: ['Cobre', 'Aluminio', 'Hierro', 'Oro'], answer: 2 },
  { q: '¿Cuántos huesos tiene el cuerpo humano adulto?', options: ['206', '180', '230', '190'], answer: 0 },
  { q: '¿Qué animal es el más rápido del mundo?', options: ['León', 'Halcón peregrino', 'Guepardo', 'Águila real'], answer: 1 },
  { q: '¿Cuál es el idioma con más hablantes nativos?', options: ['Inglés', 'Español', 'Mandarín', 'Hindi'], answer: 2 },
  { q: '¿Qué gas respiran las plantas para la fotosíntesis?', options: ['Oxígeno', 'Nitrógeno', 'Dióxido de carbono', 'Hidrógeno'], answer: 2 },
  { q: '¿Quién pintó la Mona Lisa?', options: ['Miguel Ángel', 'Rafael', 'Leonardo da Vinci', 'Donatello'], answer: 2 },
  { q: '¿Cuál es la capital de Australia?', options: ['Sídney', 'Melbourne', 'Canberra', 'Perth'], answer: 2 },
  { q: '¿Cuántos lados tiene un hexágono?', options: ['Cinco', 'Seis', 'Siete', 'Ocho'], answer: 1 },
  { q: '¿Qué elemento tiene el símbolo "O"?', options: ['Oro', 'Osmio', 'Oxígeno', 'Oganesón'], answer: 2 },
  { q: '¿En qué año llegó el humano a la Luna?', options: ['1965', '1969', '1972', '1959'], answer: 1 },
  { q: '¿Cuál es el animal terrestre más grande?', options: ['Rinoceronte', 'Jirafa', 'Elefante africano', 'Hipopótamo'], answer: 2 },
  { q: '¿Qué instrumento tiene 88 teclas?', options: ['Órgano', 'Piano', 'Acordeón', 'Sintetizador'], answer: 1 },
  { q: '¿Cuál es el desierto más grande del mundo?', options: ['Sahara', 'Gobi', 'Antártico', 'Atacama'], answer: 2 },
  { q: '¿Quién formuló la teoría de la relatividad?', options: ['Newton', 'Einstein', 'Galileo', 'Tesla'], answer: 1 },
  { q: '¿Cuántas patas tiene una araña?', options: ['Seis', 'Ocho', 'Diez', 'Doce'], answer: 1 },
];

const TTL = 120_000;
const sessions = (globalThis.__ellenTriviaSessions ??= new Map());

const clean = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

function stop(key) {
  const s = sessions.get(key);
  if (s?.timer) clearTimeout(s.timer);
  sessions.delete(key);
}

function start(key, question, msg) {
  stop(key);
  const timer = setTimeout(() => {
    if (!sessions.has(key)) return;
    sessions.delete(key);
    Promise.resolve(
      msg.reply(`🦈 Se acabó el tiempo. La respuesta era *${question.options[question.answer]}*.`),
    ).catch(() => {});
  }, TTL);
  timer.unref?.();
  sessions.set(key, { question, attempts: 2, timer });
}

export default {
  command: ['trivia', 'quiz'],
  category: 'games',
  description: 'Trivia con recompensa.',
  run: async ({ msg, usedPrefix, command, text, chat, settings }) => {
    const key = msg.chat;
    const raw = String(text || '').trim();
    const session = sessions.get(key);

    if (!session || /^(nueva|nuevo|start|empezar|reset)$/i.test(raw)) {
      const question = BANK[Math.floor(Math.random() * BANK.length)];
      start(key, question, msg);
      const options = question.options.map((o, i) => `› *${i + 1}.* ${o}`).join('\n');
      return msg.reply(
        `🧠 *Trivia*\n› ${question.q}\n\n${options}\n\n` +
          `Responde con *${usedPrefix}${command} 1-4*. Tienes *2* intentos y 2 minutos.`,
      );
    }

    if (!raw) {
      return msg.reply(`🦈 Responde con *${usedPrefix}${command} 1-4*.`);
    }

    const byIndex = parseInt(raw, 10);
    const chosen = Number.isFinite(byIndex)
      ? session.question.options[byIndex - 1]
      : session.question.options.find((o) => clean(o) === clean(raw));

    if (!chosen) {
      return msg.reply(`🦈 Elige un número del *1* al *4*.`);
    }

    if (clean(chosen) === clean(session.question.options[session.question.answer])) {
      stop(key);
      const reward = 800;
      let bonus = '';
      if (!ensureEconomy(chat, usedPrefix)) {
        addCoins(msg.chat, msg.sender, reward);
        bonus = `\n› Premio: *¥${reward} ${currencyOf(settings)}*`;
      }
      return msg.reply(`🦈 ¡Correcto! Era *${chosen}*.${bonus}`);
    }

    session.attempts -= 1;
    if (session.attempts <= 0) {
      stop(key);
      return msg.reply(`🦈 Fallaste. La respuesta era *${session.question.options[session.question.answer]}*.`);
    }

    return msg.reply(`🦈 No. Te queda *${session.attempts}* intento${session.attempts === 1 ? '' : 's'}.`);
  },
};
