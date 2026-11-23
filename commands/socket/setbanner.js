import db from '#db';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';
import { uploadToCdn } from '#services/cdn.js';

export default {
  command: ['setbanner', 'setbotbanner'],
  category: 'socket',
  description: 'Banner del bot.',
  owner: true,
  run: async ({ msg, usedPrefix, command, text, botJid }) => {
    let url = text;
    if (!url) {
      const media = await downloadQuotedOrOwnMedia(msg);
      if (!media?.buffer) return msg.reply(`🦈 Imagen o URL: *${usedPrefix}${command}*`);
      const up = await uploadToCdn(media.buffer, { mime: media.mime || 'image/jpeg', filename: `banner_${Date.now()}.jpg` });
      if (!up.ok) return msg.reply(`🦈 CDN: ${up.error}`);
      url = up.url;
    }
    db.setSettings(botJid, 'banner', url);
    await msg.reply(`🦈 Banner:\n${url}`);
  },
};
