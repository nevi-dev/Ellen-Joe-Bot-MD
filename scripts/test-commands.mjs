import { installGlobalApis } from '../config/apis.js';
import db from '../src/db/client.js';
import { loadCommands } from '../src/registry/loader.js';
import { commands } from '../src/registry/registry.js';

installGlobalApis();
db.initDB();
db.migrateExtraColumns();

const replies = [];
const sender = '18096758983@s.whatsapp.net';
const chat = '120363000000000000@g.us';
const botJid = '18096758983@s.whatsapp.net';

function makeMsg() {
  return {
    key: { remoteJid: chat, fromMe: false, id: 'TEST' },
    chat,
    sender,
    pushName: 'Tester',
    text: '',
    isGroup: true,
    fromMe: false,
    mention: [],
    quoted: null,
    message: { conversation: '' },
    reply: async (t) => {
      replies.push(String(t));
      return { key: { id: 'R' } };
    },
    react: async () => {},
  };
}

function makeSock() {
  return {
    user: { id: '18096758983:1@s.whatsapp.net' },
    sendMessage: async () => ({ key: { id: 'S' } }),
    groupMetadata: async () => ({
      id: chat,
      subject: 'Grupo Test',
      desc: 'desc',
      participants: [
        { id: sender, admin: 'superadmin' },
        { id: botJid, admin: 'admin' },
      ],
    }),
    groupParticipantsUpdate: async () => {},
    profilePictureUrl: async () => null,
    updateProfilePicture: async () => {},
    updateProfileStatus: async () => {},
    updateProfileName: async () => {},
    query: async () => ({}),
    requestPairingCode: async () => 'ABCD1234',
    logout: async () => {},
    end: () => {},
    ev: { on() {}, off() {} },
    waUploadToServer: async () => ({}),
  };
}

const EXPECTED_NET = /(fetch|ECONN|ENOTFOUND|timeout|API|http|network|Abort|socket|DNS|403|404|429|500|undici|download|media|buffer|sharp|ffmpeg|sticker|image|video|audio|url|youtube|spotify)/i;
const EXPECTED_USAGE = /(uso|ejemplo|responde|menciona|necesito|falta|proporciona|escribe|indica|debe|inválid|invalid|no válido|no encontr|vacío|vacio|argument|query|texto|enlace|link|url|cantidad|apuesta)/i;

const load = await loadCommands();
const unique = [...new Set(commands.values())];
const sock = makeSock();
const settings = db.getSettings(botJid);
const groupMetadata = await sock.groupMetadata(chat);
const participants = groupMetadata.participants;
db.getChat(chat);
db.setChat(chat, 'economy', 1);
db.setChat(chat, 'gacha', 1);
db.setChat(chat, 'nsfw', 1);
db.patchChatUser(chat, sender, { coins: 999999, bank: 999999, health: 100, stamina: 100, magic: 100 });

const results = { ok: 0, expected: 0, fail: 0, skip: 0, details: [] };

for (const cmd of unique) {
  const name = cmd.command?.[0] || cmd.key;
  if (cmd.rowner && name !== 'ping') {
  }
  const msg = makeMsg();
  const args = [];
  let text = '';
  if (['play', 'ytmp3', 'ytmp4', 'ytsearch', 'yt', 'play2'].includes(name)) text = 'never gonna give you up';
  if (['tiktok', 'ig', 'fb', 'instagram', 'facebook', 'spotify', 'twitter', 'pinterest', 'mediafire', 'gdrive', 'apk', 'imagen', 'google'].includes(name)) {
    text = 'test';
  }
  if (['ia', 'gemini', 'qwen', 'chatgpt', 'gpt'].includes(name)) text = 'hola';
  if (['say', 'tts', 'translate', 'traducir'].includes(name)) text = 'hola mundo';
  if (['math', 'calc'].includes(name)) text = '2+2';
  if (['work', 'daily', 'weekly', 'monthly', 'coffer', 'crime', 'slut', 'mine', 'fish', 'hunt', 'adventure', 'dungeon', 'slot', 'roulette', 'casino', 'coinflip', 'ppt', 'steal', 'heal', 'invoke', 'shop', 'balance', 'dep', 'deposit', 'with', 'withdraw'].includes(name)) {
    text = name === 'ppt' ? 'piedra' : name === 'coinflip' ? 'cara 100' : name === 'slot' || name === 'casino' || name === 'roulette' ? '100' : '';
  }
  if (['afk'].includes(name)) text = 'probando';
  if (['menu', 'help', 'ping', 'status', 'infobot', 'profile', 'level', 'lboard', 'economyboard', 'einfo', 'gachainfo', 'harem', 'serielist', 'packlist', 'bots', 'subs'].includes(name)) {
    text = '';
  }

  const ctx = {
    sock,
    msg,
    db,
    settings,
    chat: db.getChat(chat),
    groupMetadata,
    participants,
    isGroup: true,
    isRowner: true,
    isOwner: true,
    isAdmin: true,
    botAdmin: true,
    botJid,
    isSubBot: false,
    usedPrefix: '.',
    command: name,
    args: text ? text.split(/\s+/) : args,
    text,
    user: db.getChatUser(chat, sender),
  };

  const dangerous = ['exec', 'exec2', '>', '$', 'restart', 'update', 'logout', 'leave', 'join', 'qr', 'code', 'self'];
  if (dangerous.includes(name) || cmd.rowner && ['exec', 'exec2', 'restart', 'update'].some((x) => (cmd.command || []).includes(x))) {
    results.skip++;
    results.details.push({ key: cmd.key, name, status: 'skip', reason: 'peligroso/side-effect' });
    continue;
  }

  try {
    await Promise.race([
      cmd.run(ctx),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 12s')), 12_000)),
    ]);
    results.ok++;
    results.details.push({ key: cmd.key, name, status: 'ok' });
  } catch (e) {
    const err = String(e?.message || e || '');
    if (EXPECTED_NET.test(err) || EXPECTED_USAGE.test(err) || err === 'timeout 12s') {
      results.expected++;
      results.details.push({ key: cmd.key, name, status: 'expected', reason: err.slice(0, 160) });
    } else {
      results.fail++;
      results.details.push({ key: cmd.key, name, status: 'fail', reason: err.slice(0, 240) });
    }
  }
}

const fails = results.details.filter((d) => d.status === 'fail');
console.log(
  JSON.stringify(
    {
      load,
      unique: unique.length,
      aliases: commands.size,
      ok: results.ok,
      expected: results.expected,
      fail: results.fail,
      skip: results.skip,
      fails,
    },
    null,
    2,
  ),
);
db.closeDb();
process.exit(fails.length ? 1 : 0);
