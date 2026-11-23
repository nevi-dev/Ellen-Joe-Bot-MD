import { downloadQuotedOrOwnMedia, pickMediaNode, getQuotedOrOwnMessage } from '#services/downloadMedia.js';

export default {
  command: ['read', 'r', 'readviewonce', 'revelar', 'ver'],
  category: 'utils',
  description: 'Revelar view-once.',
  run: async ({ msg, sock, usedPrefix, command }) => {
    const target = getQuotedOrOwnMessage(msg);
    const info = pickMediaNode(target.message);
    if (!info) return msg.reply(`🦈 Responde a un *view once* con *${usedPrefix}${command}*`);
    try {
      const media = await downloadQuotedOrOwnMedia(msg);
      if (!media?.buffer) return msg.reply('🦈 No pude descargar el media.');
      const caption = `🦈 Revelado por @${msg.senderNum}`;
      const mentions = [msg.sender];
      if (media.type === 'image') {
        await sock.sendMessage(msg.chat, { image: media.buffer, caption, mentions });
      } else if (media.type === 'video') {
        await sock.sendMessage(msg.chat, { video: media.buffer, caption, mentions });
      } else if (media.type === 'audio') {
        await sock.sendMessage(msg.chat, { audio: media.buffer, mimetype: media.mime || 'audio/ogg', ptt: true });
      } else {
        await sock.sendMessage(msg.chat, { sticker: media.buffer });
      }
    } catch (e) {
      await msg.reply(`🦈 Error read: ${e.message}`);
    }
  },
};
