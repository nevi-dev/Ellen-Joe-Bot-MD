import crypto from 'node:crypto';
import { jidToNumber } from '#utils/jid.js';

function pairScore(a, b) {
  const [x, y] = [a, b].sort();
  const hash = crypto.createHash('md5').update(`${x}:${y}`).digest('hex');
  return parseInt(hash.slice(0, 8), 16) % 101;
}

function heartBar(pct) {
  const filled = Math.round(pct / 10);
  return '💗'.repeat(filled) + '🤍'.repeat(10 - filled);
}

function verdict(pct) {
  if (pct >= 90) return 'almas gemelas';
  if (pct >= 70) return 'muy buena pareja';
  if (pct >= 40) return 'podría funcionar';
  if (pct >= 15) return 'mejor quedan de amigos';
  return 'ni lo intenten';
}

export default {
  command: ['ship', 'shippear'],
  category: 'main',
  description: 'Calcula la compatibilidad entre dos personas.',
  group: true,
  run: async ({ msg, usedPrefix, command }) => {
    const mentions = msg.mention || [];
    const a = mentions[0] || msg.quoted?.sender;
    if (!a) {
      return msg.reply(`🦈 Menciona a una o dos personas: *${usedPrefix}${command} @user1 @user2*`);
    }
    const target = mentions[1] || msg.sender;
    const pct = pairScore(a, target);
    await msg.reply(
      `🦈 *Ship*\n@${jidToNumber(a)} 💞 @${jidToNumber(target)}\n› Compatibilidad: *${pct}%*\n${heartBar(pct)}\n› ${verdict(pct)}`,
      { mentions: [a, target] },
    );
  },
};
