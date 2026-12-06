import db from '#db';
import { PREFIXES } from '#config';

export default {
  command: ['resetprefix', 'resetprefijos', 'prefixreset'],
  category: 'socket',
  description: 'Restablecer los prefijos por defecto.',
  owner: true,
  run: async ({ msg, botJid }) => {
    db.setSettings(botJid, 'prefix', JSON.stringify(PREFIXES));
    await msg.reply(
      `🦈 Prefijos restablecidos: ${PREFIXES.map((p) => `*${p}*`).join(' ')}\n` +
        `› Ejemplo: *${PREFIXES[0]}menu*`,
    );
  },
};
