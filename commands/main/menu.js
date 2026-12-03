import { BRAND, LINKS } from '#config';
import { pickImage, pickVideo } from '#services/media.js';
import { listByCategory, commands } from '#registry/registry.js';

const CAT_LABEL = {
  main: 'Información',
  downloads: 'Descargas',
  economy: 'Economía',
  games: 'Juegos',
  gacha: 'Gacha',
  profile: 'Perfil',
  stickers: 'Stickers',
  group: 'Grupos',
  socket: 'Sockets',
  utils: 'Utilidades',
  anime: 'Anime',
  nsfw: 'NSFW',
  ai: 'IA',
  owner: 'Owner',
};

export default {
  command: ['menu', 'help', 'ayuda', 'comandos', 'allmenu'],
  category: 'main',
  description: 'Menú de comandos de Ellen.',
  run: async ({ msg, sock, usedPrefix, text, settings, user, isOwner, isAdmin }) => {
    const by = listByCategory();
    const filter = String(text || '').toLowerCase().trim();
    const name = user?.name || msg.pushName || 'proxy';
    let body = `🦈 *${settings?.botname || BRAND.botname}*\n`;
    body += `› ${BRAND.tagline}\n\n`;
    body += `› Hola, *${name}*. ¿Necesitas limpieza?\n`;
    body += `› Prefijo: *${usedPrefix}* · Alias: *${commands.size}*\n`;
    body += `› Rol: *${isOwner ? 'owner' : isAdmin ? 'admin' : 'usuario'}*\n`;
    body += `› Canal: ${LINKS.channel}\n`;
    body += `› Audios: *${usedPrefix}menuaudios*\n\n`;
    for (const cat of [...by.keys()].sort()) {
      const catMatch = !filter || cat.includes(filter) || (CAT_LABEL[cat] || '').toLowerCase().includes(filter);
      const seen = new Set();
      const lines = [];
      let total = 0;
      for (const c of by.get(cat)) {
        if (seen.has(c.key)) continue;
        const names = [...new Set(c.command)].map((n) => `${usedPrefix}${n}`);
        if (!catMatch && !names.some((n) => n.toLowerCase().includes(filter))) continue;
        seen.add(c.key);
        total += names.length;
        lines.push(`› ${names.join(' · ')}${c.description ? ` — ${c.description}` : ''}`);
      }
      if (!lines.length) continue;
      body += `*${CAT_LABEL[cat] || cat}* (${total})\n${lines.join('\n')}\n\n`;
    }
    body += `_Ellen Joe · Victoria Housekeeping Co._`;

    // Elegir un video/gift de Ellen al azar para acompañar el menú
    const giftUrl = pickVideo();

    const isGift = giftUrl.endsWith('.mp4') || giftUrl.includes('gif');

    try {
      if (isGift) {
        await sock.sendMessage(
          msg.chat,
          {
            video: { url: giftUrl },
            gifPlayback: true,
            caption: body,
            mentions: [msg.sender],
          },
          { quoted: msg },
        );
      } else {
        await sock.sendMessage(
          msg.chat,
          { image: { url: giftUrl }, caption: body, mentions: [msg.sender] },
          { quoted: msg },
        );
      }
    } catch (e) {
      // Fallback: si el video falla, envía imagen genérica del menú
      try {
        await sock.sendMessage(
          msg.chat,
          { image: { url: pickImage() }, caption: body, mentions: [msg.sender] },
          { quoted: msg },
        );
      } catch {
        await msg.reply(body);
      }
    }
  },
};
