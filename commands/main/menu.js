import { BRAND, LINKS } from '#config';
import { pickImage } from '#services/media.js';
import { listByCategory, commands } from '#registry/registry.js';

const CAT_LABEL = {
  main: 'Información',
  downloads: 'Descargas',
  economy: 'Economía',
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
      if (filter && !cat.includes(filter) && !(CAT_LABEL[cat] || '').toLowerCase().includes(filter)) continue;
      const seen = new Set();
      const lines = [];
      for (const c of by.get(cat)) {
        if (seen.has(c.key)) continue;
        seen.add(c.key);
        lines.push(`› ${usedPrefix}${c.command[0]}${c.description ? ` — ${c.description}` : ''}`);
      }
      body += `*${CAT_LABEL[cat] || cat}* (${lines.length})\n${lines.join('\n')}\n\n`;
    }
    body += `_Ellen Joe · Victoria Housekeeping Co._`;
    try {
      await sock.sendMessage(msg.chat, { image: { url: pickImage() }, caption: body, mentions: [msg.sender] }, { quoted: msg });
    } catch {
      await msg.reply(body);
    }
  },
};
