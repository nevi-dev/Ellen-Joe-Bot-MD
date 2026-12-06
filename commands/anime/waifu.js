import { logError } from '#utils/errorLog.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}
export default {
  command: ['waifu', 'neko'],
  category: 'anime',
  description: 'Imagen anime aleatoria.',
  run: async ({ msg, sock, command }) => {
    await msg.react('⏳');
    try {
      let url;
      try {
        const json = await readJson(`https://api.neko.best/v2/waifu`);
        url = json?.url || json?.data?.url || json?.results?.[0]?.url || '';
      } catch (e) {
        logError('debug', 'waifu:api', e, { command });
      }
      if (!url) return msg.reply('🦈 Sin imagen (el servicio no responde o no tiene resultados).');
      await sock.sendMessage(msg.chat, { image: { url }, caption: `🦈 *${command}*` });
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
