globalThis.ELLEN_API = { base: 'https://apiowo.vercel.app', apiKey: 'esd_owner_esdeath_7f3a9c2e1b8d4f6a0e5c9b7d3a1f8e2c' };
globalThis.APIs = {
  primary: { url: 'https://api.yuki-wabot.my.id', key: 'YukiBot-MD' },
  lempi: { url: 'https://api.lempi.lat', key: 'montekey28' },
  vreden: { url: 'https://api.vreden.web.id', key: null },
  delirius: { url: 'https://api.delirius.online', key: null },
  zenzxz: { url: 'https://api.zenzxz.my.id', key: null },
  siputzx: { url: 'https://app.siputzx.my.id', key: null },
  ootaizumi: { url: 'https://api.ootaizumi.web.id', key: null },
};

const mod = await import('../commands/downloads/ytmp3.js?x=1');
const cmd = mod.default;

const fakeMsg = {
  chat: '123@g.us',
  reply: async (t) => console.log('REPLY>', String(t).slice(0, 400)),
  react: async (e) => console.log('REACT>', e),
};
const fakeSock = {
  sendMessage: async (c, p) => {
    console.log('SEND>', JSON.stringify(p).slice(0, 200));
    return { key: { id: 'x' } };
  },
};

console.log('--- CASO 1: query de busqueda (APIs de descarga caidas -> error limpio esperado) ---');
await cmd.run({
  msg: fakeMsg, sock: fakeSock, usedPrefix: '.', command: 'play',
  text: 'ellen joe demo', args: ['ellen', 'joe', 'demo'],
});
console.log('--- CASO 2: sin texto (uso) ---');
await cmd.run({ msg: fakeMsg, sock: fakeSock, usedPrefix: '.', command: 'play', text: '', args: [] });
process.exit(0);
