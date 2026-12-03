import crypto from 'node:crypto';

const HKDF_LABEL = {
  audio: 'Audio',
  document: 'Document',
  image: 'Image',
  sticker: 'Sticker',
  video: 'Video',
};

const TYPE_FALLBACKS = {
  sticker: ['sticker', 'image', 'audio', 'video', 'document'],
  audio: ['audio', 'sticker', 'image', 'video', 'document'],
  image: ['image', 'sticker', 'audio', 'video', 'document'],
  video: ['video', 'image', 'sticker', 'audio', 'document'],
  document: ['document', 'image', 'sticker', 'audio', 'video'],
};

function unwrapContainer(message) {
  let current = message;
  for (let i = 0; i < 6 && current; i++) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.viewOnceMessageV2Extension?.message ||
      current.documentWithCaptionMessage?.message ||
      current.editedMessage?.message;
    if (!next) break;
    current = next;
  }
  return current;
}

function pickMediaNode(message) {
  const m = unwrapContainer(message);
  if (!m) return null;
  if (m.imageMessage) return { type: 'image', node: m.imageMessage };
  if (m.videoMessage) return { type: 'video', node: m.videoMessage };
  if (m.audioMessage) return { type: 'audio', node: m.audioMessage };
  if (m.stickerMessage) return { type: 'sticker', node: m.stickerMessage };
  if (m.documentMessage) return { type: 'document', node: m.documentMessage };
  return null;
}

export function getQuotedOrOwnMessage(msg) {
  if (msg.quoted?.message) return { message: msg.quoted.message };
  return { message: msg.message };
}

function toBuffer(value) {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (typeof value === 'string') {
    const clean = value.replace(/^data:.*?;base64,/, '');
    const decoded = Buffer.from(clean, 'base64');
    if (decoded.length) return decoded;
    return Buffer.from(value, 'utf8');
  }
  return null;
}

function mediaKeys(mediaKey, type) {
  const expanded = Buffer.from(
    crypto.hkdfSync('sha256', mediaKey, Buffer.alloc(0), `WhatsApp ${HKDF_LABEL[type]} Keys`, 112),
  );
  return {
    iv: expanded.subarray(0, 16),
    cipherKey: expanded.subarray(16, 48),
    macKey: expanded.subarray(48, 80),
  };
}

function decryptMedia(enc, mediaKey, type) {
  if (enc.length < 11) throw new Error('media vacía');
  const { iv, cipherKey, macKey } = mediaKeys(mediaKey, type);
  const body = enc.subarray(0, enc.length - 10);
  const mac = enc.subarray(enc.length - 10);
  const macBody = crypto.createHmac('sha256', macKey).update(body).digest().subarray(0, 10);
  const macIvBody = crypto
    .createHmac('sha256', macKey)
    .update(iv)
    .update(body)
    .digest()
    .subarray(0, 10);
  if (!mac.equals(macBody) && !mac.equals(macIvBody)) throw new Error('MAC inválido');
  const decipher = crypto.createDecipheriv('aes-256-cbc', cipherKey, iv);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}

function mediaUrl(node) {
  const url = typeof node?.url === 'string' ? node.url : '';
  if (!url || !/^https?:\/\/\S+/i.test(url)) {
    if (node?.directPath) return `https://media.facebook.com/${node.directPath}`;
    return null;
  }
  return url;
}

async function fetchEncrypted(node) {
  const url = mediaUrl(node);
  if (!url) throw new Error('sin URL de media');
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`descarga ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function downloadMediaNode(node, preferredType = 'document') {
  const mediaKey = toBuffer(node?.mediaKey);
  if (!mediaKey || mediaKey.length !== 32) throw new Error('mediaKey inválido');
  const enc = await fetchEncrypted(node);
  const expectedSha = toBuffer(node?.fileSha256);
  const types = TYPE_FALLBACKS[preferredType] || [
    preferredType,
    'image',
    'sticker',
    'audio',
    'video',
    'document',
  ].filter(Boolean);
  const errors = [];
  for (const type of types) {
    try {
      const buffer = decryptMedia(enc, mediaKey, type);
      if (expectedSha?.length === 32) {
        const actual = crypto.createHash('sha256').update(buffer).digest();
        if (!actual.equals(expectedSha)) throw new Error('sha256 no coincide');
      }
      return buffer;
    } catch (e) {
      errors.push(`${type}: ${e.message}`);
    }
  }
  throw new Error(`no se pudo descifrar (${errors.join('; ')})`);
}

export async function downloadQuotedOrOwnMedia(msg) {
  const target = getQuotedOrOwnMessage(msg);
  const info = pickMediaNode(target.message);
  if (!info) return null;
  const buffer = await downloadMediaNode(info.node, info.type);
  const mime =
    info.node.mimetype ||
    (info.type === 'image'
      ? 'image/jpeg'
      : info.type === 'video'
        ? 'video/mp4'
        : info.type === 'audio'
          ? 'audio/ogg'
          : info.type === 'sticker'
            ? 'image/webp'
            : 'application/octet-stream');
  return { buffer, mime, type: info.type, node: info.node };
}

export { pickMediaNode };
