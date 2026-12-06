const metaCache = new Map();
const TTL_MS = 300_000;
const MAX = 400;
const META_TIMEOUT_MS = 12000;

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('groupMetadata timeout')), ms);
    }),
  ]);
}

const participantCache = new Map();
const PARTICIPANT_TTL = 60_000;

async function resolveParticipants(sock, jid, { fresh = false } = {}) {
  if (!jid) return [];
  const cached = participantCache.get(jid);
  if (!fresh && cached && Date.now() - cached.at < PARTICIPANT_TTL) return cached.list;
  try {
    if (fresh) {
      participantCache.delete(jid);
      metaCache.delete(jid);
    }
    // `refreshGroup` del fork salta su propia caché y la actualiza de paso.
    const ask = fresh && sock?.ellen?.refreshGroup ? sock.ellen.refreshGroup(jid) : sock.groupMetadata(jid);
    const meta = await withTimeout(ask, META_TIMEOUT_MS);
    const list = (meta?.participants || []).map((p) => ({
      id: p.id ? String(p.id) : '',
      lid: p.lid ? String(p.lid) : '',
      phoneNumber: p.phoneNumber ? String(p.phoneNumber) : '',
      admin: p.admin || null,
    }));
    if (participantCache.size >= 600) {
      const oldest = participantCache.keys().next().value;
      participantCache.delete(oldest);
    }
    participantCache.set(jid, { at: Date.now(), list });
    return list;
  } catch {
    const old = participantCache.get(jid);
    return old ? old.list : [];
  }
}

export async function getGroupMeta(sock, jid) {
  if (!jid) return null;
  const cached = metaCache.get(jid);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data;
  try {
    const data = await withTimeout(sock.groupMetadata(jid), META_TIMEOUT_MS);
    if (metaCache.size >= MAX) {
      const oldest = metaCache.keys().next().value;
      metaCache.delete(oldest);
    }
    metaCache.set(jid, { at: Date.now(), data });
    return data;
  } catch {
    return cached?.data || null;
  }
}

export function setGroupMeta(jid, data) {
  if (!jid || !data) return;
  metaCache.set(jid, { at: Date.now(), data });
}

export function invalidateGroupMeta(jid) {
  if (jid) {
    metaCache.delete(jid);
    participantCache.delete(jid);
  } else {
    metaCache.clear();
    participantCache.clear();
  }
}

export async function getGroupParticipants(sock, jid, opts = {}) {
  return resolveParticipants(sock, jid, opts);
}

export function invalidateGroupParticipants(jid) {
  if (jid) participantCache.delete(jid);
}
