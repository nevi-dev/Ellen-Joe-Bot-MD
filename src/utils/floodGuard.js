const hits = new Map();

export function registerFloodHit(chatId, userId, limit = 6, windowMs = 8000) {
  const key = `${chatId}:${userId}`;
  const now = Date.now();
  const prev = hits.get(key) || [];
  const fresh = prev.filter((t) => now - t < windowMs);
  fresh.push(now);
  hits.set(key, fresh);
  return fresh.length > limit;
}

export function clearFloodHits(chatId, userId) {
  hits.delete(`${chatId}:${userId}`);
}

const sweepId = setInterval(() => {
  const now = Date.now();
  for (const [key, arr] of hits) {
    const fresh = arr.filter((t) => now - t < 60000);
    if (fresh.length) hits.set(key, fresh);
    else hits.delete(key);
  }
}, 60000);
if (typeof sweepId.unref === 'function') sweepId.unref();
