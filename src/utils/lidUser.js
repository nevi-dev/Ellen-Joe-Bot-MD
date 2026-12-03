import db from '#db';
import { jidToNumber, cleanJid, isLidJid, isPhoneJid } from '#utils/jid.js';
import { logError } from '#utils/errorLog.js';

const COUNTRY_BY_PREFIX = new Map([
  ['52', 'MX'],
  ['54', 'AR'],
  ['55', 'BR'],
  ['56', 'CL'],
  ['57', 'CO'],
  ['58', 'VE'],
  ['591', 'BO'],
  ['592', 'GY'],
  ['593', 'EC'],
  ['594', 'GF'],
  ['595', 'PY'],
  ['596', 'MQ'],
  ['597', 'SR'],
  ['598', 'UY'],
  ['599', 'CW'],
  ['12', 'US'],
  ['1809', 'DO'],
  ['1829', 'DO'],
  ['1849', 'DO'],
  ['1787', 'PR'],
  ['1939', 'PR'],
  ['1', 'US'],
]);

export function countryCodeFromNumber(num) {
  if (!num) return 'XX';
  let n = String(num).replace(/\D/g, '');
  if (!n) return 'XX';
  for (const len of [4, 3, 2, 1]) {
    const pref = n.slice(0, len);
    if (COUNTRY_BY_PREFIX.has(pref)) return COUNTRY_BY_PREFIX.get(pref);
  }
  return 'XX';
}

export function countryCodeFromJid(jid) {
  const clean = cleanJid(jid || '');
  if (isLidJid(clean)) return 'XX';
  const num = jidToNumber(clean);
  return countryCodeFromNumber(num);
}


export function stableUserIdFromIdentity(jid) {
  const clean = cleanJid(jid || '');
  if (!clean) return '';
  const cc = countryCodeFromJid(jid);
  const num = jidToNumber(clean);
  if (!num) return '';
  const hash = hashUserId(num);
  return `USER-${hash}-${cc}`;
}

function hashUserId(num) {
  let h = 0;
  for (let i = 0; i < num.length; i++) {
    h = ((h << 5) - h) + num.charCodeAt(i);
    h = h & 0xffffffff;
  }
  h ^= num.length * 0x9e3779b1;
  h = (h >>> 0) % 1_000_000;
  return String(h).padStart(6, '0');
}

export function parseInternalUserId(identity) {
  if (!identity) return null;
  const s = String(identity);
  const m = s.match(/^@?USER-(\d{6})-([A-Z]{2})(\.lid)?$/i);
  if (!m) return null;
  return {
    id: `USER-${m[1]}-${m[2].toUpperCase()}`,
    numeric: m[1],
    country: m[2].toUpperCase(),
    hasLidSuffix: !!m[3],
  };
}


export function mentionTargetForIdentity(identity, options = {}) {
  if (!identity) return '';
  const clean = cleanJid(identity);
  if (!clean) return '';

  if (isPhoneJid(clean)) {
    const num = jidToNumber(clean);
    return num ? `@${num}` : '';
  }

  if (isLidJid(clean)) {
    const num = jidToNumber(clean);
    return num ? `@${num}` : '';
  }

  return '';
}


export function resolveUserIdentityForSender(sock, senderJid, participants = [], groupMeta = null) {
  if (!senderJid) return { userId: null, realJid: null, lid: null };

  const clean = cleanJid(senderJid);

  if (isPhoneJid(clean)) {
    const userId = stableUserIdFromIdentity(clean);
    return { userId, realJid: clean, lid: null };
  }

  if (isLidJid(clean)) {
    const cached = lidToJidCache.get(clean);
    if (cached && Date.now() - cached.at < LID_CACHE_TTL) {
      if (cached.jid && isPhoneJid(cached.jid)) {
        return {
          userId: stableUserIdFromIdentity(cached.jid),
          realJid: cached.jid,
          lid: clean,
        };
      }
    }

    const dbJid = db.findJidByLid(clean);
    if (dbJid && isPhoneJid(dbJid)) {
      lidToJidCache.set(clean, { jid: dbJid, at: Date.now() });
      return {
        userId: stableUserIdFromIdentity(dbJid),
        realJid: dbJid,
        lid: clean,
      };
    }

    if (participants && participants.length) {
      for (const p of participants) {
        const pLid = p.lid ? cleanJid(p.lid) : null;
        const pPhone = p.phoneNumber ? cleanJid(p.phoneNumber) : null;
        if (pLid && pLid === clean && pPhone && isPhoneJid(pPhone)) {
          db.linkLid(clean, pPhone);
          lidToJidCache.set(clean, { jid: pPhone, at: Date.now() });
          return {
            userId: stableUserIdFromIdentity(pPhone),
            realJid: pPhone,
            lid: clean,
          };
        }
      }
    }

    const userId = stableUserIdFromIdentity(clean);
    return { userId, realJid: null, lid: clean };
  }

  const userId = stableUserIdFromIdentity(clean);
  return { userId, realJid: clean, lid: null };
}

const LID_CACHE_TTL = 60_000;
const lidToJidCache = new Map();

function invalidateLidCache(lid) {
  const c = cleanJid(lid || '');
  if (c) lidToJidCache.delete(c);
}

function clearLidCache() {
  lidToJidCache.clear();
}

export function unifyUserLidToRealJid(lidJid, realJid) {
  if (!lidJid || !realJid) return;
  if (!isLidJid(lidJid) || !isPhoneJid(realJid)) return;
  const lidClean = cleanJid(lidJid);
  const realClean = cleanJid(realJid);
  if (lidClean === realClean) return;

  const lidUserId = stableUserIdFromIdentity(lidClean);
  const realUserId = stableUserIdFromIdentity(realClean);
  if (!lidUserId || !realUserId) return;

  const lidUser = db.getUser(lidUserId);
  const realUser = db.getUser(realUserId);

  if (!lidUser || !realUser) return;

  const lidIsFresh = !lidUser.name && lidUser.exp === 0 && lidUser.level === 0 && lidUser.usedcommands === 0;
  const realIsFresh = !realUser.name && realUser.exp === 0 && realUser.level === 0 && realUser.usedcommands === 0;

  if (!lidIsFresh && realIsFresh) {
    db.patchUser(realUserId, {
      name: lidUser.name || realUser.name,
      exp: lidUser.exp || 0,
      level: lidUser.level || 0,
      usedcommands: lidUser.usedcommands || 0,
      pasatiempo: lidUser.pasatiempo,
      description: lidUser.description,
      marry: lidUser.marry,
      genre: lidUser.genre,
      birth: lidUser.birth,
      streak: lidUser.streak,
      lastDailyGlobal: lidUser.lastDailyGlobal,
      claimMessage: lidUser.claimMessage,
      favourite: lidUser.favourite,
      metadatos: lidUser.metadatos,
    });
    db.setUser(lidUserId, 'metadatos', JSON.stringify({ mergedTo: realUserId, at: Date.now() }));
    db.cacheDel(`u:${lidUserId}`);
    db.cacheDel(`u:${realUserId}`);
  }

  db.linkLid(lidClean, realClean);
  invalidateLidCache(lidClean);
}

export function mentionToSend(target, groupParticipants = []) {
  if (!target) return '';
  if (String(target).endsWith('@lid')) {
    const num = String(target).replace(/@lid$/, '');
    const digits = num.replace(/\D/g, '');
    return digits ? `@${digits}` : '';
  }
  const clean = cleanJid(target);
  if (!clean) return '';

  if (isLidJid(clean)) {
    const num = jidToNumber(clean);
    return num ? `@${num}` : '';
  }

  if (isPhoneJid(clean)) {
    const num = jidToNumber(clean);
    if (num) {
      if (groupParticipants && groupParticipants.length) {
        const hit = groupParticipants.find((p) => {
          const pn = p.phoneNumber ? cleanJid(p.phoneNumber) : null;
          const n = jidToNumber(pn || '');
          return n === num;
        });
        if (hit) return `@${num}`;
      }
      return `@${num}`;
    }
    return '';
  }

  const parsed = parseInternalUserId(clean);
  if (!parsed) return '';

  const lid = db.findLidByJid(clean);
  if (lid && isLidJid(lid)) {
    const lidNum = jidToNumber(lid);
    if (lidNum) return `@${lidNum}`;
  }

  const jid = db.findJidByLid(clean);
  if (jid && isPhoneJid(jid)) {
    const num = jidToNumber(jid);
    return num ? `@${num}` : '';
  }

  return '';
}

export { lidToJidCache, invalidateLidCache, clearLidCache };
export default {
  resolveUserIdentityForSender,
  mentionToSend,
  invalidateLidCache,
  clearLidCache,
  lidToJidCache,
  stableUserIdFromIdentity,
  parseInternalUserId,
  countryCodeFromJid,
  unifyUserLidToRealJid,
};
