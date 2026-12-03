import db from '#db';
import { jidToNumber } from '#utils/jid.js';

function formatDate(ts) {
  const d = new Date(parseInt(ts, 10) || Date.now());
  return d.toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export default {
  command: ['packlist', 'stickerpacks'],
  category: 'stickers',
  description: 'Listar tus packs de stickers.',
  run: async ({ msg, sock, command }) => {
    try {
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      if (!packs.length) return msg.reply('🦈 No tienes packs. Crea uno con *newpack*.');
      let text = `🦈 *Tus packs de stickers*\n› Total: *${packs.length}*\n› @${jidToNumber(msg.sender)}\n\n`;
      for (const pack of packs) {
        const estado = pack.spackpublic === 1 ? 'Público' : 'Privado';
        text += `*${pack.name}*\n› Stickers: \`${pack.stickers?.length || 0}\`\n› Modificado: \`${formatDate(pack.lastModified || pack.id)}\`\n› Estado: \`${estado}\`\n\n`;
      }
      await msg.reply({ text, mentions: [msg.sender] });
    } catch (e) {
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
