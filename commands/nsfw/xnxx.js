import * as cheerio from 'cheerio';

async function searchXnxx(query) {
  const page = Math.floor(Math.random() * 3) + 1;
  const res = await fetch(`https://www.xnxx.com/search/${encodeURIComponent(query)}/${page}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const html = await res.text();
  const $ = cheerio.load(html);
  const results = [];
  $('div.mozaique div.thumb-under').each((_, el) => {
    const a = $(el).find('a').first();
    const href = a.attr('href') || '';
    if (!href) return;
    const link = `https://www.xnxx.com${href.replace('/THUMBNUM/', '/')}`;
    const title = a.attr('title') || a.text().trim() || 'Sin título';
    const info = $(el).find('p.metadata').text().trim();
    results.push({ title, info, link });
  });
  return results;
}

async function downloadXnxx(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const html = await res.text();
  const $ = cheerio.load(html);
  const title = $('meta[property="og:title"]').attr('content') || $('title').text().trim();
  const scripts = [];
  $('script').each((_, el) => {
    const txt = $(el).html() || '';
    if (txt.includes('html5player.setVideoUrl')) scripts.push(txt);
  });
  const block = scripts.join('\n');
  const low = (block.match(/html5player\.setVideoUrlLow\('(.*?)'\)/) || [])[1];
  const high = (block.match(/html5player\.setVideoUrlHigh\('(.*?)'\)/) || [])[1];
  const meta = $('span.metadata').text() || '';
  const dur = (meta.match(/(\d+\s?min)/i) || [])[1] || '';
  const qual = (meta.match(/([0-9]{3,4}p)/i) || [])[1] || '';
  return { title, low, high, dur, qual };
}

export default {
  command: ['xnxx'],
  category: 'nsfw',
  description: 'Buscar / descargar XNXX.',
  group: true,
  run: async ({ msg, sock, usedPrefix, command, args, chat }) => {
    if (!chat?.nsfw) return msg.reply(`🦈 NSFW apagado. Un admin: *${usedPrefix}nsfw on*`);
    const query = args.join(' ').trim();
    if (!query) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <título|url>*`);
    await msg.react('⏳');
    try {
      if (/xnxx\.com/i.test(query)) {
        const data = await downloadXnxx(query);
        const dll = data.high || data.low;
        if (!dll) return msg.reply('🦈 No pude obtener el video.');
        const buf = Buffer.from(await (await fetch(dll)).arrayBuffer());
        await sock.sendMessage(msg.chat, {
          document: buf,
          mimetype: 'video/mp4',
          fileName: `${(data.title || 'xnxx').slice(0, 80)}.mp4`,
          caption: `🦈 *XNXX*\n› ${data.title}\n› ${data.dur || '?'} · ${data.qual || '?'}`,
        });
        return;
      }
      const list = await searchXnxx(query);
      if (!list.length) return msg.reply('🦈 Sin resultados.');
      const body = list
        .slice(0, 10)
        .map((v, i) => `*${i + 1}.* ${v.title}\n› ${v.link}`)
        .join('\n\n');
      await msg.reply(`🦈 *XNXX search*\n\n${body}\n\n› Pega la URL para descargar.`);
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
