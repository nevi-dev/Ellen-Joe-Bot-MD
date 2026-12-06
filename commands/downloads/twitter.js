import { pickMediaUrl } from '#utils/mediaUrl.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  const json = JSON.parse(raw);
  if (json?.status === false && !json?.data) throw new Error(json?.message || 'fuente falló');
  return json;
}

export default {
  command: ['twitter', 'x', 'tw', 'twdl'],
  category: 'downloads',
  description: 'Descarga media de X/Twitter.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    if (!/twitter\.com|x\.com/i.test(text)) {
      return msg.reply(`🦈 Eso no parece un enlace de *X/Twitter*.\n› Ejemplo: *${usedPrefix}${command} https://x.com/user/status/...*`);
    }
    await msg.react('⏳');
    const apis = globalThis.APIs || {};
    const chains = [];
    if (apis.yuki?.url) {
      chains.push(
        `${apis.yuki.url}/dl/twitter?url=${encodeURIComponent(text)}&key=${encodeURIComponent(apis.yuki.key || '')}`,
      );
    }
    if (apis.delirius?.url) {
      chains.push(`${apis.delirius.url}/download/twitterdl?url=${encodeURIComponent(text)}`);
    }
    if (apis.zenzxz?.url) {
      chains.push(`${apis.zenzxz.url}/download/twitter?url=${encodeURIComponent(text)}`);
    }
    if (apis.vreden?.url) {
      chains.push(`${apis.vreden.url}/api/v1/dl/twitter?url=${encodeURIComponent(text)}`);
    }
    let media = '';
    let lastErr = '';
    for (const endpoint of chains) {
      try {
        const json = await readJson(endpoint);
        media =
          pickMediaUrl(json) ||
          json?.data?.result?.[0]?.url ||
          json?.data?.url ||
          json?.data?.link?.[0] ||
          json?.result?.url ||
          json?.media?.[0] ||
          (Array.isArray(json?.data?.media) ? json.data.media[0]?.url || json.data.media[0] : '');
        if (media) break;
      } catch (e) {
        lastErr = e.message;
      }
    }
    if (!media) return msg.reply(`🦈 X/Twitter no respondió bien.\n› ${lastErr || 'sin media'}`);
    try {
      if (String(media).includes('.mp4') || /video/i.test(media)) {
        await sock.sendMessage(msg.chat, { video: { url: media }, caption: '🦈 X/Twitter' }, { quoted: msg });
      } else {
        await sock.sendMessage(msg.chat, { image: { url: media }, caption: '🦈 X/Twitter' }, { quoted: msg });
      }
      await msg.react('🦈');
    } catch {
      return msg.reply('🦈 El media llegó roto. Prueba con otro enlace.');
    }
  },
};
