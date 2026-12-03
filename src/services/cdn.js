import { CDN } from '#config';
import { logError } from '#utils/errorLog.js';

function httpsUrl(url) {
  return String(url || '').replace(/^http:\/\//i, 'https://');
}

async function requestUpload(buffer, opts, filename, mime) {
  const form = new FormData();
  const blob = new Blob([Buffer.from(buffer)], { type: mime });
  form.append('file', blob, filename);
  form.append('retention', opts.expiration ?? CDN.retention);
  if (opts.customName) form.append('custom_name', opts.customName);

  const res = await fetch(CDN.uploadUrl, {
    method: 'POST',
    headers: { 'x-api-key': CDN.apiKey },
    body: form,
    signal: AbortSignal.timeout(CDN.timeoutMs ?? 60000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(String(json.error || json.message || `CDN ${res.status}`));
  }

  const file = Array.isArray(json.files) ? json.files[0] : null;
  const url = file?.url || json.url || json.link;
  if (!url) throw new Error(String(json.error || json.message || 'CDN sin URL'));

  const name = file?.name || json.name || opts.customName || filename;
  return { url: httpsUrl(url), name, raw: json };
}

export async function uploadBuffer(buffer, opts = {}) {
  const filename = opts.filename || `ellen-${Date.now()}.bin`;
  const mime = opts.mime || 'application/octet-stream';
  try {
    return await requestUpload(buffer, opts, filename, mime);
  } catch (e) {
    logError('debug', 'cdn:upload', e, { filename });
    return await requestUpload(buffer, opts, filename, mime);
  }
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
