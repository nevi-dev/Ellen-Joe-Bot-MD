import { pickMediaUrl } from '#utils/mediaUrl.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

export default {
  command: ['ppcouple', 'couplepp', 'pareja', 'ppcp'],
  category: 'anime',
  description: 'Fotos de pareja anime.',
  run: async ({ msg, sock }) => {
    await msg.react('⏳');
    try {
      let male = '';
      let female = '';
      {
        const list = await readJson('https://raw.githubusercontent.com/ShirokamiRyzen/WAbot-DB/main/fitur_db/ppcp.json');
        const pick = list[Math.floor(Math.random() * list.length)];
        male = pick?.cowo || pick?.male || '';
        female = pick?.cewe || pick?.female || '';
      }
      if (!male || !female) return msg.reply('🦈 Sin imágenes de pareja disponibles.');
      await sock.sendMessage(msg.chat, { image: { url: male }, caption: '🦈 Él' }, { quoted: msg });
      await sock.sendMessage(msg.chat, { image: { url: female }, caption: '🦈 Ella' }, { quoted: msg });
      await msg.react('🦈');
    } catch (e) {
      await msg.react('✖️');
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
