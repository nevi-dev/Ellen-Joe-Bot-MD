import axios from 'axios';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, fetchCharacterImages, formatTag } from '#services/character.js';

export default {
  command: ['charimage', 'waifuimage', 'cimage', 'wimage'],
  category: 'gacha',
  description: 'Imagen aleatoria de un personaje.',
  run: async ({ msg, sock, usedPrefix, command, chat, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
    const hits = findCharactersByQuery(text, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const c = hits[0];
    const list = await fetchCharacterImages(formatTag(c.tags?.[0] || ''));
    if (!list.length) return msg.reply('🦈 Sin imágenes.');
    const url = list[Math.floor(Math.random() * list.length)];
    const buf = Buffer.from((await axios.get(url, { responseType: 'arraybuffer', timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0' } })).data);
    await sock.sendMessage(msg.chat, { image: buf, caption: `🦈 *${c.name}*` });
  },
};
