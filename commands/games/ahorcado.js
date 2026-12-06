import { ensureEconomy, addCoins, currencyOf } from '#services/economy.js';
import { pick } from '#utils/time.js';

const WORDS = [
  'tiburon',
  'escoba',
  'hollow',
  'denique',
  'limpieza',
  'victoria',
  'servicio',
  'tuberia',
  'manguera',
  'detergente',
  'cangrejo',
  'estrella',
  'medusa',
  'ancla',
  'botella',
  'refresco',
  'muelle',
  'linterna',
];

const FAILS = 6;
const TTL = 240_000;
const sessions = (globalThis.__ellenHangmanSessions ??= new Map());

function stop(key) {
  const s = sessions.get(key);
  if (s?.timer) clearTimeout(s.timer);
  sessions.delete(key);
}

function board(session) {
  return session.word
    .split('')
    .map((ch) => (session.found.has(ch) ? ch : '_'))
    .join(' ');
}

function wrongLetters(session) {
  return [...session.wrong].join(' ') || '—';
}

function finish(key, session, msg) {
  stop(key);
  return msg.reply(`🦈 La palabra era *${session.word}*.`);
}

export default {
  command: ['ahorcado', 'hangman'],
  category: 'games',
  description: 'Ahorcado por chat.',
  run: async ({ msg, usedPrefix, command, text, chat, settings }) => {
    const key = msg.chat;
    const raw = String(text || '').trim().toLowerCase();
    const session = sessions.get(key);

    if (/^(rendirse|rendir|stop|salir|cancelar)$/i.test(raw)) {
      if (!session) return msg.reply('🦈 No hay partida activa.');
      return finish(key, session, msg);
    }

    if (!session || /^(nueva|nuevo|start|empezar|reset)$/i.test(raw)) {
      stop(key);
      const word = pick(WORDS);
      const timer = setTimeout(() => {
        if (!sessions.has(key)) return;
        sessions.delete(key);
        Promise.resolve(msg.reply(`🦈 Se acabó el tiempo. La palabra era *${word}*.`)).catch(() => {});
      }, TTL);
      timer.unref?.();
      sessions.set(key, { word, found: new Set(), wrong: new Set(), fails: 0, timer });
      return msg.reply(
        `🦈 *Ahorcado*\n› ${board(sessions.get(key))}\n› Fallos: 0/${FAILS}\n› Letras erradas: —\n\n` +
          `Escribe *${usedPrefix}${command} a* para probar una letra.`,
      );
    }

    if (!raw) return msg.reply(`🦈 Manda una letra: *${usedPrefix}${command} a*`);

    if (raw.length > 1) {
      if (raw === session.word) {
        stop(key);
        const reward = 1500;
        let bonus = '';
        if (!ensureEconomy(chat, usedPrefix)) {
          addCoins(msg.chat, msg.sender, reward);
          bonus = `\n› Premio: *¥${reward} ${currencyOf(settings)}*`;
        }
        return msg.reply(`🦈 ¡Palabra completa! Era *${session.word}*.${bonus}`);
      }
      return msg.reply(`🦈 Esa no es la palabra.\n› ${board(session)}`);
    }

    if (!/^[a-zñ]$/i.test(raw)) {
      return msg.reply('🦈 Manda una sola letra (a-z).');
    }

    if (session.found.has(raw) || session.wrong.has(raw)) {
      return msg.reply(`🦈 Ya probaste la *${raw}*.\n› ${board(session)}`);
    }

    if (session.word.includes(raw)) {
      session.found.add(raw);
      if (session.word.split('').every((ch) => session.found.has(ch))) {
        stop(key);
        const reward = 1500;
        let bonus = '';
        if (!ensureEconomy(chat, usedPrefix)) {
          addCoins(msg.chat, msg.sender, reward);
          bonus = `\n› Premio: *¥${reward} ${currencyOf(settings)}*`;
        }
        return msg.reply(`🦈 ¡Ganaste! La palabra era *${session.word}*.${bonus}`);
      }
      return msg.reply(`🦈 Bien, la *${raw}* está.\n› ${board(session)}\n› Fallos: ${session.fails}/${FAILS}`);
    }

    session.wrong.add(raw);
    session.fails += 1;
    if (session.fails >= FAILS) {
      return finish(key, session, msg);
    }
    return msg.reply(
      `🦈 La *${raw}* no está.\n› ${board(session)}\n› Letras erradas: ${wrongLetters(session)}\n› Fallos: ${session.fails}/${FAILS}`,
    );
  },
};
