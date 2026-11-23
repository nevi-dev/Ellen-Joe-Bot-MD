import db from '#db';

export default {
  command: ['setclaimmsg', 'setclaim'],
  category: 'gacha',
  description: 'Mensaje custom al reclamar. Usa €user y €character.',
  run: async ({ msg, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} €user reclamó a €character*`);
    db.setUser(msg.sender, 'claimMessage', text);
    await msg.reply('🦈 Mensaje de claim guardado.');
  },
};
