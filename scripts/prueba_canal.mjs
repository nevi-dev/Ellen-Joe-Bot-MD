import db from '../src/db/client.js';
db.initDB();
db.migrateExtraColumns();

const { attachChannelContext } = await import('../src/connection/channelCtx.js?x=1');

const sock = { user: { id: '18096758983@s.whatsapp.net' } };
const sends = [];
sock.sendMessage = async (c, p) => { sends.push(p); return { key: { id: '1' } }; };

attachChannelContext(sock);

await sock.sendMessage('123@g.us', { text: 'hola' });
await sock.sendMessage('123@g.us', { audio: { url: 'https://x/y.mp3' }, mimetype: 'audio/mpeg', ptt: true });
await sock.sendMessage('123@g.us', { image: { url: 'https://x/i.jpg' }, caption: 'c' });
await sock.sendMessage('123@g.us', { react: { text: '🦈', key: { id: 'k' } } });
await sock.sendMessage('123@g.us', { delete: { id: 'k' } });
await sock.sendMessage('123@g.us', { text: 'con su propio ctx', contextInfo: { mentionedJid: ['1@s.whatsapp.net'] } });

console.log(JSON.stringify(sends, null, 1).slice(0, 2200));
process.exit(0);
