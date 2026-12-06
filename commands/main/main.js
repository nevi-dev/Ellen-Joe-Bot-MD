import { BRAND, VERSION } from '#config';
import { LINKS } from '#config';
import { pickImage } from '#services/media.js';

const ELLEN_PP = 'uploads/assets/ellen/ellen-pp.jpg';

export default {
  command: ['main'],
  category: 'main',
  description: 'Info principal del bot — nombre, foto, versión y control.',
  run: async ({ msg, sock, usedPrefix, settings, isOwner }) => {
    const body =
      `🦈 *${settings?.botname || BRAND.botname}*` +
      `\n› ${BRAND.tagline}` +
      `\n› Versión: *${VERSION}*` +
      `\n› Autor: ${BRAND.author}` +
      `\n› Canal: ${LINKS.channel}` +
      `\n› Prefijo: *${usedPrefix}*` +
      `\n› Comandos: *${Object.keys(sock?.conns || {}).length}* conectados` +
      `\n\n_Envía *${usedPrefix}menu* para ver todos los comandos._`;

    try {
      await sock.sendMessage(msg.chat, {
        image: { url: ELLEN_PP },
        caption: body,
        mentions: [msg.sender],
      }, { quoted: msg });
    } catch {
      await msg.reply(body);
    }
  },
};
