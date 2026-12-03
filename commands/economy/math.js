import db from '#db';
import { ensureEconomy } from '#services/economy.js';

const pending = new Map();

export default {
  command: ['math', 'mates'],
  category: 'economy',
  description: 'Mini juego de matemáticas.',
  run: async ({ msg, usedPrefix, command, args, text, settings, chat }) => {
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const cur = settings?.currency || 'deniques';
    const key = `${msg.chat}:${msg.sender}`;
    const wait = pending.get(key);
    if (wait && text && !Number.isNaN(Number(args[0]))) {
      const ans = Number(args[0]);
      pending.delete(key);
      if (ans === wait.result) {
        db.setChatUser(msg.chat, msg.sender, 'coins', (db.getChatUser(msg.chat, msg.sender).coins || 0) + wait.reward);
        return msg.reply(`🦈 Correcto. +${wait.reward} ${cur}`);
      }
      return msg.reply(`🦈 Incorrecto. Era *${wait.result}*.`);
    }
    const a = 2 + Math.floor(Math.random() * 20);
    const b = 2 + Math.floor(Math.random() * 20);
    const ops = ['+', '-', '*'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    const result = op === '+' ? a + b : op === '-' ? a - b : a * b;
    const reward = op === '*' ? 80 : 40;
    pending.set(key, { result, reward, at: Date.now() });
    await msg.reply(`🦈 ¿Cuánto es *${a} ${op} ${b}*?\nResponde: *${usedPrefix}${command} <número>*`);
  },
};
