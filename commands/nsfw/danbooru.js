async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}
export default {
  command: ['danbooru', 'dan', 'dbooru'],
  category: 'nsfw',
  description: 'Buscar danbooru.',
  group: true,
  run: async ({ msg, sock, usedPrefix, command, text, chat }) => {
    if (!chat?.nsfw) return msg.reply('🦈 NSFW desactivado en este grupo.');
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <tags>*`);
    await msg.react('⏳');
    try {
      const tag = encodeURIComponent(text);
      const posts = await readJson(`https://danbooru.donmai.us/posts.json?tags=${tag}&limit=20`);
      if (!Array.isArray(posts) || !posts.length) return msg.reply('🦈 Sin resultados.');
      const pick = posts[Math.floor(Math.random() * posts.length)];
      const media = pick.file_url || pick.large_file_url || pick.preview_file_url;
      if (!media) return msg.reply('🦈 Sin media.');
      await sock.sendMessage(msg.chat, { image: { url: media }, caption: `🦈 ${text}` });
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
