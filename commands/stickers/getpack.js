import fs from 'node:fs';
import path from 'node:path';
import { TMP_DIR, BRAND } from '#config';
import db from '#db';
import { logError } from '#utils/errorLog.js';

export default {
  command: ['getpack', 'pack', 'stickerpack', 'spack'],
  category: 'stickers',
  description: 'Descargar un pack de stickers.',
  run: async ({ msg, sock, usedPrefix, command, args }) => {
    try {
      if (!args.length) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
      const packName = args.join(' ').trim().toLowerCase();
      let pack = null;
      let packOwner = msg.sender;

      const mine = db.getStickersPack(msg.sender);
      pack = (mine.packs || []).find((p) => p.name.toLowerCase() === packName);

      if (!pack) {
        for (const userData of db.getStickersPack()) {
          const userPacks = userData.packs || [];
          const pub = userPacks.find((p) => p.name.toLowerCase() === packName && p.spackpublic === 1);
          if (pub) {
            pack = pub;
            packOwner = userData.id;
            break;
          }
        }
      }

      if (!pack) return msg.reply('🦈 Pack no encontrado (o es privado).');
      if (!Array.isArray(pack.stickers) || pack.stickers.length < 1) {
        return msg.reply(`🦈 *${pack.name}* no tiene stickers.`);
      }

      const buffers = pack.stickers
        .map((s) => {
          try {
            return Buffer.from(s, 'base64');
          } catch {
            return null;
          }
        })
        .filter((b) => Buffer.isBuffer(b) && b.length > 0)
        .slice(0, 50);

      if (!buffers.length) return msg.reply('🦈 Stickers corruptos.');

      await msg.react('⏳');
      const ownerUser = db.getUser(packOwner);
      const ownerName = ownerUser?.name || String(packOwner).split('@')[0];
      const packNameMeta = ownerUser?.metadatos || pack.name;
      const authorMeta = ownerUser?.metadatos2 || pack.desc || BRAND.author;

      const stickers = [];
      for (const buffer of buffers) {
        const tmp = path.join(TMP_DIR, `pack-${Date.now()}-${Math.random().toString(36).slice(2)}.webp`);
        try {
          fs.writeFileSync(tmp, buffer);
          let stickerBuf = buffer;
          try {
            const webp = await import('node-webpmux');
            const img = new webp.default.Image();
            await img.load(buffer);
            const json = {
              'sticker-pack-id': `ellen-${pack.id || Date.now()}`,
              'sticker-pack-name': String(packNameMeta),
              'sticker-pack-publisher': String(authorMeta),
              emojis: ['🦈'],
            };
            const exifAttr = Buffer.from([
              0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00,
              0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
            ]);
            const jsonBuff = Buffer.from(JSON.stringify(json), 'utf8');
            const exif = Buffer.concat([exifAttr, jsonBuff]);
            exif.writeUIntLE(jsonBuff.length, 14, 4);
            img.exif = exif;
            await img.save(tmp);
            stickerBuf = fs.readFileSync(tmp);
          } catch {
            stickerBuf = buffer;
          }
          stickers.push({ sticker: stickerBuf, isAnimated: false, isLottie: false, emojis: ['🦈'] });
        } finally {
          try {
            fs.unlinkSync(tmp);
          } catch (e) {
            logError('debug', 'getpack:unlinkTmp', e, { file: tmp });
          }
        }
      }

      try {
        await sock.sendMessage(msg.chat, {
          stickerPack: {
            name: pack.name,
            publisher: `${pack.author || BRAND.author} (${ownerName})`,
            description: pack.desc || '',
            cover: buffers[0],
            stickers,
          },
        });
      } catch {
        for (const s of stickers.slice(0, 10)) {
          await sock.sendMessage(msg.chat, { sticker: s.sticker });
        }
        await msg.reply(`🦈 Envié ${Math.min(10, stickers.length)} stickers de *${pack.name}* (fallback).`);
      }
      await msg.react('🦈');
    } catch (e) {
      await msg.react('✖️');
      await msg.reply(`🦈 Falló *${command}*: ${e.message}`);
    }
  },
};
