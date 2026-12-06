const KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
const CLIENT_VERSION = '2.20240101.00.00';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function walk(node, out) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, out);
    return out;
  }
  if (node.videoRenderer) out.push(node.videoRenderer);
  for (const value of Object.values(node)) walk(value, out);
  return out;
}

function textOf(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value.simpleText) return value.simpleText;
  if (Array.isArray(value.runs)) return value.runs.map((r) => r.text || '').join('');
  return '';
}

function normalize(v) {
  const id = v.videoId;
  if (!id) return null;
  const thumbs = v.thumbnail?.thumbnails || [];
  return {
    videoId: id,
    url: `https://www.youtube.com/watch?v=${id}`,
    title: textOf(v.title),
    thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    image: thumbs.length ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    timestamp: textOf(v.lengthText),
    views: textOf(v.viewCountText),
    author: { name: textOf(v.ownerText) || textOf(v.longBylineText) },
  };
}

export async function searchYouTube(query, limit = 10) {
  const q = String(query || '').trim();
  if (!q) return [];
  const res = await fetch(`https://www.youtube.com/youtubei/v1/search?key=${KEY}&prettyPrint=false`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Youtube-Client-Name': '1',
      'X-Youtube-Client-Version': CLIENT_VERSION,
      'User-Agent': UA,
    },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: CLIENT_VERSION, hl: 'es', gl: 'US' } },
      query: q,
    }),
  });
  if (!res.ok) throw new Error(`YouTube respondió ${res.status}`);
  const json = await res.json();
  const seen = new Set();
  const videos = [];
  for (const raw of walk(json, [])) {
    const v = normalize(raw);
    if (!v || seen.has(v.videoId) || !v.title) continue;
    seen.add(v.videoId);
    videos.push(v);
    if (videos.length >= limit) break;
  }
  return videos;
}

export async function videoInfo(videoId) {
  const id = String(videoId || '').trim();
  const url = `https://www.youtube.com/watch?v=${id}`;
  const thumb = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
    if (r.ok) {
      const j = await r.json();
      return {
        videoId: id,
        url,
        title: j.title || '',
        thumbnail: j.thumbnail_url || thumb,
        image: j.thumbnail_url || thumb,
        timestamp: '',
        views: '',
        author: { name: j.author_name || '' },
      };
    }
  } catch {}
  const list = await searchYouTube(id, 1);
  if (list[0]) return list[0];
  return { videoId: id, url, title: '', thumbnail: thumb, image: thumb, timestamp: '', views: '', author: { name: '' } };
}

export default searchYouTube;
