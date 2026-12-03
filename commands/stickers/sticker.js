import fs from 'node:fs';
import path from 'node:path';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { BRAND, TMP_DIR } from '#config';
import db from '#db';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';
import { buildSticker as buildStickerBuffer } from '#services/audioSticker.js';
import { logError } from '#utils/errorLog.js';

const URL_RE = /^https?:\/\/\S+/i;

export default {
  command: ['sticker', 's', 'stiker'],
  category: 'stickers',
  description: 'Crear sticker.',
  run: async ({ msg, sock, usedPrefix, command, text, args }) => {
    let media = await downloadQuotedOrOwnMedia(msg);
    if (!media?.buffer) {
      const url = args.find((a) => URL_RE.test(a));
      if (url) {
        const res = await fetch(url);
        const buf = Buffer.from(await res.arrayBuffer());
        media = { buffer: buf, type: 'image', mime: res.headers.get('content-type') || 'image/jpeg' };
      }
    }
    if (!media?.buffer) return msg.reply(`🦈 Responde a una imagen/video/gif o usa *${usedPrefix}${command} <url>*`);
    await msg.react('⏳');
    const user = db.getUser(msg.sender);
    const parts = String(text || '')
      .replace(/https?:\/\/\S+/gi, '')
      .split('|')
      .map((x) => x.trim())
      .filter(Boolean);
    const pack = parts[0] || user.metadatos || BRAND.packname;
    const author = parts[1] || user.metadatos2 || BRAND.author;
    try {
      const mime = String(media.mime || media.node?.mimetype || '');
      const isVideo = media.type === 'video' || /^video\/.*$/i.test(media.mime || '');
      if (isVideo) {
        try {
          const buf = await buildStickerBuffer(media.buffer, 'video', pack, author, ['🦈']);
          await sock.sendMessage(msg.chat, { sticker: buf });
        } catch (e) {
          await msg.reply(`🦈 No pude convertir ese video: ${e.message || e}`);
        }
        return;
      }

      const sticker = new Sticker(media.buffer, {
        pack,
        author,
        type: StickerTypes.FULL,
        quality: 70,
      });
      const buf = await sticker.toBuffer();
      await sock.sendMessage(msg.chat, { sticker: buf });
    } catch (e) {
      const tmp = path.join(TMP_DIR, `sticker-${Date.now()}.webp`);
      try {
        fs.writeFileSync(tmp, media.buffer);
        await sock.sendMessage(msg.chat, { sticker: { url: tmp } });
      } catch (e2) {
        await msg.reply(`🦈 Error sticker: ${e.message || e2.message}`);
      } finally {
        try {
          fs.unlinkSync(tmp);
        } catch (e) {
          logError('debug', 'sticker:unlinkTmp', e, { file: tmp });
        }
      }
    }
  },
};
