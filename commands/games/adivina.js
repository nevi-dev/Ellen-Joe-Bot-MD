import { ensureEconomy, addCoins, currencyOf } from '#services/economy.js';

const MAX_ATTEMPTS = 8;
const TTL = 180_000;
const sessions = (globalThis.__ellenGuessSessions ??= new Map());

function stop(key) {
  const s = sessions.get(key);
  if (s?.timer) clearTimeout(s.timer);
  sessions.delete(key);
}

export default {
  command: ['adivina', 'guessnum'],
  category: 'games',
  description: 'Adivina el número del 1 al 100.',
  run: async ({ msg, usedPrefix, command, text, chat, settings }) => {
    const key = msg.chat;
    const raw = String(text || '').trim().toLowerCase();
    const session = sessions.get(key);

    if (/^(rendirse|rendir|stop|salir|cancelar)$/i.test(raw)) {
      if (!session) return msg.reply('🦈 No hay partida activa.');
      const secret = session.secret;
      stop(key);
      return msg.reply(`🦈 Era *${secret}*. Otra vez será.`);
    }

    if (!session || /^(nueva|nuevo|start|empezar|reset)$/i.test(raw)) {
      stop(key);
      const secret = 1 + Math.floor(Math.random() * 100);
      const timer = setTimeout(() => {
        if (!sessions.has(key)) return;
        sessions.delete(key);
        Promise.resolve(msg.reply(`🦈 Se acabó el tiempo. El número era *${secret}*.`)).catch(() => {});
      }, TTL);
      timer.unref?.();
      sessions.set(key, { secret, attempts: MAX_ATTEMPTS, timer });
      return msg.reply(
        `🔢 *Adivina el número*\n› Del *1* al *100*.\n› Intentos: *${MAX_ATTEMPTS}*.\n\n` +
          `Escribe *${usedPrefix}${command} 50* para probar. Cancela con *${usedPrefix}${command} rendirse*.`,
      );
    }

    const guess = parseInt(raw, 10);
    if (!Number.isFinite(guess) || guess < 1 || guess > 100) {
      return msg.reply(`🦈 Manda un número del *1* al *100*.`);
    }

    if (guess === session.secret) {
      stop(key);
      const reward = 1200;
      let bonus = '';
      if (!ensureEconomy(chat, usedPrefix)) {
        addCoins(msg.chat, msg.sender, reward);
        bonus = `\n› Premio: *¥${reward} ${currencyOf(settings)}*`;
      }
      const used = MAX_ATTEMPTS - session.attempts + 1;
      return msg.reply(`🦈 ¡Correcto! Era *${session.secret}*, lo lograste en *${used}* intento(s).${bonus}`);
    }

    session.attempts -= 1;
    if (session.attempts <= 0) {
      const secret = session.secret;
      stop(key);
      return msg.reply(`🦈 Te quedaste sin intentos. El número era *${secret}*.`);
    }

    const hint = guess < session.secret ? 'más alto' : 'más bajo';
    return msg.reply(`🦈 *${guess}* no es. Prueba uno *${hint}*.\n› Intentos restantes: *${session.attempts}*`);
  },
};
