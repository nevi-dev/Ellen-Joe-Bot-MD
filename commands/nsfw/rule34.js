async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}
export default {
  command: ['rule34', 'r34', 'rule'],
  category: 'nsfw',
  description: 'Buscar rule34.',
  group: true,
  run: async ({ msg, sock, usedPrefix, command, text, chat }) => {
    if (!chat?.nsfw) return msg.reply('🦈 NSFW desactivado en este grupo.');
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <tags>*`);
    await msg.react('⏳');
    try {
      const tag = encodeURIComponent(text);
      const url = `https://api.rule34.xxx/index.php?page=dapi&s=post&q=index&json=1&tags=${tag}&limit=20`;
      const json = await readJson(url);
      if (!Array.isArray(json) || !json.length) return msg.reply('🦈 Sin resultados.');
      const pick = json[Math.floor(Math.random() * json.length)];
      const media = pick.file_url || pick.sample_url;
      if (!media) return msg.reply('🦈 Sin media.');
      if (String(media).includes('.mp4')) {
        await sock.sendMessage(msg.chat, { video: { url: media }, caption: `🦈 ${text}` });
      } else {
        await sock.sendMessage(msg.chat, { image: { url: media }, caption: `🦈 ${text}` });
      }
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
