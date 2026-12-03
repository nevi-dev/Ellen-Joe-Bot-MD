import db from '#db';
import { toUserJid, jidToNumber } from '#utils/jid.js';
import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['setowner', 'setbotowner'],
  category: 'socket',
  description: 'Dueño del socket.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid, isRowner }) => {
    if (!isRowner) return msg.reply('🦈 Solo rowner puede transferir el dueño del socket.');
    const target = mentionedOrQuoted(msg, text);
    if (!target) return msg.reply(`🦈 Menciona o responde a alguien.`);
    db.setSettings(botJid, 'owner', target);
    await msg.reply(`🦈 Owner del socket → @${jidToNumber(target)}`, { mentions: [target] }).catch(async () => {
      await msg.reply(`🦈 Owner del socket → ${jidToNumber(target)}`);
    });
  },
};
