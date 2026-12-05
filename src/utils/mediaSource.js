import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { TMP_DIR } from '#config';
import { logError } from '#utils/errorLog.js';

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

export const MAX_AUDIO_BYTES = 16 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

function headersFor(url, extra = {}) {
  const headers = { 'User-Agent': UA, Accept: '*/*', ...extra };
  if (/googlevideo\.com|youtube\.com|youtu\.be|ytimg\.com/i.test(url)) {
    headers.Referer = 'https://www.youtube.com/';
  } else if (/fbcdn\.net|facebook\.com/i.test(url)) {
    headers.Referer = 'https://www.facebook.com/';
  }
  return headers;
}

export async function fetchMediaBuffer(url, opts = {}) {
  const target = String(url || '').trim();
  if (!/^https?:\/\/\S+$/i.test(target)) throw new Error('URL de media inválida');
  const maxBytes = opts.maxBytes || MAX_VIDEO_BYTES;
  const res = await fetch(target, {
    headers: headersFor(target, opts.headers),
    redirect: 'follow',
    signal: AbortSignal.timeout(opts.timeoutMs || 120000),
  });
  if (!res.ok) throw new Error(`descarga HTTP ${res.status}`);
  const mimetype = String(res.headers.get('content-type') || '').toLowerCase().split(';')[0];
  if (mimetype.startsWith('text/') || mimetype.includes('json') || mimetype.includes('html')) {
    throw new Error(`la fuente devolvió ${mimetype} en vez de media`);
  }
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared && declared > maxBytes) throw new Error('archivo demasiado grande');
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 2048) throw new Error('descarga vacía');
  if (buffer.length > maxBytes) throw new Error('archivo demasiado grande');
  if (buffer.subarray(0, 200).toString('utf8').trimStart().startsWith('<')) {
    throw new Error('la fuente devolvió HTML');
  }
  return { buffer, mimetype };
}

function tmpName(ext) {
  return path.join(TMP_DIR, `media-${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`);
}

function extFor(mimetype, fallback) {
  if (/mpeg|mp3/.test(mimetype)) return 'mp3';
  if (/mp4/.test(mimetype)) return 'mp4';
  if (/webm/.test(mimetype)) return 'webm';
  if (/ogg|opus/.test(mimetype)) return 'ogg';
  if (/m4a|aac/.test(mimetype)) return 'm4a';
  if (/matroska/.test(mimetype)) return 'mkv';
  if (/quicktime/.test(mimetype)) return 'mov';
  return fallback;
}

async function runFfmpeg(input, output, args) {
  try {
    await execFileAsync(
      FFMPEG,
      ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, ...args, output],
      { timeout: 240000, maxBuffer: 1024 * 1024 },
    );
    const data = await fs.readFile(output);
    return data.length > 2048 ? data : null;
  } catch (e) {
    logError('debug', 'mediaSource.ffmpeg', e, { input: path.basename(input) });
    return null;
  } finally {
    await fs.rm(output, { force: true }).catch(() => {});
  }
}

function isMp3(buffer) {
  if (buffer.length < 4) return false;
  if (buffer.subarray(0, 3).toString('latin1') === 'ID3') return true;
  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
}

function isMp4(buffer) {
  return buffer.length > 12 && buffer.subarray(4, 8).toString('latin1') === 'ftyp';
}

export async function toWhatsAppAudio({ buffer, mimetype }) {
  if (/audio\/mpeg/.test(mimetype) || isMp3(buffer)) {
    return { buffer, mimetype: 'audio/mpeg', extension: 'mp3' };
  }
  const input = tmpName(extFor(mimetype, 'bin'));
  const output = tmpName('mp3');
  try {
    await fs.writeFile(input, buffer);
    const mp3 = await runFfmpeg(input, output, [
      '-vn',
      '-ac',
      '2',
      '-ar',
      '44100',
      '-b:a',
      '128k',
      '-f',
      'mp3',
    ]);
    if (!mp3) throw new Error('no se pudo convertir el audio a mp3');
    return { buffer: mp3, mimetype: 'audio/mpeg', extension: 'mp3' };
  } finally {
    await fs.rm(input, { force: true }).catch(() => {});
  }
}

export async function toWhatsAppVideo({ buffer, mimetype }) {
  if (/video\/mp4/.test(mimetype) || isMp4(buffer)) {
    return { buffer, mimetype: 'video/mp4', extension: 'mp4' };
  }
  const input = tmpName(extFor(mimetype, 'bin'));
  const output = tmpName('mp4');
  try {
    await fs.writeFile(input, buffer);
    const mp4 =
      (await runFfmpeg(input, output, ['-c', 'copy', '-movflags', '+faststart', '-f', 'mp4'])) ||
      (await runFfmpeg(input, output, [
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '23',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        '-f',
        'mp4',
      ]));
    if (!mp4) throw new Error('el video no se pudo adaptar a mp4');
    return { buffer: mp4, mimetype: 'video/mp4', extension: 'mp4' };
  } finally {
    await fs.rm(input, { force: true }).catch(() => {});
  }
}

export function safeMediaName(title, extension) {
  const base = String(title || 'ellen')
    .replace(/[^\w\s\-().]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return `${base || 'ellen'}.${extension}`;
}
