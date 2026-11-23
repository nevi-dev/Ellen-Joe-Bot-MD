import db from '#db';

export default {
  command: ['setdesc', 'setdescription', 'setbio'],
  category: 'profile',
  description: 'Definir tu descripción.',
  run: async ({ msg, args, usedPrefix, command }) => {
    const input = args.join(' ').trim();
    if (!input) {
      return msg.reply(`🦈 Escribe una descripción.\n› *${usedPrefix}${command} Cazadora de Hollows.*`);
    }
    if (input.length > 280) return msg.reply('🦈 Máximo *280* caracteres.');
    db.setUser(msg.sender, 'description', input);
    await msg.reply(`🦈 Descripción lista. Mírala con *${usedPrefix}profile*`);
  },
};
