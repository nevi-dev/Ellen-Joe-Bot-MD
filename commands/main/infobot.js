import { BRAND, LINKS, ROWNER } from '#config';
import { commands } from '#registry/registry.js';

export default {
  command: ['infobot', 'botinfo'],
  category: 'main',
  description: 'Info del bot.',
  run: async ({ msg, settings, sock }) => {
    const up = process.uptime();
    const h = Math.floor(up / 3600);
    const m = Math.floor((up % 3600) / 60);
    await msg.reply(
      `🦈 *${settings.botname || BRAND.namebot}*\n` +
      `${BRAND.tagline}\n` +
      `› Comandos: *${commands.size}*\n` +
      `› Moneda: *${settings.currency}*\n` +
      `› Rowner: *${ROWNER}*\n` +
      `› Uptime: *${h}h ${m}m*\n` +
      `› Canal: ${LINKS.channel}\n` +
      `› Grupo: ${LINKS.gp1}`
    );
  },
};
