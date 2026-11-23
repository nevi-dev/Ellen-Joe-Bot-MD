export function pickMediaUrl(data) {
  if (!data || typeof data !== 'object') return undefined;
  if (typeof data.url === 'string') return data.url;
  if (typeof data.download === 'string') return data.download;
  if (typeof data.audio === 'string') return data.audio;
  if (typeof data.video === 'string') return data.video;
  if (typeof data.dl === 'string') return data.dl;
  if (Array.isArray(data.dl) && data.dl[0]) return data.dl[0];
  if (Array.isArray(data.urls) && data.urls[0]) return data.urls[0];
  if (Array.isArray(data.cdn) && data.cdn[0]?.url) return data.cdn[0].url;
  if (data.cdn?.url) return data.cdn.url;
  if (data.result?.url) return data.result.url;
  if (data.data) return pickMediaUrl(data.data);
  return undefined;
}
