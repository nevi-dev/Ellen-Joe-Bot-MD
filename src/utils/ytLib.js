// ytLib.js — Lib de scrappers de YouTube reutilizables
// Importable desde ytmp3 / ytmp4 como fallback.
// Cada función devuelve { url, title } o lanza.

import axios from 'axios';
import crypto from 'node:crypto';

// ---------- V4 (vidssave) ----------

const V4_ENDPOINT = 'https://api.vidssave.com/api/contentsite_api/media/parse';
const V4_DOMAIN = 'api-ak.vidssave.com';
const V4_AUTH_TOKEN = '20250901majwlqo';
const V4_DELAY_MS = 2500;

const _httpV4 = axios.create({
  timeout: 30000,
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Origin': 'https://vidssave.com',
    'Referer': 'https://vidssave.com/',
  },
  validateStatus: () => true,
});

const _sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const _YT_REGEX = /(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

function _extractVideoId(url) {
  return String(url || '').match(_YT_REGEX)?.[1] || null;
}

async function scrapeVidssave(url) {
  const videoId = _extractVideoId(url);
  if (!videoId) throw new Error('URL de YouTube inválida');

  const payload = new URLSearchParams({
    auth: V4_AUTH_TOKEN,
    domain: V4_DOMAIN,
    link: url,
  });

  await _httpV4.post(V4_ENDPOINT, payload.toString());
  await _sleep(V4_DELAY_MS);

  const response = await _httpV4.post(V4_ENDPOINT, payload.toString());
  if (response.status !== 200 || !response.data) {
    throw new Error(`El servidor respondió con error: ${response.status}`);
  }

  const data = response.data;
  if (!data.resources || data.resources.length === 0) {
    throw new Error('No se encontraron recursos disponibles para este video.');
  }

  return {
    id: videoId,
    title: data.title || 'YouTube Video',
    thumbnail: data.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    duration: data.duration_seconds || 0,
    resources: data.resources,
  };
}

function _selectResource(rawData, isVideo, targetQuality) {
  if (isVideo) {
    let selected = rawData.resources.find(
      (r) => r.type === 'video' && r.format === 'mp4' && r.quality.includes(targetQuality)
    );
    if (!selected) {
      selected = rawData.resources.find((r) => r.type === 'video' && r.format === 'mp4');
    }
    return selected;
  }

  const selected = rawData.resources.find((r) => r.type === 'audio');
  return selected;
}

async function resolveVidssave(url, type = 'video', quality) {
  const isVideo = type === 'video';
  const targetQuality = quality || (isVideo ? '720' : '128');

  const rawData = await scrapeVidssave(url);
  const selected = _selectResource(rawData, isVideo, targetQuality);

  if (!selected) {
    throw new Error(`No se encontró formato ${type} con la calidad solicitada.`);
  }

  return {
    url: selected.download_url,
    title: rawData.title,
    quality: selected.quality || targetQuality,
    type: isVideo ? 'video' : 'audio',
  };
}

// ---------- V3 (y2mate) ----------

const V3_REFERER = 'https://y2mate.tw/';
const V3_ORIGIN = 'https://y2mate.tw';
const V3_USER_TIMEZONE = '300';
const V3_AUDIO_QUALITIES = ['64', '96', '128', '192', '256', '320'];
const V3_VIDEO_QUALITIES = ['240', '360', '480', '720', '1080'];
const V3_POLL_INTERVAL = 2000;
const V3_POLL_MAX = 90;

const _httpV3 = axios.create({
  timeout: 30000,
  headers: {
    accept: '*/*',
    'accept-language': 'es-419,es;q=0.9,es-ES;q=0.8,en;q=0.7',
    origin: V3_ORIGIN,
    referer: V3_REFERER,
    'content-type': 'application/json',
    'user-agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  },
  validateStatus: () => true,
});

function _ranHash() {
  return Array.from(crypto.randomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
}

function _encUrl(input) {
  const codePoints = [];
  for (let i = 0; i < input.length; i++) codePoints.push(input.charCodeAt(i));
  return codePoints.reverse().join(',');
}

function _encodeDecode(input) {
  let out = '';
  for (let i = 0; i < input.length; i++) out += String.fromCharCode(input.charCodeAt(i) ^ 1);
  return out;
}

function _apiEndpoint(format, mp3Quality) {
  if (format === '1') return 'https://api5.apiapi2.lat';
  if (mp3Quality === '128') return 'https://api.apiapi2.lat';
  return 'https://api3.apiapi2.lat';
}

async function _initiate(base, url, format, mp3Quality, mp4Quality) {
  const endpoint = `${base}/${_ranHash()}/init/${_encUrl(url)}/${_ranHash()}/`;
  try {
    const res = await _httpV3.post(endpoint, {
      data: _encodeDecode(url),
      format,
      referer: V3_REFERER,
      mp3Quality,
      mp4Quality,
      userTimeZone: V3_USER_TIMEZONE,
    });
    return res.status === 200 ? res.data : false;
  } catch (e) {
    return false;
  }
}

async function _checkStatus(base, id) {
  const endpoint = `${base}/${_ranHash()}/status/${id}/${_ranHash()}/`;
  try {
    const res = await _httpV3.post(endpoint, { data: id });
    return res.status === 200 ? res.data : false;
  } catch (e) {
    return false;
  }
}

function _validateInit(data) {
  if (data?.le) throw new Error('El video dura más de 4 horas, no se puede descargar');
  if (data?.i === 'blacklisted') throw new Error('Límite diario alcanzado en y2mate, intenta mañana');
  if (data?.i === 'invalid') throw new Error('URL de YouTube inválida');
  if (data?.e) throw new Error('Video no disponible o restringido');
}

async function _convert(url, format, mp3Quality, mp4Quality) {
  const videoId = _extractVideoId(url);
  if (!videoId) throw new Error('URL de YouTube inválida');

  const base = _apiEndpoint(format, mp3Quality);

  let initData = false;
  for (let i = 0; i < 3 && initData === false; i++) {
    initData = await _initiate(base, url, format, mp3Quality, mp4Quality);
    if (initData === false) await _sleep(1000);
  }

  if (initData === false) throw new Error('El servidor de extracción no respondió al iniciar');
  _validateInit(initData);

  let finalData = initData;
  if (initData.s !== 'C') {
    let data = false;
    for (let count = 0; count < V3_POLL_MAX; count++) {
      data = await _checkStatus(base, initData.i);
      if (data === false) {
        await _sleep(V3_POLL_INTERVAL);
        continue;
      }
      _validateInit(data);
      if (data.s === 'C') break;
      await _sleep(V3_POLL_INTERVAL);
    }
    if (!data || data.s !== 'C') throw new Error('La conversión tardó demasiado, intenta de nuevo');
    finalData = data;
  }

  return {
    id: finalData.i,
    title: typeof finalData.t === 'string' ? finalData.t : 'YouTube Video',
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    downloadUrl: `${base}/${_ranHash()}/download/${finalData.i}/${_ranHash()}/`,
    quality: format === '1' ? mp4Quality : mp3Quality,
    type: format === '1' ? 'video' : 'audio',
  };
}

async function resolveY2mate(url, type = 'video', quality) {
  const isVideo = type === 'video';
  let format = isVideo ? '1' : '0';
  let mp4Q = '720';
  let mp3Q = '128';

  if (isVideo) {
    mp4Q = V3_VIDEO_QUALITIES.includes(quality) ? quality : '720';
  } else {
    mp3Q = V3_AUDIO_QUALITIES.includes(quality) ? quality : '128';
  }

  const result = await _convert(url, format, mp3Q, mp4Q);
  return {
    url: result.downloadUrl,
    title: result.title,
    quality: isVideo ? `${result.quality}p` : `${result.quality}kbps`,
    type: isVideo ? 'video' : 'audio',
  };
}

// ---------- V2 (savenow) — SIN WARP ----------

const V2_SAVENOW_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Referer: 'https://savenow.to/',
  Origin: 'https://savenow.to',
  Accept: 'application/json, text/plain, */*',
  Connection: 'keep-alive',
};

const V2_SAVENOW_API_KEY = 'dfcb6d76f2f6a9894gjkege8a4ab232222';

const _YT_REGEX_V2 = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|v\/|embed\/|user\/[^\/\n\s]+\/)?(?:watch\?v=|v%3D|embed%2F|video%2F)?|youtu\.be\/|youtube\.com\/watch\?v=|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/|youtube\.com\/playlist\?list=)([a-zA-Z0-9_-]{11})/;

function _get_id(url) {
  const match = url.match(_YT_REGEX_V2);
  return match ? match[1] : null;
}

async function _getSavenowLink(id, format) {
  const targetUrl = `https://p.savenow.to/api/v2/download?format=${format}&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&apikey=${V2_SAVENOW_API_KEY}`;

  const response = await axios.get(targetUrl, { headers: V2_SAVENOW_HEADERS, timeout: 60000 });
  const initRes = response.data;

  if (
    !initRes ||
    (initRes.success !== true && initRes.success !== 1 && initRes.success !== 0) ||
    !initRes.id
  ) {
    throw new Error(initRes?.text || 'No se pudo iniciar conversión en Savenow');
  }

  if (initRes.download_url) return initRes.download_url;

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const progressUrl = `https://p.savenow.to/api/progress?id=${initRes.id}`;
      const progRes = await axios.get(progressUrl, { headers: V2_SAVENOW_HEADERS });
      const prog = progRes.data;

      if (prog.download_url && prog.download_url !== '') {
        return prog.download_url;
      }

      if (prog.error || prog.success === false) {
        throw new Error('Savenow falló el procesamiento del flujo');
      }
    } catch (e) {
      if (e.message === 'Savenow falló el procesamiento del flujo') throw e;
    }
  }

  throw new Error('Tiempo de espera de conversión agotado en Savenow');
}

async function resolveSavenow(url, type = 'video', quality) {
  const id = _get_id(url);
  if (!id) throw new Error('ID no válido o no soportado.');

  const isVideo = type === 'video';
  const format = isVideo ? (quality || '720') : 'mp3';

  const savenowDownloadUrl = await _getSavenowLink(id, format);

  return {
    url: savenowDownloadUrl,
    id,
    title: 'YouTube Video',
    thumbnail: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    quality: isVideo ? `${format}p` : 'audio',
    type: isVideo ? 'video' : 'audio',
  };
}

// ---------- API pública ----------

const PROVIDERS = [
  { name: 'vidssave', fn: resolveVidssave },
  { name: 'y2mate', fn: resolveY2mate },
  { name: 'savenow', fn: resolveSavenow },
];

/**
 * Resuelve un video/audio de YouTube mediante los 3 scrappers.
 * Devuelve { url, title, quality, type, source } o lanza con todos los errores.
 */
async function resolve(url, type = 'video', quality) {
  const attempts = [];
  for (const p of PROVIDERS) {
    try {
      const res = await p.fn(url, type, quality);
      return { ...res, source: p.name };
    } catch (e) {
      attempts.push(`${p.name}: ${e.message}`);
    }
  }
  throw new Error(attempts.join(' · ') || 'sin fuente');
}

export { resolve, resolveVidssave, resolveY2mate, resolveSavenow };
