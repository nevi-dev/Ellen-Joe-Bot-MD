const metaCache = new Map();
const TTL_MS = 300_000;
const MAX = 400;

export async function getGroupMeta(sock, jid) {
  if (!jid) return null;
  const cached = metaCache.get(jid);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data;
  try {
    const data = await sock.groupMetadata(jid);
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
  if (jid) metaCache.delete(jid);
  else metaCache.clear();
}
