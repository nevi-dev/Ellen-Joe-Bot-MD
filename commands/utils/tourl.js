import { fileTypeFromBuffer } from 'file-type';
import { uploadToCdn } from '#services/cdn.js';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';

export default {
  command: ['tourl', 'tolink', 'upload'],
  category: 'utils',
  description: 'Subir media al CDN.',
  run: async ({ msg, usedPrefix, command }) => {
    const media = await downloadQuotedOrOwnMedia(msg);
    if (!media?.buffer) return msg.reply(`🦈 Responde a una imagen/video/sticker con *${usedPrefix}${command}*`);
    try {
      const ft = await fileTypeFromBuffer(media.buffer).catch(() => null);
      const mime = ft?.mime || media.mime || 'application/octet-stream';
      const ext = ft?.ext || mime.split('/')[1] || 'bin';
      const up = await uploadToCdn(media.buffer, {
        mime,
        filename: `ellen_${Date.now()}.${ext}`,
      });
      if (!up.ok) return msg.reply(`🦈 CDN falló: ${up.error}`);
      await msg.reply(`🦈 Listo.\n› ${up.url}\n› ${(media.buffer.length / 1024).toFixed(1)} KB`);
    } catch (e) {
      await msg.reply(`🦈 Error tourl: ${e.message}`);
    }
  },
};
