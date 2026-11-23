import { downloadContentFromMessage } from 'baileys';

function pickMediaNode(message) {
  if (!message) return null;
  const viewOnce =
    message.viewOnceMessage?.message ||
    message.viewOnceMessageV2?.message ||
    message.viewOnceMessageV2Extension?.message;
  const m = viewOnce || message;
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

export async function downloadQuotedOrOwnMedia(msg) {
  const target = getQuotedOrOwnMessage(msg);
  const info = pickMediaNode(target.message);
  if (!info) return null;
  const stream = await downloadContentFromMessage(info.node, info.type === 'sticker' ? 'sticker' : info.type);
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);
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
