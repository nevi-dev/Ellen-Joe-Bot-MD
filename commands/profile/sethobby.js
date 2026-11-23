import db from '#db';

const HOBBIES = [
  'Leer',
  'Escribir',
  'Cantar',
  'Bailar',
  'Jugar',
  'Dibujar',
  'Cocinar',
  'Viajar',
  'Nadar',
  'Fotografía',
  'Música',
  'Deportes',
  'Cine',
  'Jardinería',
  'Manualidades',
  'Gimnasio',
  'Ciclismo',
  'Meditación',
  'Instrumentos',
  'Mascotas',
  'Astronomía',
  'Ajedrez',
  'Acampar',
  'Pescar',
  'Tecnología',
  'Teatro',
  'Coleccionar',
  'Repostería',
  'Rompecabezas',
  'Surf',
  'Buceo',
  'Maquillaje',
  'Dormir',
  'Otro',
];

export default {
  command: ['sethobby', 'setpasatiempo'],
  category: 'profile',
  description: 'Definir tu pasatiempo.',
  run: async ({ msg, args, usedPrefix, command }) => {
    const u = db.getUser(msg.sender);
    const input = args.join(' ').trim();
    if (!input) {
      const list = HOBBIES.map((h, i) => `${i + 1}) ${h}`).join('\n');
      return msg.reply(
        `🦈 Elige un pasatiempo:\n\n${list}\n\n› *${usedPrefix}${command} 5*\n› *${usedPrefix}${command} Leer*`,
      );
    }
    let pick = '';
    if (/^\d+$/.test(input)) {
      const idx = parseInt(input, 10) - 1;
      if (idx < 0 || idx >= HOBBIES.length) {
        return msg.reply(`🦈 Número entre *1* y *${HOBBIES.length}*.`);
      }
      pick = HOBBIES[idx];
    } else {
      const q = input.toLowerCase();
      pick = HOBBIES.find((h) => h.toLowerCase() === q || h.toLowerCase().includes(q)) || '';
      if (!pick) return msg.reply(`🦈 No lo encontré. Usa *${usedPrefix}${command}* sin texto para ver la lista.`);
    }
    if (u.pasatiempo === pick) return msg.reply(`🦈 Ya tienes *${pick}*.`);
    db.setUser(msg.sender, 'pasatiempo', pick);
    await msg.reply(`🦈 Pasatiempo: *${pick}*`);
  },
};
