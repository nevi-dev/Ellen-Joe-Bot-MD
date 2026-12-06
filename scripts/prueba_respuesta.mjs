import db from '../src/db/client.js';

db.initDB();
db.migrateExtraColumns();

const { loadCommands } = await import('../src/registry/loader.js');
const { createMessageHandler } = await import('../src/bus/handler.js');
await loadCommands();

const MAIN = '584222016211@s.whatsapp.net';
const enviados = [];
const sock = {
  user: { id: '584222016211:40@s.whatsapp.net', phoneNumber: '584222016211' },
  __online: true,
  sendMessage: async (chat, payload, opts) => {
    enviados.push({ chat, payload, opts });
    return { key: { id: 'FAKE' } };
  },
};

const antes = db.getSettings(MAIN).commandsejecut || 0;
const handle = createMessageHandler(sock, { isSubBot: false });

const raw = {
  key: { remoteJid: MAIN, fromMe: true, id: 'PRUEBA' + Date.now() },
  message: { conversation: '.ping' },
  messageTimestamp: Math.floor(Date.now() / 1000),
  pushName: 'nevi',
};

await handle([raw]);
await new Promise((r) => setTimeout(r, 3000));

console.log('respuestas capturadas:', enviados.length);
for (const e of enviados) console.log('→', e.chat, JSON.stringify(e.payload).slice(0, 200));

const despues = db.getSettings(MAIN).commandsejecut || 0;
console.log('commandsejecut:', antes, '->', despues);
db.setSettings(MAIN, 'commandsejecut', antes);
process.exit(enviados.length ? 0 : 1);
