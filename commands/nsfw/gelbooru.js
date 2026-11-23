async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}
export default {
  command: ['gelbooru', 'gel', 'gbooru'],
  category: 'nsfw',
  description: 'Buscar gelbooru.',
  group: true,
  run: async ({ msg, sock, usedPrefix, command, text, chat }) => {
    if (!chat?.nsfw) return msg.reply('🦈 NSFW desactivado en este grupo.');
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <tags>*`);
    await msg.react('⏳');
    try {
      const tag = encodeURIComponent(text);
      const url = `https://gelbooru.com/index.php?page=dapi&s=post&q=index&json=1&limit=20&tags=${tag}`;
      const json = await readJson(url);
      const posts = json?.post || json || [];
      if (!Array.isArray(posts) || !posts.length) return msg.reply('🦈 Sin resultados.');
      const pick = posts[Math.floor(Math.random() * posts.length)];
      const media = pick.file_url || pick.sample_url;
      if (!media) return msg.reply('🦈 Sin media.');
      await sock.sendMessage(msg.chat, { image: { url: media }, caption: `🦈 ${text}` });
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
