import db from '#db';

export default {
  command: ['casino', 'bet'],
  category: 'economy',
  description: 'Apuesta simple.',
  run: async ({ msg, usedPrefix, command, args, settings }) => {
    const amount = Math.floor(Number(args[0]));
    const cur = settings?.currency || 'deniques';
    if (!Number.isFinite(amount) || amount < 10) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <cantidad≥10>*`);
    const cu = db.getChatUser(msg.chat, msg.sender);
    if ((cu.coins || 0) < amount) return msg.reply(`🦈 No tienes suficientes ${cur}.`);
    const win = Math.random() < 0.45;
    const delta = win ? amount : -amount;
    db.setChatUser(msg.chat, msg.sender, 'coins', (cu.coins || 0) + delta);
    await msg.reply(win ? `🦈 Ganaste *+${amount}* ${cur}.` : `🦈 Perdiste *-${amount}* ${cur}.`);
  },
};
