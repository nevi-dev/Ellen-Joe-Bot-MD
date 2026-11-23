import { PREFIXES } from '#config';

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
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function parseCommand(text, prefixes = PREFIXES) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const pref = prefixes.find((p) => p !== '' && raw.startsWith(p));
  if (pref == null) return null;
  const body = raw.slice(pref.length).trim();
  if (!body) return null;
  const [cmd, ...rest] = body.split(/\s+/);
  return {
    prefix: pref,
    command: normalizeCmd(cmd),
    args: rest,
    text: rest.join(' '),
    body,
  };
}
