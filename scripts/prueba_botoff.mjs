import assert from 'node:assert/strict';
import db from '../src/db/client.js';

db.initDB();
db.migrateExtraColumns();

const CHAT = '120363000000000099@g.us';
const MAIN = '573001112233@s.whatsapp.net';
const SUB = '573004445566@s.whatsapp.net';

const { isBotOffInChat } = await import('../src/bus/handler.js');
const botCmd = (await import('../commands/group/bot.js')).default;

db.getChat(CHAT);
db.setChat(CHAT, 'offBots', '[]');
db.setChat(CHAT, 'isBanned', 0);

const recientes = [];
const msg = { chat: CHAT, reply: async (t) => recientes.push(String(t)) };

// 1) Sub se apaga: el principal NO se apaga.
await botCmd.run({ msg, usedPrefix: '.', command: 'botoff', args: [], botJid: SUB });
assert.equal(db.isBotOff(CHAT, SUB), true, 'el sub debe quedar apagado');
assert.equal(db.isBotOff(CHAT, MAIN), false, 'el principal no debe apagarse');
let chat = db.getChat(CHAT);
assert.equal(isBotOffInChat(chat, CHAT, SUB), true);
assert.equal(isBotOffInChat(chat, CHAT, MAIN), false);

// 2) Principal se apaga: el sub sigue encendido (viceversa).
await botCmd.run({ msg, usedPrefix: '.', command: 'botoff', args: [], botJid: MAIN });
chat = db.getChat(CHAT);
assert.equal(isBotOffInChat(chat, CHAT, MAIN), true);
await botCmd.run({ msg, usedPrefix: '.', command: 'boton', args: [], botJid: MAIN });
chat = db.getChat(CHAT);
assert.equal(isBotOffInChat(chat, CHAT, MAIN), false, 'el principal debe encender');
assert.equal(isBotOffInChat(chat, CHAT, SUB), true, 'el sub debe seguir apagado');

// 3) Encender el sub no toca a nadie más.
await botCmd.run({ msg, usedPrefix: '.', command: 'boton', args: [], botJid: SUB });
chat = db.getChat(CHAT);
assert.equal(isBotOffInChat(chat, CHAT, SUB), false);

// 4) Apagar al primario libera el grupo para los demás bots.
db.setChat(CHAT, 'primaryBot', SUB);
db.setBotOff(CHAT, SUB, false);
await botCmd.run({ msg, usedPrefix: '.', command: 'botoff', args: [], botJid: SUB });
assert.equal(db.getChat(CHAT).primaryBot, null, 'el primario apagado debe liberarse');
assert.equal(isBotOffInChat(db.getChat(CHAT), CHAT, MAIN), false);
await botCmd.run({ msg, usedPrefix: '.', command: 'boton', args: [], botJid: SUB });

// 5) Bot sin estado apagado responde normal.
assert.equal(isBotOffInChat(chat, CHAT, '573009998877@s.whatsapp.net'), false);

// 6) Persistencia: el estado se lee desde SQLite, no solo del cache.
db.setBotOff(CHAT, SUB, true);
const raw = db.getDb().prepare('SELECT offBots FROM chats WHERE id = ?').get(CHAT);
assert.match(String(raw.offBots), /573004445566/, 'offBots debe persistir en la tabla chats');
db.setBotOff(CHAT, SUB, false);

// limpiar el chat de prueba
db.getDb().prepare('DELETE FROM chats WHERE id = ?').run(CHAT);

console.log('OK · bot off es por bot (sub y principal independientes)');
console.log('Respuestas de ejemplo:');
for (const r of recientes.slice(-2)) console.log(' ·', r.split('\n')[0]);
