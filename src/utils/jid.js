import db from '#db';
import { logError } from '#utils/errorLog.js';

export function cleanJid(jid = '') {
  const s = String(jid || '').trim();
  if (!s) return '';
  return s.split('/')[0].replace(/:\d+@/, '@');
}

export function normalizeSendJid(jid = '') {
  const clean = cleanJid(jid);
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  const num = clean.replace(/\D/g, '');
  if (!num) return '';
  return num.length >= 14 ? `${num}@lid` : `${num}@s.whatsapp.net`;
}

export function jidToNumber(jid = '') {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

export function isLidJid(jid = '') {
  return String(jid || '').endsWith('@lid');
}

export function isPhoneJid(jid = '') {
  return String(jid || '').endsWith('@s.whatsapp.net');
}

export function isGroupJid(jid = '') {
  return String(jid).endsWith('@g.us');
}

export function isNewsletterJid(jid = '') {
  return String(jid).endsWith('@newsletter');
}

export function toUserJid(numOrJid) {
  if (isLidJid(numOrJid)) return cleanJid(numOrJid);
  const n = jidToNumber(numOrJid);
  return n ? `${n}@s.whatsapp.net` : '';
}

export function botJidFromSock(sock) {
  const pn = cleanJid(sock?.user?.phoneNumber || '');
  if (pn && isPhoneJid(pn)) return pn;
  const id = sock?.user?.id || '';
  return id ? `${id.split(':')[0]}@s.whatsapp.net` : '';
}

export function botLidFromSock(sock) {
  const lid = sock?.user?.lid || '';
  return lid ? cleanJid(lid) : '';
}

export function normalizePhone(input) {
  let s = String(input || '').replace(/\D/g, '');
  if (!s) return '';
  if (s.startsWith('52') && !s.startsWith('521') && s.length === 12) s = '521' + s.slice(2);
  if (s.startsWith('54') && !s.startsWith('549') && s.length >= 11) s = '549' + s.slice(2);
  return s;
}

export function participantPhone(p = {}) {
  const raw = p.phoneNumber || p.phoneNumberCachedJid || '';
  const n = jidToNumber(raw);
  if (n) return `${n}@s.whatsapp.net`;
  if (p.id && !isLidJid(p.id)) return cleanJid(p.id);
  if (p.jid && !isLidJid(p.jid)) return cleanJid(p.jid);
  return '';
}

export function participantLid(p = {}) {
  const raw = p.lid || (isLidJid(p.id) ? p.id : '') || (isLidJid(p.jid) ? p.jid : '');
  return raw ? cleanJid(raw) : '';
}

export function linkLid(lidJid, phoneJid) {
  if (!isLidJid(lidJid) || !phoneJid || isLidJid(phoneJid)) return false;
  if (isGroupJid(phoneJid) || isNewsletterJid(phoneJid)) return false;
  try {
    db.linkLid(cleanJid(lidJid), cleanJid(phoneJid));
    return true;
  } catch {
    return false;
  }
}

export function findJidByLid(lidJid) {
  if (!isLidJid(lidJid)) return cleanJid(lidJid);
  const hit = db.findJidByLid(cleanJid(lidJid));
  return hit || '';
}

export function resolveLidFromParticipants(lidJid, participants = []) {
  if (!isLidJid(lidJid) || !Array.isArray(participants)) return '';
  const base = jidToNumber(lidJid);
  for (const p of participants) {
    const pl = participantLid(p);
    if (pl && jidToNumber(pl) === base) {
      const phone = participantPhone(p);
      if (phone) {
        linkLid(lidJid, phone);
        return phone;
      }
    }
  }
  return '';
}

const lidMissCache = new Map();
const LID_MISS_TTL = 5 * 60_000;

function lidMissed(lidJid) {
  const at = lidMissCache.get(lidJid);
  if (!at) return false;
  if (Date.now() - at > LID_MISS_TTL) {
    lidMissCache.delete(lidJid);
    return false;
  }
  return true;
}

function markLidMiss(lidJid) {
  if (lidMissCache.size >= 500) lidMissCache.delete(lidMissCache.keys().next().value);
  lidMissCache.set(lidJid, Date.now());
}

async function resolveViaSignal(sock, lidJid) {
  if (lidMissed(lidJid)) return '';
  try {
    const mapping = sock?.signalRepository?.lidMapping;
    if (mapping && typeof mapping.getPNForLID === 'function') {
      const pn = await mapping.getPNForLID(lidJid);
      const f = cleanJid(pn || '');
      if (f && isPhoneJid(f)) {
        linkLid(lidJid, f);
        return f;
      }
    }
  } catch (e) {
    logError('debug', 'resolveViaSignal:lidMapping', e, { lidJid });
  }
  try {
    if (typeof sock?.findJidByLid === 'function') {
      const found = await sock.findJidByLid(lidJid);
      const f = cleanJid(found || '');
      if (f && !isLidJid(f)) {
        linkLid(lidJid, f);
        return f;
      }
    }
  } catch (e) {
    logError('debug', 'resolveViaSignal:findJidByLid', e, { lidJid });
  }
  markLidMiss(lidJid);
  return '';
}

export async function resolveJidAsync(jid, sock, participants = []) {
  const clean = cleanJid(jid);
  if (!clean || !isLidJid(clean)) return clean;
  const fromMeta = resolveLidFromParticipants(clean, participants);
  if (fromMeta) return fromMeta;
  const cached = findJidByLid(clean);
  if (cached) return cached;
  const viaSock = await resolveViaSignal(sock, clean);
  if (viaSock) return viaSock;
  return clean;
}

export function resolveActionJid(jid) {
  const clean = cleanJid(jid);
  if (!clean) return '';
  if (!isLidJid(clean)) return clean;
  return findJidByLid(clean) || clean;
}

export function collectBotIdentityTokens(sock, opts = {}) {
  const tokens = new Set();
  const add = (raw) => {
    if (!raw) return;
    const jid = cleanJid(raw);
    if (!jid) return;
    tokens.add(jid);
    const num = jidToNumber(jid);
    if (num) tokens.add(num);
    try {
      const best = resolveActionJid(jid);
      if (best) {
        tokens.add(best);
        const bn = jidToNumber(best);
        if (bn) tokens.add(bn);
      }
    } catch (e) {
      logError('debug', 'collectBotIdentityTokens', e, { jid });
    }
  };
  const me = sock?.user;
  add(me?.id);
  add(me?.lid);
  add(me?.phoneNumber);
  if (opts?.subBotNumber) {
    const n = String(opts.subBotNumber).replace(/\D/g, '');
    if (n) {
      tokens.add(n);
      add(`${n}@s.whatsapp.net`);
    }
  }
  const meta = opts?.groupMeta;
  if (meta?.participants?.length) {
    for (const p of meta.participants) {
      const id = cleanJid(p.id);
      const pn = cleanJid(p.phoneNumber ?? '');
      const idNum = jidToNumber(id);
      const pnNum = jidToNumber(pn);
      const hit =
        (id && tokens.has(id)) ||
        (pn && tokens.has(pn)) ||
        (idNum && tokens.has(idNum)) ||
        (pnNum && tokens.has(pnNum));
      if (hit) {
        add(id);
        add(pn);
      }
    }
  }
  return tokens;
}

export function preferredBotJid(sock, groupMeta, subBotNumber) {
  const me = sock?.user;
  const pn = cleanJid(me?.phoneNumber ?? '');
  if (pn && isPhoneJid(pn)) return pn;
  const id = cleanJid(me?.id ?? '');
  if (id && isPhoneJid(id)) return id;
  if (subBotNumber) {
    const n = String(subBotNumber).replace(/\D/g, '');
    if (n) return `${n}@s.whatsapp.net`;
  }
  const tokens = collectBotIdentityTokens(sock, { subBotNumber, groupMeta });
  for (const t of tokens) {
    if (String(t).includes('@') && isPhoneJid(t)) return t;
  }
  if (groupMeta?.participants?.length) {
    const lid = cleanJid(me?.lid || (id.endsWith('@lid') ? id : ''));
    if (lid) {
      const hit = groupMeta.participants.find((p) => {
        const pid = cleanJid(p.id);
        const ppn = cleanJid(p.phoneNumber ?? '');
        return pid === lid || ppn === lid;
      });
      const hitPn = cleanJid(hit?.phoneNumber ?? '');
      if (hitPn && isPhoneJid(hitPn)) return hitPn;
    }
  }
  return id || pn || '';
}

export function isConnOnline(conn) {
  if (!conn) return false;
  if (typeof conn.__online === 'boolean') return conn.__online;
  try {
    return Boolean(conn.ws?.isOpen ?? conn.ws?.readyState === 1);
  } catch (e) {
    logError('debug', 'isConnOnline', e);
    return false;
  }
}

export function isConfiguredBotOnline(primary) {
  if (!primary) return true;
  const p = cleanJid(primary);
  if (!p) return true;
  const num = jidToNumber(p);
  const list = [globalThis.sock, ...(Array.isArray(globalThis.conns) ? globalThis.conns : [])];
  for (const conn of list) {
    if (!isConnOnline(conn)) continue;
    const jid = cleanJid(botJidFromSock(conn));
    if (jid === p || jidToNumber(jid) === num) return true;
  }
  return false;
}

export function isThisPrimaryBot(primary, sock, opts = {}) {
  if (!primary) return true;
  const tokens = collectBotIdentityTokens(sock, opts);
  const p = cleanJid(primary);
  if (!p) return true;
  if (tokens.has(p) || tokens.has(jidToNumber(p))) return true;
  try {
    const best = resolveActionJid(p);
    if (best && (tokens.has(best) || tokens.has(jidToNumber(best)))) return true;
  } catch (e) {
    logError('debug', 'isThisPrimaryBot', e, { primary });
  }
  return false;
}

export async function resolveGroupParticipantId(sock, groupJid, target, participants = []) {
  const best = resolveActionJid(target);
  const list =
    participants?.length
      ? participants
      : await sock.groupMetadata(groupJid).then((m) => m.participants || []).catch(() => []);
  const tNum = jidToNumber(best);
  const hit = list.find((p) => {
    const id = cleanJid(p.id);
    const pn = cleanJid(p.phoneNumber ?? '');
    return (
      id === best ||
      id === target ||
      pn === best ||
      pn === target ||
      jidToNumber(id) === tNum ||
      jidToNumber(pn) === tNum
    );
  });
  if (!hit) return best;
  const id = cleanJid(hit.id);
  const pn = cleanJid(hit.phoneNumber ?? '');
  if (isLidJid(id) && pn && isPhoneJid(pn)) {
    linkLid(id, pn);
    return id;
  }
  if (pn && isPhoneJid(pn) && isLidJid(best)) linkLid(best, pn);
  return hit.id;
}
