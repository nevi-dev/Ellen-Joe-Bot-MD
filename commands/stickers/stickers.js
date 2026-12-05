import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { BRAND } from '#config';
import { sendStickerPack } from '#services/stickerPack.js';
import { logError } from '#utils/errorLog.js';

const MAX_STICKERS = 30;

async function readJson(url, opts = {}) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(30000) });
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

function packLink(api, query) {
  return `${api.url}/stickerly/search?query=${encodeURIComponent(query)}&key=${encodeURIComponent(api.key || '')}`;
}

async function downloadBuffer(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`descarga ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function buildSticker(item, packName, author) {
  const buf = await downloadBuffer(item.imageUrl);
  if (/\.webp($|\?)/i.test(item.imageUrl)) return buf;
  const st = new Sticker(buf, {
    pack: packName,
    author,
    type: StickerTypes.FULL,
    quality: 70,
  });
  return st.toBuffer();
}

async function mapLimit(items, limit, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += limit) {
    const batch = items.slice(i, i + limit);
    out.push(...(await Promise.all(batch.map(fn))));
  }
  return out;
}

export default {
  command: ['stickers', 'stickerly', 'stikerly', 'spack', 'stickersearch', 'buscars'],
  category: 'stickers',
  description: 'Buscar un pack de stickerly y enviarlo.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <query|enlace sticker.ly>*`);
    await msg.react('⏳');
    const apis = [globalThis.APIs?.alyacore, globalThis.APIs?.yuki].filter((api) => api?.url);
    if (!apis.length) return msg.reply('🦈 Sin API de Stickerly configurada.');
    try {
      const link = /sticker\.ly\//i.test(text) ? text.trim() : '';
      let d = null;
      let packName = '';
      let lastErr = '';
      for (const api of apis) {
        let packUrl = link;
        try {
          if (!packUrl) {
            const json = await readJson(packLink(api, text));
            const list = json?.resultados || json?.result || json?.data || [];
            if (!Array.isArray(list) || !list.length) throw new Error('sin packs');
            const pack = list.find((p) => p?.url && p.isPaid !== true) || list.find((p) => p?.url);
            if (!pack) throw new Error('sin packs');
            packUrl = pack.url;
            packName = pack.name || '';
          }
          const detail = await readJson(
            `${api.url}/stickerly/detail?url=${encodeURIComponent(packUrl)}&key=${encodeURIComponent(api.key || '')}`,
          );
          if (!detail?.detalles) throw new Error('pack privado');
          d = detail.detalles;
          break;
        } catch (e) {
          lastErr = e.message;
        }
      }
      if (!d) {
        await msg.react('✖️');
        return msg.reply(`🦈 Ese pack no existe o es privado.\n› ${lastErr || 'sin fuente'}`);
      }
      const stickers = Array.isArray(d.stickers) ? d.stickers.filter((s) => s?.imageUrl) : [];
      if (!stickers.length) return msg.reply('🦈 El pack no tiene stickers.');
      const name = d.name || packName || 'Pack';
      const author = d.author?.name || d.author?.username || BRAND.author;
      const selected = stickers.slice(0, MAX_STICKERS);

      await msg.reply(
        `🦈 *${name}*\n› Autor: ${author}\n› Stickers: ${d.stickers.length}${selected.length < d.stickers.length ? `\n› Enviando: ${selected.length}` : ''}`,
      );

      const built = await mapLimit(selected, 4, async (item) => {
        try {
          const buf = await buildSticker(item, name, author);
          return Buffer.isBuffer(buf) && buf.length ? buf : null;
        } catch {
          return null;
        }
      });

      const stickerBuffers = built.filter((buf) => Buffer.isBuffer(buf) && buf.length);

      let sent = 0;
      if (stickerBuffers.length) {
        try {
          await sendStickerPack(sock, msg.chat, {
            name,
            publisher: author,
            description: `Stickerly · ${stickerBuffers.length} stickers`,
            cover: stickerBuffers[0],
            stickers: stickerBuffers,
          });
          sent = stickerBuffers.length;
        } catch (e) {
          logError('warn', 'stickers.pack', e, { pack: name });
          for (const buf of stickerBuffers) {
            try {
              await sock.sendMessage(msg.chat, { sticker: buf });
              sent += 1;
              await new Promise((r) => setTimeout(r, 250));
            } catch {
            }
          }
        }
      }

      if (!sent) {
        await msg.react('✖️');
        return msg.reply('🦈 No pude enviar los stickers del pack. Prueba otro.');
      }
      await msg.react('🦈');
      if (sent < selected.length) {
        await msg.reply(`🦈 Envié *${sent}/${selected.length}* stickers de *${name}*.`);
      }
    } catch (e) {
      await msg.react('✖️');
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
