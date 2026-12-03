import { getAudios } from '#services/media.js';
import { BRAND } from '#config';

export default {
  command: ['menuaudios', 'menuaudio', 'listaaudios', 'audioslista', 'menuadios'],
  category: 'main',
  description: 'Lista de audios por palabra clave.',
  run: async ({ msg, sock, usedPrefix, settings }) => {
    const list = getAudios();
    if (!Array.isArray(list) || !list.length) {
      return msg.reply('🦈 No hay audios registrados todavía.');
    }
    let body = `🦈 *Audios de ${settings?.botname || BRAND.botname}*\n`;
    body += `› El bot los suelta al detectar la palabra en el chat.\n`;
    body += `› Apágalos con *${usedPrefix}audios off* · Enciéndelos con *${usedPrefix}audios on*\n\n`;
    let i = 1;
    for (const entry of list) {
      const kw = (entry.keywords || []).map((k) => `*${k}*`).join(' · ');
      if (!kw) continue;
      body += `${i}. ${kw}\n`;
      i++;
    }
    body += `\n_Total: *${i - 1}* audios._`;
    await msg.reply(body);
  },
};
