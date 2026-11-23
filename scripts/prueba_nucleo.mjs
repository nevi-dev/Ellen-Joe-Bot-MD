import db from '../src/db/client.js';
db.initDB();
db.migrateExtraColumns();

console.log('--- LID MAP ---');
db.linkLid('999999@lid', '18096758983@s.whatsapp.net');
console.log('findJidByLid:', db.findJidByLid('999999@lid'));
console.log('findLidByJid:', db.findLidByJid('18096758983@s.whatsapp.net'));
db.linkLidUser('888888@lid', '18294868853@s.whatsapp.net');
console.log('linkLidUser ok:', db.findJidByLid('888888@lid'));

console.log('--- AUDIOS FLAG ---');
const chat = db.getChat('120363test@g.us');
console.log('default audios:', chat.audios);
db.setChat('120363test@g.us', 'audios', 0);
console.log('despues de off:', db.getChat('120363test@g.us').audios);

console.log('--- MATCH AUDIO ---');
const { matchAudio, getAudios } = await import('../src/services/media.js');
console.log('total audios:', getAudios().length);
console.log('match "hola chamba digital":', matchAudio('hola chamba digital')?.keywords?.[0]);
console.log('match acentos "seria":', matchAudio('ESTA VAINA ES SERÍA')?.keywords?.[0]);
console.log('match ninguno:', matchAudio('nada que ver'));

console.log('--- PING ---');
const ping = (await import('../commands/main/ping.js?x=1')).default;
let edited = null;
const sock = {
  ws: { readyState: 1 },
  sendMessage: async (c, p) => {
    if (p.edit) { edited = p; console.log('EDIT>', p.text.slice(0, 120)); }
    else console.log('SEND>', p.text);
    return { key: { id: 'abc' } };
  },
};
await ping.run({ msg: { chat: 'x@g.us' }, sock, usedPrefix: '.' });

console.log('--- MENUAUDIOS ---');
const ma = (await import('../commands/main/menuaudios.js?x=1')).default;
await ma.run({ msg: { chat: 'x', reply: async (t) => console.log(String(t).slice(0, 400)) }, sock, usedPrefix: '.', settings: {} });

console.log('--- MENU ---');
const menu = (await import('../commands/main/menu.js?x=1')).default;
process.exit(0);
