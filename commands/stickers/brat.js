import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { BRAND } from '#config';
import db from '#db';
import { logError } from '#utils/errorLog.js';

async function bratBuffer(text) {
  const base = globalThis.ELLEN_API?.base;
  const key = globalThis.ELLEN_API?.apiKey;
  if (base) {
    try {
      const res = await fetch(`${base}/api/brat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(key ? { 'x-api-key': key } : {}) },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(30000),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.startsWith('image/')) return Buffer.from(await res.arrayBuffer());
      logError('debug', 'brat:ellen', `HTTP ${res.status} ${ct}`, { text });
    } catch (e) {
      logError('debug', 'brat:ellen', e, { text });
    }
  }
  const res = await fetch(`https://skyzxu-brat.hf.space/brat?text=${encodeURIComponent(text)}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export default {
  command: ['brat'],
  category: 'stickers',
  description: 'Sticker estilo brat.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const body = text || msg.quoted?.text || '';
    if (!body) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <texto>*`);
    await msg.react('⏳');
    try {
      const buffer = await bratBuffer(body);
      const user = db.getUser(msg.sender);
      const sticker = new Sticker(buffer, {
        pack: user.metadatos || BRAND.packname,
        author: user.metadatos2 || BRAND.author,
        type: StickerTypes.FULL,
        quality: 80,
      });
      await sock.sendMessage(msg.chat, { sticker: await sticker.toBuffer() });
    } catch (e) {
      await msg.reply(`🦈 Error brat: ${e.message}`);
    }
  },
};
