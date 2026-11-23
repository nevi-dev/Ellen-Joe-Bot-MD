import { CDN } from '#config';

export async function uploadBuffer(buffer, opts = {}) {
  const filename = opts.filename || `ellen-${Date.now()}.bin`;
  const mime = opts.mime || 'application/octet-stream';
  const form = new FormData();
  const blob = new Blob([Buffer.from(buffer)], { type: mime });
  form.append('file', blob, filename);
  form.append('expiration', opts.expiration ?? CDN.defaultExpiration);
  if (opts.customName) form.append('custom_name', opts.customName);

  const res = await fetch(CDN.uploadUrl, {
    method: 'POST',
    headers: { 'x-api-key': CDN.apiKey },
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(String(json.error || json.message || `CDN ${res.status}`));
  }
  const name = json.name || json.filename || opts.customName || filename;
  const url = json.url || json.link || `${CDN.viewBase}${name}`;
  return { url, name, raw: json };
}

export async function uploadFromUrl(remoteUrl, opts = {}) {
  const res = await fetch(remoteUrl);
  if (!res.ok) throw new Error(`CDN download ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const mime = opts.mime || res.headers.get('content-type') || undefined;
  return uploadBuffer(buf, { ...opts, mime });
}

export async function uploadToCdn(buffer, opts = {}) {
  try {
    const r = await uploadBuffer(buffer, opts);
    return { ok: true, url: r.url, name: r.name, raw: r.raw };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
}
