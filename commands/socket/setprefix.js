import db from '#db';
import { PREFIXES } from '#config';

const BLANK_WORDS = new Set(['', '""', "''", 'vacio', 'vacío', 'blank', 'none', 'ninguno', 'sin']);
const RESET_WORDS = new Set([
  'reset',
  'resetprefix',
  'resetprefijos',
  'resetear',
  'restablecer',
  'default',
  'defaults',
  'defecto',
]);

function parsePrefixes(text) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(String(text || '')))) {
    tokens.push(match[1] ?? match[2] ?? match[3]);
  }
  const list = [];
  for (const token of tokens) {
    const value = BLANK_WORDS.has(token.toLowerCase()) ? '' : token;
    if (!list.includes(value)) list.push(value);
  }
  return list.slice(0, 10);
}

function showPrefixes(list) {
  return list.map((p) => (p === '' ? '_(sin prefijo)_' : `*${p}*`)).join(' ');
}

export default {
  command: ['setprefix', 'prefix', 'setbotprefix'],
  category: 'socket',
  description: 'Cambiar los prefijos del bot.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid }) => {
    const current = db.getSettings(botJid).prefix || PREFIXES;
    if (!text) {
      return msg.reply(
        `🦈 Prefijos actuales: ${showPrefixes(current)}\n` +
          `› Uso: *${usedPrefix}${command} . / # !*\n` +
          `› Sin prefijo: *${usedPrefix}${command} ""*\n` +
          `› Restablecer: *${usedPrefix}resetprefix*`,
      );
    }
    const list = parsePrefixes(text);
    if (!list.length) {
      return msg.reply(`🦈 No encontré prefijos. Usa *${usedPrefix}${command} ""* para quitarlos.`);
    }
    if (list.length === 1 && RESET_WORDS.has(String(list[0]).toLowerCase())) {
      db.setSettings(botJid, 'prefix', JSON.stringify(PREFIXES));
      return msg.reply(
        `🦈 Prefijos restablecidos: ${showPrefixes(PREFIXES)}\n` + `› Ejemplo: *${PREFIXES[0]}menu*`,
      );
    }
    db.setSettings(botJid, 'prefix', JSON.stringify(list));
    const blank = list.includes('');
    await msg.reply(
      `🦈 Prefijos: ${showPrefixes(list)}` +
        (blank ? `\n› Sin prefijo: escribe *menu* en vez de *${usedPrefix}menu*.` : '') +
        `\n› Restablecer: *${usedPrefix}resetprefix*`,
    );
  },
};
