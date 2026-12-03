import db from '#db';
import { mentionedOrQuoted } from '#bus/serialize.js';

const proposals = new Map();

function bondWord(genre, form) {
  if (form === 'self') {
    if (genre === 'Mujer') return 'casada';
    if (genre === 'Hombre') return 'casado';
    return 'casadx';
  }
  if (form === 'role') {
    if (genre === 'Mujer') return 'Esposa';
    if (genre === 'Hombre') return 'Esposo';
    return 'Esposx';
  }
  if (genre === 'Mujer') return 'misma';
  if (genre === 'Hombre') return 'mismo';
  return 'mismx';
}

export default {
  command: ['marry', 'casarse', 'casar'],
  category: 'profile',
  description: 'Proponer o aceptar matrimonio.',
  run: async ({ msg, usedPrefix, command, text }) => {
    const me = msg.sender;
    const target = mentionedOrQuoted(msg, text);
    const meUser = db.getUser(me);
    if (!target) {
      return msg.reply(`🦈 Menciona a alguien.\n› *${usedPrefix}${command} @usuario*`);
    }
    if (target === me) {
      return msg.reply(`🦈 No puedes casarte contigo ${bondWord(meUser.genre, 'reflex')}.`);
    }
    const other = db.getUser(target);
    const myName = meUser.name || me.split('@')[0];
    const otherName = other.name || target.split('@')[0];
    if (meUser.marry) {
      const p = db.getUser(meUser.marry);
      return msg.reply(
        `🦈 Ya estás ${bondWord(meUser.genre, 'self')} con *${p?.name || 'alguien'}*.`,
      );
    }
    if (other.marry) {
      const p = db.getUser(other.marry);
      return msg.reply(
        `🦈 *${otherName}* ya está ${bondWord(other.genre, 'self')} con *${p?.name || 'alguien'}*.`,
      );
    }
    if (proposals.get(target) === me) {
      proposals.delete(target);
      db.setUser(me, 'marry', target);
      db.setUser(target, 'marry', me);
      return msg.reply(
        `🦈 *¡Casados!*\n› ${bondWord(meUser.genre, 'role')} *${myName}*\n› ${bondWord(other.genre, 'role')} *${otherName}*\n› Luna de miel en New Eridu.`,
      );
    }
    proposals.set(me, target);
    setTimeout(() => {
      if (proposals.get(me) === target) proposals.delete(me);
    }, 120000);
    await msg.reply(
      `🦈 *${otherName}*, *${myName}* te propone matrimonio.\n› Acepta con *${usedPrefix}${command} @${myName}* o respondiendo su mensaje.\n› Expira en *2 min*.`,
    );
  },
};
