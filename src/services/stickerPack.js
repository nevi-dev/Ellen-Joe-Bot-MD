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
} from '@whiskeysockets/baileys';
import { isAnimatedWebp } from '#utils/webp.js';

const MAX_PACK_STICKERS = 60;
const MAX_STICKER_BYTES = 1024 * 1024;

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

function ensureStickerPackMedia() {
  MEDIA_PATH_MAP['sticker-pack'] = '/mms/document';
  MEDIA_HKDF_KEY_MAPPING['sticker-pack'] = 'Sticker Pack';
}

function buildZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const data = file.data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

function isWebp(buf) {
  return (
    Buffer.isBuffer(buf) &&
    buf.length >= 12 &&
    buf.toString('latin1', 0, 4) === 'RIFF' &&
    buf.toString('latin1', 8, 12) === 'WEBP'
  );
}

async function resizeCover(buffer) {
  const { default: sharp } = await import('sharp');
  return sharp(buffer)
    .resize(96, 96, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer();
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

export async function sendStickerPack(sock, jid, { name, publisher, description = '', cover, stickers }) {
  if (typeof sock?.relayMessage !== 'function') throw new Error('socket sin relayMessage');
  if (typeof sock?.waUploadToServer !== 'function') throw new Error('socket sin waUploadToServer');

  const list = (Array.isArray(stickers) ? stickers : [])
    .filter((buf) => isWebp(buf) && buf.length <= MAX_STICKER_BYTES)
    .slice(0, MAX_PACK_STICKERS);
  const traySource = isWebp(cover) ? cover : list[0];
  if (!list.length || !traySource) throw new Error('pack sin stickers webp válidos');

  ensureStickerPackMedia();

  const packId = generateMessageIDV2();
  const zipFiles = [];
  const stickerMeta = list.map((buf) => {
    const fileName = `${sha256(buf).toString('base64').replace(/\//g, '-')}.webp`;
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
  zipFiles.push({ name: trayIconFileName, data: await resizeCover(traySource) });
  const zipBuf = buildZip(zipFiles);

  const upload = await uploadEncrypted(sock, zipBuf, 'sticker-pack');

  const content = proto.Message.create({
    stickerPackMessage: proto.Message.StickerPackMessage.fromObject({
      name,
      publisher,
      packDescription: description,
      stickerPackId: packId,
      stickerPackOrigin: proto.Message.StickerPackMessage.StickerPackOrigin.THIRD_PARTY,
      stickerPackSize: zipBuf.length,
      stickers: stickerMeta,
      fileSha256: upload.fileSha256,
      fileEncSha256: upload.fileEncSha256,
      mediaKey: upload.mediaKey,
      directPath: upload.directPath,
      fileLength: upload.fileLength,
      mediaKeyTimestamp: unixTimestampSeconds(),
      trayIconFileName,
    }),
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
