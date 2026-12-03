import { fileTypeFromBuffer } from 'file-type';

export default {
  command: ['get', 'fetch'],
  category: 'utils',
  description: 'GET de una URL.',
  run: async ({ msg, sock, usedPrefix, command, args }) => {
    const url = args[0];
    if (!url || !/^https?:\/\//i.test(url)) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url>*`);
    try {
      const res = await fetch(url, { redirect: 'follow' });
      const ctype = res.headers.get('content-type') || '';
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 80 * 1024 * 1024) return msg.reply('🦈 Archivo demasiado grande.');
      if (/text|json|xml|javascript/i.test(ctype)) {
        const text = buf.toString('utf8').slice(0, 60000);
        return msg.reply(text || '🦈 Vacío.');
      }
      const ft = await fileTypeFromBuffer(buf).catch(() => null);
      const mime = ft?.mime || ctype || 'application/octet-stream';
      if (/^image\//i.test(mime)) return sock.sendMessage(msg.chat, { image: buf, caption: url });
      if (/^video\//i.test(mime)) return sock.sendMessage(msg.chat, { video: buf, caption: url });
      if (/^audio\//i.test(mime)) return sock.sendMessage(msg.chat, { audio: buf, mimetype: mime });
      const name = url.split('/').pop()?.split('?')[0] || `file.${ft?.ext || 'bin'}`;
      await sock.sendMessage(msg.chat, { document: buf, mimetype: mime, fileName: name, caption: url });
    } catch (e) {
      await msg.reply(`🦈 Error get: ${e.message}`);
    }
  },
};
