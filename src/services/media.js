import fs from 'node:fs';
import { MEDIA_PATH, AUDIOS_PATH } from '#config';

let media = null;
let audios = null;
let audioIndex = null;

function loadJson(path) {
  return JSON.parse(fs.readFileSync(path, 'utf8'));
}

function normText(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getMedia() {
  if (!media) media = loadJson(MEDIA_PATH);
  return media;
}

export function getAudios() {
  if (!audios) audios = loadJson(AUDIOS_PATH);
  return audios;
}

function buildIndex() {
  const list = getAudios();
  audioIndex = [];
  for (const entry of list) {
    for (const k of entry.keywords || []) {
      audioIndex.push({ key: normText(k), entry });
    }
  }
  audioIndex.sort((a, b) => b.key.length - a.key.length);
}

export function pickImage() {
  const { images } = getMedia();
  return images[Math.floor(Math.random() * images.length)];
}

export function pickVideo() {
  const { videos } = getMedia();
  return videos[Math.floor(Math.random() * videos.length)];
}

export function matchAudio(text) {
  if (!audioIndex) buildIndex();
  const t = normText(text);
  if (!t) return null;
  for (const { key, entry } of audioIndex) {
    if (t.includes(key)) return entry;
  }
  return null;
}

export function reloadAudios() {
  audios = null;
  audioIndex = null;
}
