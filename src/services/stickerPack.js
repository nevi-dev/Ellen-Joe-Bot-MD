import fs from 'node:fs/promises';
import {
  MEDIA_HKDF_KEY_MAPPING,
  MEDIA_PATH_MAP,
  encryptedStream,
  generateMessageIDV2,
  generateWAMessageFromContent,
  proto,
  sha256,
  unixTimestampSeconds,
} from 'baileys';
import { isAnimatedWebp } from '#utils/webp.js';

function ensureStickerPackMedia() {
  if (!MEDIA_PATH_MAP['sticker-pack']) {
    MEDIA_PATH_MAP['sticker-pack'] = '/mms/sticker-pack';
    MEDIA_PATH_MAP['thumbnail-sticker-pack'] = '/mms/thumbnail-sticker-pack';
  }
  if (!MEDIA_HKDF_KEY_MAPPING['sticker-pack']) {
    MEDIA_HKDF_KEY_MAPPING['sticker-pack'] = 'Sticker Pack';
    MEDIA_HKDF_KEY_MAPPING['thumbnail-sticker-pack'] = 'Sticker Pack Thumbnail';
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function buildZip(files) {
  const { time, date } = dosDateTime();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const data = file.data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, name, data);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(0, 10);
    entry.writeUInt16LE(time, 12);
    entry.writeUInt16LE(date, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([entry, name]));
    offset += local.length + name.length + data.length;
  }

  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, eocd]);
}

function isWebp(buf) {
  return (
    Buffer.isBuffer(buf) &&
    buf.length >= 12 &&
    buf.toString('latin1', 0, 4) === 'RIFF' &&
    buf.toString('latin1', 8, 12) === 'WEBP'
  );
}

async function uploadEncrypted(sock, buffer, mediaType) {
  const encrypted = await encryptedStream(buffer, mediaType, {
    logger: sock.logger,
    saveOriginalFileIfRequired: false,
  });
  try {
    const result = await sock.waUploadToServer(encrypted.encFilePath, {
      fileEncSha256B64: encrypted.fileEncSha256.toString('base64'),
      mediaType,
    });
    return { ...encrypted, directPath: result.directPath };
  } finally {
    await fs.unlink(encrypted.encFilePath).catch(() => {});
  }
}

async function buildThumbnail(cover) {
  try {
    const { default: sharp } = await import('sharp');
    return await sharp(cover).resize(252, 252, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();
  } catch {
    return null;
  }
}

export async function sendStickerPack(
  sock,
  jid,
  { name, publisher, description = '', cover, stickers },
) {
  if (typeof sock?.relayMessage !== 'function') throw new Error('socket sin relayMessage');
  if (typeof sock?.waUploadToServer !== 'function') throw new Error('socket sin waUploadToServer');
  const list = (Array.isArray(stickers) ? stickers : []).filter(isWebp);
  const traySource = isWebp(cover) ? cover : list[0];
  if (!list.length || !traySource) throw new Error('pack sin stickers webp válidos');

  ensureStickerPackMedia();

  const packId = generateMessageIDV2();
  const zipFiles = [];
  const stickerMeta = list.map((buf, index) => {
    const fileName = `${String(index).padStart(2, '0')}_${encodeURIComponent(
      `${sha256(buf).toString('base64')}.webp`,
    )}`;
    zipFiles.push({ name: fileName, data: buf });
    return {
      fileName,
      mimetype: 'image/webp',
      isAnimated: isAnimatedWebp(buf),
      emojis: ['🦈'],
      accessibilityLabel: '',
    };
  });

  const trayIconFileName = `${packId}.webp`;
  zipFiles.push({ name: trayIconFileName, data: traySource });
  const zipBuf = buildZip(zipFiles);

  const packUpload = await uploadEncrypted(sock, zipBuf, 'sticker-pack');
  const protoObj = {
    name,
    publisher,
    packDescription: description,
    stickerPackId: packId,
    stickerPackOrigin: proto.Message.StickerPackMessage.StickerPackOrigin.USER_CREATED,
    stickerPackSize: zipBuf.length,
    stickers: stickerMeta,
    fileSha256: packUpload.fileSha256,
    fileEncSha256: packUpload.fileEncSha256,
    mediaKey: packUpload.mediaKey,
    directPath: packUpload.directPath,
    fileLength: packUpload.fileLength,
    mediaKeyTimestamp: unixTimestampSeconds(),
    trayIconFileName,
  };

  const thumbBuf = await buildThumbnail(traySource);
  if (thumbBuf) {
    try {
      const thumbUpload = await uploadEncrypted(sock, thumbBuf, 'thumbnail-sticker-pack');
      Object.assign(protoObj, {
        thumbnailDirectPath: thumbUpload.directPath,
        thumbnailSha256: thumbUpload.fileSha256,
        thumbnailEncSha256: thumbUpload.fileEncSha256,
        thumbnailHeight: 252,
        thumbnailWidth: 252,
        imageDataHash: sha256(thumbBuf).toString('base64'),
      });
    } catch {
    }
  }

  const content = proto.Message.create({
    stickerPackMessage: proto.Message.StickerPackMessage.fromObject(protoObj),
  });
  const fullMsg = generateWAMessageFromContent(jid, content, {
    timestamp: new Date(),
    userJid: sock.user?.id,
    messageId: generateMessageIDV2(sock.user?.id),
    logger: sock.logger,
  });
  await sock.relayMessage(jid, fullMsg.message, { messageId: fullMsg.key.id });
  return fullMsg;
}

export { buildZip };
