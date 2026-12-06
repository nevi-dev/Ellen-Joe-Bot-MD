import { PREFIXES } from '#config';

const INVISIBLE_RE = /[\u00AD\u200B-\u200F\u2060\uFE00-\uFE0F\uFEFF]/g;
const INVISIBLE_CHAR_RE = /^[\u00AD\u200B-\u200F\u2060\uFE00-\uFE0F\uFEFF]$/;

export function stripInvisible(value = '') {
  return String(value ?? '').replace(INVISIBLE_RE, '');
}

export function extractText(msg) {
  const m = msg?.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.buttonsResponseMessage?.selectedDisplayText ||
    m.listResponseMessage?.title ||
    m.templateButtonReplyMessage?.selectedDisplayText ||
    ''
  );
}

export function normalizeCmd(name = '') {
  return stripInvisible(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function hasBlankPrefix(prefixes = PREFIXES) {
  return Array.isArray(prefixes) && prefixes.includes('');
}

function cleanWithMap(raw) {
  let clean = '';
  const map = [];
  for (let i = 0; i < raw.length; i++) {
    if (INVISIBLE_CHAR_RE.test(raw[i])) continue;
    clean += raw[i];
    map.push(i);
  }
  return { clean, map };
}

export function parseCommand(text, prefixes = PREFIXES) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const list = Array.isArray(prefixes) ? prefixes : PREFIXES;
  const { clean, map } = cleanWithMap(raw);

  let pref = null;
  let cleanLen = 0;
  for (const p of list) {
    if (p === '') continue;
    const cp = stripInvisible(p);
    if (!cp || !clean.startsWith(cp)) continue;
    if (cp.length > cleanLen) {
      pref = p;
      cleanLen = cp.length;
    }
  }

  let body;
  if (pref != null) {
    const consumed = map[cleanLen - 1] + 1;
    body = raw.slice(consumed).replace(/^[\s\u00AD\u200B-\u200F\u2060\uFE00-\uFE0F\uFEFF]+/, '').trim();
  } else if (list.includes('')) {
    pref = '';
    body = raw;
  } else {
    return null;
  }

  if (!body) return null;
  let [cmd, ...rest] = body.split(/\s+/);
  const glued = cmd.search(/https?:\/\//i);
  if (glued > 0) {
    rest = [cmd.slice(glued), ...rest];
    cmd = cmd.slice(0, glued);
  }
  return {
    prefix: pref,
    command: normalizeCmd(cmd),
    args: rest,
    text: rest.join(' '),
    body,
  };
}
