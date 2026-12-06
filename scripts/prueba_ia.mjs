globalThis.ELLEN_API = { base: 'https://apiowo.vercel.app', apiKey: 'esd_owner_esdeath_7f3a9c2e1b8d4f6a0e5c9b7d3a1f8e2c' };
globalThis.APIs = { primary: { url: 'https://api.yuki-wabot.my.id', key: 'YukiBot-MD' }, delirius: { url: 'https://api.delirius.online' } };

const mod = await import('../commands/ai/gemini.js?x=1');
const cmd = mod.default;

const fakeMsg = {
  chat: '1203630@g.us',
  isGroup: true,
  sender: '18096758983@s.whatsapp.net',
  pushName: 'Nevi',
  reply: async (t) => console.log('REPLY>', String(t).slice(0, 500)),
  react: async (e) => console.log('REACT>', e),
};
const fakeSock = {
  sendMessage: async (c, p) => { console.log('SEND>', JSON.stringify(p).slice(0, 150)); return { key: { id: 'x' } }; },
};

await cmd.run({
  msg: fakeMsg,
  sock: fakeSock,
  usedPrefix: '.',
  command: 'gemini',
  text: '¿quién eres y quién es tu creador?',
  args: ['¿quién', 'eres', 'y', 'quién', 'es', 'tu', 'creador?'],
  settings: { botname: 'Ellen Joe Bot MD' },
  isGroup: true,
  groupMetadata: { subject: 'Grupo de prueba Ellen' },
  isRowner: true,
  isOwner: true,
  isAdmin: false,
  user: { name: 'Nevi-Dev' },
});
process.exit(0);
