import { BRAND } from '#config';
import { videoInfo } from '#utils/ytSearch.js';
import {
  buildAudioMessageFromBuffer,
  buildSticker,
  sendAudioSticker,
} from '#services/audioSticker.js';
import { resolveAudio, searchVideo, ytUrl } from './ytmp3.js';

const VIDEO_ID_RE = /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{6,})/i;

async function getVideoInfo(input) {
  if (ytUrl(input)) {
    const id = String(input).match(VIDEO_ID_RE)?.[1];
    if (!id) throw new Error('URL de YouTube inválida');
    return await videoInfo(id);
  }
  return await searchVideo(input);
}

function extOf(url, fallback = 'mp3') {
  try {
    const ext = new URL(url).pathname.split('.').pop()?.toLowerCase();
    if (ext && /^[a-z0-9]{2,5}$/.test(ext)) return ext;
  } catch {
  }
  return fallback;
}

async function fetchBuffer(url, timeout = 120000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`descarga ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error('archivo vacío');
  return buffer;
}

export default {
  command: ['playsticker', 'ytsticker', 'playas'],
  category: 'downloads',
  description: 'Canción de YouTube como audio sticker (máx 90 s, miniatura + metadata).',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) {
      return msg.reply(
        `🦈 Uso: *${usedPrefix}${command} <nombre|url>*\n› Ejemplo: *${usedPrefix}${command} ellen joe*`,
      );
    }
    await msg.react('⏳');

    try {
      const video = await getVideoInfo(text.trim());
      const url = ytUrl(text) ? text.trim() : video.url;
      if (!url) throw new Error('sin URL de YouTube');
      const title = video.title || text.trim();

      const out = await resolveAudio(url);
      const audioBuffer = await fetchBuffer(out.url);
      const stickerBuffer = await buildSticker(
        await fetchBuffer(video.image || video.thumbnail, 30000),
        'image',
        title,
        BRAND.namebot,
        ['🎵'],
      );

      const audioMessage = await buildAudioMessageFromBuffer(
        sock,
        audioBuffer,
        extOf(out.url),
        Number(video.seconds) || 0,
        msg.chat,
      );

      await sendAudioSticker(sock, msg.chat, stickerBuffer, false, audioMessage);
      await msg.react('🦈');
    } catch (e) {
      await msg.react('✖️');
      await msg.reply(`🦈 Error playsticker: ${e.message || e}`);
    }
  },
};
