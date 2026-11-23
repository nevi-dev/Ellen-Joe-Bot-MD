await import('../config/index.js');
const results = [];
const fakeMsg = (overrides = {}) => ({
  chat: '120363test@g.us',
  isGroup: true,
  sender: '18096758983@s.whatsapp.net',
  pushName: 'Test',
  ...overrides,
  reply: async (t) => results.push({ cmd: overrides._cmd, kind: 'reply', text: String(t).slice(0, 100).replace(/\n/g, ' | ') }),
  react: async (e) => {},
});
const fakeSock = {
  ws: { readyState: 1 },
  sendMessage: async (c, p) => {
    const keys = Object.keys(p);
    results.push({ cmd: c._cmd, kind: 'send', type: keys[0], preview: JSON.stringify(p).slice(0, 80) });
    return { key: { id: 'x' } };
  },
  groupParticipantsUpdate: async () => {},
};

async function runCmd(file, args = [], extra = {}) {
  const tag = file.split('/').pop().replace('.js', '');
  try {
    const mod = await import(`../commands/${file}?t=${Date.now()}`);
    const cmd = mod.default;
    await cmd.run({
      msg: fakeMsg({ _cmd: tag }),
      sock: fakeSock,
      usedPrefix: '.',
      command: cmd.command[0],
      args,
      text: args.join(' '),
      chat: { nsfw: 1, antilinks: 0, audios: 1 },
      settings: { botname: 'Ellen', currency: 'deniques' },
      isGroup: true,
      groupMetadata: { subject: 'Test Group' },
      user: { name: 'Tester' },
      ...extra,
    });
  } catch (e) {
    results.push({ cmd: tag, kind: 'EXC', text: String(e.message).slice(0, 80) });
  }
}

await runCmd('downloads/ytmp4.js', ['https://youtu.be/iOW8XhUce38']);
await runCmd('downloads/spotify.js', ['https://open.spotify.com/track/3F5CJkoVd51MKUDzBXtdYt']);
await runCmd('downloads/tiktok.js', ['https://www.tiktok.com/@scout2015/video/6718335390845095173']);
await runCmd('downloads/twitter.js', ['https://x.com/eljacksons/status/1584882176328110080']);
await runCmd('downloads/pinterest.js', ['ellen joe']);
await runCmd('downloads/imagen.js', ['ellen joe shark']);
await runCmd('downloads/facebook.js', ['https://www.facebook.com/watch/?v=1093829852627925']);
await runCmd('downloads/instagram.js', ['https://www.instagram.com/reel/C0xUfFhvttP/']);
await runCmd('anime/ppcouple.js', []);
await runCmd('utils/translate.js', ['es hello shark girl']);
for (const r of results) console.log(JSON.stringify(r));
process.exit(0);
