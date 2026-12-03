
import fs from 'node:fs';
import { CHARACTERS_PATH } from '#config';
import db from '#db';
import { logger } from '#utils/logger.js';

let catalogCache = null;
let catalogMtime = 0;

export const ROLL_COOLDOWN = 15 * 60 * 1000;
export const CLAIM_COOLDOWN = 30 * 60 * 1000;
export const RESERVE_MS = 20_000;
export const EXPIRE_MS = 60_000;

const rollLocks = new Map();

export function loadCatalog() {
  const st = fs.statSync(CHARACTERS_PATH);
  if (catalogCache && st.mtimeMs === catalogMtime) return catalogCache;
  catalogCache = JSON.parse(fs.readFileSync(CHARACTERS_PATH, 'utf8'));
  catalogMtime = st.mtimeMs;
  return catalogCache;
}

export function flattenCharacters(catalog = loadCatalog()) {
  return Object.values(catalog).flatMap((s) => (Array.isArray(s.characters) ? s.characters : []));
}

export function getSeriesNameByCharacterId(id, catalog = loadCatalog()) {
  for (const serie of Object.values(catalog)) {
    if (Array.isArray(serie.characters) && serie.characters.some((c) => String(c.id) === String(id))) {
      return serie.name || 'Desconocido';
    }
  }
  return 'Desconocido';
}

export function getCharacterById(id, catalog = loadCatalog()) {
  return flattenCharacters(catalog).find((c) => String(c.id) === String(id)) || null;
}

export function findCharactersByQuery(query, catalog = loadCatalog()) {
  const q = String(query || '')
    .toLowerCase()
    .trim();
  if (!q) return [];
  return flattenCharacters(catalog).filter(
    (c) =>
      String(c.name).toLowerCase().includes(q) ||
      String(c.id) === q ||
      (c.tags || []).some((t) => String(t).toLowerCase().includes(q)),
  );
}

export function charKey(chatId, charId) {
  return `${chatId}__${charId}`;
}

export function formatTag(tag) {
  return String(tag || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function getRefererForUrl(url) {
  if (url.includes('safebooru.org')) return 'https://safebooru.org';
  if (url.includes('danbooru.donmai.us')) return 'https://danbooru.donmai.us';
  if (url.includes('gelbooru.com')) return 'https://gelbooru.com';
  return '';
}

export async function fetchCharacterImages(tag) {
  const query = formatTag(tag);
  if (!query) return [];
  const GEL_KEY = '98f554258c88c44f4dd28ccde0c28f36682b2a992490ab35ebcc7baf7e196a86d7550b174bce577b8cc3f544e9b3ad0f6aeb09ad63bf89a9141cc3eddb6fbfd2';
  const GEL_USER = '1917269';
  const urls = [
    `https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&tags=${query}`,
    `https://danbooru.donmai.us/posts.json?tags=${query}`,
    `https://gelbooru.com/index.php?page=dapi&s=post&q=index&json=1&tags=${query}&api_key=${GEL_KEY}&user_id=${GEL_USER}`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || !type.includes('json')) continue;
      const json = await res.json();
      const data = Array.isArray(json) ? json : json?.post || json?.data || [];
      const valid = data
        .map((i) => i?.file_url || i?.large_file_url || i?.image || i?.media_asset?.variants?.[0]?.url || i?.source)
        .filter((u) => typeof u === 'string' && /\.(jpe?g|png|webp|gif)$/i.test(u));
      if (valid.length) return valid;
    } catch {

    }
  }
  return [];
}

export async function downloadImageBuffer(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      Referer: getRefererForUrl(url),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export function tryAcquireRollLock(userId) {
  const now = Date.now();
  for (const [uid, t] of rollLocks) {
    if (now - t > 30_000) rollLocks.delete(uid);
  }
  const prev = rollLocks.get(userId);
  if (prev && now - prev < 15_000) return false;
  rollLocks.set(userId, now);
  return true;
}

export function releaseRollLock(userId) {
  rollLocks.delete(userId);
}

export function ensureGachaEnabled(chat, usedPrefix) {
  if (chat.adminonly || !chat.gacha) {
    return `🦈 Gacha desactivado en este grupo.\nUn admin puede activarlo: *${usedPrefix}gacha on*`;
  }
  return null;
}

export function pickRandomCharacter(catalog = loadCatalog()) {
  const all = flattenCharacters(catalog);
  if (!all.length) return null;
  return all[Math.floor(Math.random() * all.length)];
}

export function prepareRollCharacter(chatId, selected, rollerJid) {
  const now = Date.now();
  const id = String(selected.id);
  const key = charKey(chatId, id);
  const globalChar = db.getCharacter(id) || {};
  let chatChar = db.getCharacter(key) || {};
  chatChar.name = String(selected.name || 'Sin nombre');
  chatChar.value =
    typeof globalChar.value === 'number' ? globalChar.value : Number(selected.value) || 100;
  chatChar.votes = Number(chatChar.votes || globalChar.votes || 0);
  chatChar.reservedBy = rollerJid;
  chatChar.reservedUntil = now + RESERVE_MS;
  chatChar.expiresAt = now + EXPIRE_MS;
  db.setCharacter(key, chatChar);
  return { id, key, chatChar, now };
}

export function registerRollMessage(chatId, messageId, payload) {
  const chat = db.getChat(chatId);
  chat.rolls[messageId] = payload;
  db.setChat(chatId, 'rolls', chat.rolls);
}

export function startRollCleanup() {
  const clean = () => {
    try {
      const now = Date.now();
      for (const chat of db.getChat()) {
        if (!chat.rolls) continue;
        let changed = false;
        const rolls = { ...chat.rolls };
        for (const mid of Object.keys(rolls)) {
          const roll = rolls[mid];
          if ((roll.expiresAt && now > roll.expiresAt) || roll.claimed) {
            delete rolls[mid];
            changed = true;
          }
        }
        if (changed) db.setChat(chat.id, 'rolls', rolls);
      }
    } catch (e) {
      logger.warn(`limpieza rolls: ${e.message}`);
    }
  };
  clean();
  setInterval(clean, 30 * 60 * 1000).unref?.();
}

export function seriesList(catalog = loadCatalog()) {
  return Object.entries(catalog).map(([id, s]) => ({
    id,
    name: s.name,
    tags: s.tags || [],
    count: Array.isArray(s.characters) ? s.characters.length : 0,
  }));
}

export function getSerieByQuery(query, catalog = loadCatalog()) {
  const q = String(query || '')
    .toLowerCase()
    .trim();
  for (const [id, s] of Object.entries(catalog)) {
    if (
      id === q ||
      String(s.name).toLowerCase().includes(q) ||
      (s.tags || []).some((t) => String(t).toLowerCase() === q)
    ) {
      return { id, ...s };
    }
  }
  return null;
}
