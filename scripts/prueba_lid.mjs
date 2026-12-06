import db from '../src/db/client.js';
db.initDB();
db.migrateExtraColumns();

const { serializeMessage } = await import('../src/bus/serialize.js?x=1');
const { resolvePermissions } = await import('../src/bus/permissions.js?x=1');
const { resolveJidAsync } = await import('../src/utils/jid.js?x=1');

const sock = { user: { id: '18096758983:5@s.whatsapp.net', lid: '220200179895931@lid' } };

const raw = {
  key: {
    remoteJid: '120363999@g.us',
    fromMe: false,
    id: 'AAAA1',
    participant: '999999@lid',
  },
  pushName: 'Dioneibi',
  message: {
    conversation: 'hola bot, soy admin',
  },
};

const msg = serializeMessage(sock, raw);
console.log('sender crudo:', msg.sender, '| lid:', msg.senderLid);

const participants = [
  { id: '999999@lid', lid: '999999@lid', phoneNumber: '+18294868853', admin: 'admin' },
  { id: '18096758983@s.whatsapp.net', lid: '220200179895931@lid', admin: null },
];

const real = await resolveJidAsync(msg.sender, sock, participants);
console.log('resuelto via participantes:', real);
if (real && real.endsWith('@s.whatsapp.net')) db.linkLidUser(msg.sender, real);
msg.sender = real;
msg.senderNum = real.split('@')[0];

const perms = resolvePermissions({ sock, sender: msg.sender, isGroup: true, participants, settings: {} });
console.log('perms:', JSON.stringify({ isRowner: perms.isRowner, isOwner: perms.isOwner, isAdmin: perms.isAdmin, botAdmin: perms.botAdmin }));

console.log('--- resolver lid sin participantes (usa db) ---');
const again = await resolveJidAsync('999999@lid', sock, []);
console.log('via cache db:', again);

console.log('--- mencion a un @lid ---');
const { resolveActionJid } = await import('../src/utils/jid.js?x=1');
console.log('mencion resuelta:', resolveActionJid('999999@lid'));
process.exit(0);
