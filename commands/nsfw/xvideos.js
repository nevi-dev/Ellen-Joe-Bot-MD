import * as cheerio from 'cheerio';

async function searchXv(query, page = 1) {
  const res = await fetch(`https://www.xvideos.com/search/${encodeURIComponent(query)}/${page}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const html = await res.text();
  const $ = cheerio.load(html);
  const results = [];
  $('div.mozaique > div').each((_, el) => {
    const title = $(el).find('p.title a').attr('title');
    const href = $(el).find('p.title a').attr('href');
    if (!title || !href) return;
    results.push({
      title,
      url: `https://www.xvideos.com${href.replace('/THUMBNUM/', '/')}`,
      quality: $(el).find('span.video-hd-mark').text().trim(),
    });
  });
  return results;
}

async function downloadXv(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const html = await res.text();
  const $ = cheerio.load(html);
  const title = $('meta[property="og:title"]').attr('content') || 'video';
  const secs = parseInt($('meta[property="og:duration"]').attr('content') || '0', 10);
  const duration =
    secs >= 3600
      ? `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m`
      : secs >= 60
        ? `${Math.floor(secs / 60)}m ${secs % 60}s`
        : `${secs}s`;
  const views = $('span.nb_views').text().trim() || $('strong.mobile-hide').text().trim();
  const likes = $('span.rating-good-nbr').text().trim();
  const videoUrl = $('#html5video > #html5video_base > div > a').attr('href');
  return { title, duration, views, likes, videoUrl };
}

export default {
  command: ['xvideos', 'xvideo'],
  category: 'nsfw',
  description: 'Buscar / descargar XVideos.',
  group: true,
  run: async ({ msg, sock, usedPrefix, command, args, chat }) => {
    if (!chat?.nsfw) return msg.reply(`🦈 NSFW apagado. Un admin: *${usedPrefix}nsfw on*`);
    const query = args.join(' ').trim();
    if (!query) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <título|url>*`);
    await msg.react('⏳');
    try {
      if (/xvideos\.com/i.test(query)) {
        const data = await downloadXv(query);
        if (!data.videoUrl) return msg.reply('🦈 No pude obtener el video.');
        const buf = Buffer.from(await (await fetch(data.videoUrl)).arrayBuffer());
        await sock.sendMessage(msg.chat, {
          document: buf,
          mimetype: 'video/mp4',
          fileName: `${(data.title || 'xvideos').slice(0, 80)}.mp4`,
          caption: `🦈 *XVideos*\n› ${data.title}\n› ${data.duration} · 👁 ${data.views || '?'} · ❤ ${data.likes || '?'}`,
        });
        return;
      }
      const list = await searchXv(query);
      if (!list.length) return msg.reply('🦈 Sin resultados.');
      const body = list
        .slice(0, 10)
        .map((v, i) => `*${i + 1}.* ${v.title}${v.quality ? ` [${v.quality}]` : ''}\n› ${v.url}`)
        .join('\n\n');
      await msg.reply(`🦈 *XVideos search*\n\n${body}\n\n› Pega la URL para descargar.`);
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
