import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { DB_PATH } from '#config';
import { BRAND, LINKS } from '#config';
import { logError } from '#utils/errorLog.js';

let db;

function toStore(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object') return JSON.stringify(val);
  if (typeof val === 'boolean') return val ? 1 : 0;
  return val;
}

function parseJSON(val, fallback) {
  if (val == null) return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

const stmts = new Map();
function stmt(sql) {
  let p = stmts.get(sql);
  if (!p) {
    p = db.prepare(sql);
    if (stmts.size > 256) stmts.delete(stmts.keys().next().value);
    stmts.set(sql, p);
  }
  return p;
}

const memCache = new Map();
const MEM_TTL = 8_000;
const MEM_MAX = 2_000;

function cacheGet(key) {
  const hit = memCache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > MEM_TTL) {
    memCache.delete(key);
    return undefined;
  }
  return hit.val;
}

function cacheSet(key, val) {
  if (memCache.size >= MEM_MAX) {
    const first = memCache.keys().next().value;
    memCache.delete(first);
  }
  memCache.set(key, { at: Date.now(), val });
}

function cacheDel(prefixOrKey) {
  if (!prefixOrKey) {
    memCache.clear();
    return;
  }
  if (memCache.has(prefixOrKey)) memCache.delete(prefixOrKey);
  for (const k of memCache.keys()) {
    if (k.startsWith(prefixOrKey)) memCache.delete(k);
  }
}

function cloneRow(row) {
  if (!row || typeof row !== 'object') return row;
  return { ...row };
}

export const defUser = {
  name: '',
  exp: 0,
  level: 0,
  usedcommands: 0,
  pasatiempo: '',
  description: '',
  marry: '',
  genre: '',
  birth: '',
  streak: 0,
  lastDailyGlobal: 0,
  claimMessage: '',
  favourite: '',
  metadatos: null,
};

export const defChat = {
  isBanned: 0,
  welcome: 0,
  goodbye: 0,
  sWelcome: '',
  sGoodbye: '',
  nsfw: 0,
  alerts: 1,
  gacha: 1,
  economy: 1,
  adminonly: 0,
  primaryBot: null,
  antilinks: 1,
  antistatus: 0,
  warnLimit: 3,
  audios: 1,
  rolls: '{}',
};

export const defChatUser = {
  coins: 0,
  bank: 0,
  lastCmd: 0,
  usedTime: null,
  afk: -1,
  afkReason: '',
  health: 100,
  stamina: 100,
  magic: 100,
  characters: '[]',
  stats: '{}',
  warns: 0,
  lastwork: 0,
  lastdaily: 0,
  lastweekly: 0,
  lastmonthly: 0,
  lastcoffer: 0,
  lastcrime: 0,
  lastslut: 0,
  lastmine: 0,
  lastfish: 0,
  lasthunt: 0,
  lastadventure: 0,
  lastdungeon: 0,
  laststeal: 0,
  lastRoll: 0,
  lastClaim: 0,
  lastVote: 0,
  muted: 0,
  inventory: '{}',
  weapons: '{}',
  tools: '{}',
  lastinvoke: 0,
};

export const defSets = {
  self: 0,
  prefix: JSON.stringify(['.', '/', '#']),
  commandsejecut: 0,
  newsletter_id: LINKS.newsletterJid,
  nameid: BRAND.newsletterName,
  type: 'Owner',
  link: LINKS.channel,
  banner: '',
  icon: '',
  currency: BRAND.currency,
  namebot: 'Ellen',
  botname: BRAND.botname,
  owner: '',
};

export function initDB() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA busy_timeout = 5000');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT DEFAULT '',
      exp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 0,
      usedcommands INTEGER DEFAULT 0,
      pasatiempo TEXT DEFAULT '',
      description TEXT DEFAULT '',
      marry TEXT DEFAULT '',
      genre TEXT DEFAULT '',
      birth TEXT DEFAULT '',
      streak INTEGER DEFAULT 0,
      lastDailyGlobal INTEGER DEFAULT 0,
      claimMessage TEXT DEFAULT '',
      favourite TEXT DEFAULT '',
      metadatos TEXT
    );
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      isBanned INTEGER DEFAULT 0,
      welcome INTEGER DEFAULT 0,
      goodbye INTEGER DEFAULT 0,
      sWelcome TEXT DEFAULT '',
      sGoodbye TEXT DEFAULT '',
      nsfw INTEGER DEFAULT 0,
      alerts INTEGER DEFAULT 1,
      gacha INTEGER DEFAULT 1,
      economy INTEGER DEFAULT 1,
      adminonly INTEGER DEFAULT 0,
      primaryBot TEXT,
      antilinks INTEGER DEFAULT 1,
      antistatus INTEGER DEFAULT 0,
      warnLimit INTEGER DEFAULT 3,
      audios INTEGER DEFAULT 1,
      rolls TEXT DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS lid_map (
      lid TEXT PRIMARY KEY,
      jid TEXT,
      at INTEGER
    );
    CREATE TABLE IF NOT EXISTS chat_users (
      chat_id TEXT,
      user_id TEXT,
      coins INTEGER DEFAULT 0,
      bank INTEGER DEFAULT 0,
      lastCmd INTEGER DEFAULT 0,
      usedTime TEXT,
      afk INTEGER DEFAULT -1,
      afkReason TEXT DEFAULT '',
      health INTEGER DEFAULT 100,
      stamina INTEGER DEFAULT 100,
      magic INTEGER DEFAULT 100,
      characters TEXT DEFAULT '[]',
      stats TEXT DEFAULT '{}',
      warns INTEGER DEFAULT 0,
      lastwork INTEGER DEFAULT 0,
      lastdaily INTEGER DEFAULT 0,
      lastweekly INTEGER DEFAULT 0,
      lastmonthly INTEGER DEFAULT 0,
      lastcoffer INTEGER DEFAULT 0,
      lastcrime INTEGER DEFAULT 0,
      lastslut INTEGER DEFAULT 0,
      lastmine INTEGER DEFAULT 0,
      lastfish INTEGER DEFAULT 0,
      lasthunt INTEGER DEFAULT 0,
      lastadventure INTEGER DEFAULT 0,
      lastdungeon INTEGER DEFAULT 0,
      laststeal INTEGER DEFAULT 0,
      lastRoll INTEGER DEFAULT 0,
      lastClaim INTEGER DEFAULT 0,
      lastVote INTEGER DEFAULT 0,
      muted INTEGER DEFAULT 0,
      PRIMARY KEY (chat_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      self INTEGER DEFAULT 0,
      prefix TEXT,
      commandsejecut INTEGER DEFAULT 0,
      newsletter_id TEXT,
      nameid TEXT,
      type TEXT,
      link TEXT,
      banner TEXT,
      icon TEXT,
      currency TEXT,
      namebot TEXT,
      botname TEXT,
      owner TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      data TEXT
    );
    CREATE TABLE IF NOT EXISTS sticker_packs (
      id TEXT PRIMARY KEY,
      packs TEXT DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      data TEXT
    );
  `);
  return db;
}

export function getDb() {
  if (!db) initDB();
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

function ensureColumns(table, defs) {
  const cols = new Set(stmt(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [name, ddl] of Object.entries(defs)) {
    if (!cols.has(name)) {
      try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`);
      } catch (e) {
        logError('warn', 'migrateExtraColumns', e, { table, column: name });
      }
    }
  }
}

export function migrateExtraColumns() {
  getDb();
  ensureColumns('users', {
    streak: 'INTEGER DEFAULT 0',
    lastDailyGlobal: 'INTEGER DEFAULT 0',
    claimMessage: "TEXT DEFAULT ''",
    favourite: "TEXT DEFAULT ''",
    metadatos: "TEXT DEFAULT ''",
    metadatos2: "TEXT DEFAULT ''",
  });
  ensureColumns('chat_users', {
    warns: 'INTEGER DEFAULT 0',
    lastwork: 'INTEGER DEFAULT 0',
    lastdaily: 'INTEGER DEFAULT 0',
    lastweekly: 'INTEGER DEFAULT 0',
    lastmonthly: 'INTEGER DEFAULT 0',
    lastcoffer: 'INTEGER DEFAULT 0',
    lastcrime: 'INTEGER DEFAULT 0',
    lastslut: 'INTEGER DEFAULT 0',
    lastmine: 'INTEGER DEFAULT 0',
    lastfish: 'INTEGER DEFAULT 0',
    lasthunt: 'INTEGER DEFAULT 0',
    lastadventure: 'INTEGER DEFAULT 0',
    lastdungeon: 'INTEGER DEFAULT 0',
    laststeal: 'INTEGER DEFAULT 0',
    lastRoll: 'INTEGER DEFAULT 0',
    lastClaim: 'INTEGER DEFAULT 0',
    lastVote: 'INTEGER DEFAULT 0',
    muted: 'INTEGER DEFAULT 0',
    inventory: "TEXT DEFAULT '{}'",
    weapons: "TEXT DEFAULT '{}'",
    tools: "TEXT DEFAULT '{}'",
    lastinvoke: 'INTEGER DEFAULT 0',
  });
  ensureColumns('users', { jointime: 'INTEGER DEFAULT 0' });
  ensureColumns('chats', {
    warnLimit: 'INTEGER DEFAULT 3',
    audios: 'INTEGER DEFAULT 1',
  });
}

export function getUser(id, opt = {}) {
  getDb();
  if (!id) {
    const { orderBy, limit = null, desc = true } = opt;
    if (orderBy) {
      const allowed = ['exp', 'level', 'usedcommands', 'name'];
      if (!allowed.includes(orderBy)) throw new Error('Columna no permitida');
      let q = `SELECT * FROM users ORDER BY ${orderBy} ${desc ? 'DESC' : 'ASC'}`;
      if (limit) q += ` LIMIT ${Number(limit)}`;
      return stmt(q).all();
    }
    return stmt('SELECT * FROM users').all();
  }
  const ck = `u:${id}`;
  const cached = cacheGet(ck);
  if (cached) return cloneRow(cached);
  let user = stmt('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) {
    stmt(
      `INSERT OR IGNORE INTO users (id, name, exp, level, usedcommands, pasatiempo, description, marry, genre, birth, streak, lastDailyGlobal, claimMessage, favourite, metadatos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      defUser.name,
      defUser.exp,
      defUser.level,
      defUser.usedcommands,
      defUser.pasatiempo,
      defUser.description,
      defUser.marry,
      defUser.genre,
      defUser.birth,
      defUser.streak,
      defUser.lastDailyGlobal,
      defUser.claimMessage,
      defUser.favourite,
      defUser.metadatos,
    );
    user = stmt('SELECT * FROM users WHERE id = ?').get(id);
  }
  if (typeof user.metadatos === 'string' && user.metadatos.startsWith('{')) {
    try {
      user.metadatos = JSON.parse(user.metadatos);
    } catch (e) {
      logError('debug', 'getUser:metadatos', e, { id });
    }
  }
  cacheSet(ck, user);
  return cloneRow(user);
}

export function setUser(id, field, val) {
  getDb();
  getUser(id);
  const r = stmt(`UPDATE users SET "${field}" = ? WHERE id = ?`).run(toStore(val), id);
  cacheDel(`u:${id}`);
  return r;
}

export function patchUser(id, fields = {}) {
  getDb();
  const user = getUser(id);
  const entries = Object.entries(fields);
  if (!entries.length) return user;
  for (const [field, val] of entries) {
    stmt(`UPDATE users SET "${field}" = ? WHERE id = ?`).run(toStore(val), id);
    user[field] = val;
  }
  cacheDel(`u:${id}`);
  cacheSet(`u:${id}`, user);
  return cloneRow(user);
}

export function getChat(id) {
  getDb();
  if (!id) {
    return stmt('SELECT * FROM chats')
      .all()
      .map((c) => {
        c.rolls = parseJSON(c.rolls, {});
        return c;
      });
  }
  const ck = `c:${id}`;
  const cached = cacheGet(ck);
  if (cached) {
    const out = cloneRow(cached);
    out.rolls = cached.rolls && typeof cached.rolls === 'object' ? { ...cached.rolls } : parseJSON(cached.rolls, {});
    return out;
  }
  let chat = stmt('SELECT * FROM chats WHERE id = ?').get(id);
  if (!chat) {
    stmt(
      `INSERT OR IGNORE INTO chats (id, isBanned, welcome, goodbye, sWelcome, sGoodbye, nsfw, alerts, gacha, economy, adminonly, primaryBot, antilinks, antistatus, warnLimit, audios, rolls)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      defChat.isBanned,
      defChat.welcome,
      defChat.goodbye,
      defChat.sWelcome,
      defChat.sGoodbye,
      defChat.nsfw,
      defChat.alerts,
      defChat.gacha,
      defChat.economy,
      defChat.adminonly,
      defChat.primaryBot,
      defChat.antilinks,
      defChat.antistatus,
      defChat.warnLimit,
      defChat.audios,
      defChat.rolls,
    );
    chat = stmt('SELECT * FROM chats WHERE id = ?').get(id);
  }
  chat.rolls = parseJSON(chat.rolls, {});
  cacheSet(ck, chat);
  const out = cloneRow(chat);
  out.rolls = { ...chat.rolls };
  return out;
}

export function setChat(id, field, val) {
  getDb();
  getChat(id);
  const r = stmt(`UPDATE chats SET "${field}" = ? WHERE id = ?`).run(toStore(val), id);
  cacheDel(`c:${id}`);
  return r;
}

function hydrateChatUser(cu) {
  cu.characters = parseJSON(cu.characters, []);
  cu.stats = parseJSON(cu.stats, {});
  cu.inventory = parseJSON(cu.inventory, {});
  cu.weapons = parseJSON(cu.weapons, {});
  cu.tools = parseJSON(cu.tools, {});
  return cu;
}

function cloneChatUser(cu) {
  const out = cloneRow(cu);
  out.characters = Array.isArray(cu.characters) ? [...cu.characters] : parseJSON(cu.characters, []);
  out.stats = cu.stats && typeof cu.stats === 'object' ? { ...cu.stats } : parseJSON(cu.stats, {});
  out.inventory = cu.inventory && typeof cu.inventory === 'object' ? { ...cu.inventory } : {};
  out.weapons = cu.weapons && typeof cu.weapons === 'object' ? { ...cu.weapons } : {};
  out.tools = cu.tools && typeof cu.tools === 'object' ? { ...cu.tools } : {};
  return out;
}

export function getChatUser(chatId, userId, opt = {}) {
  getDb();
  if (!chatId) {
    return stmt('SELECT * FROM chat_users')
      .all()
      .map((u) => hydrateChatUser(u));
  }
  if (chatId && !userId) {
    const { orderBy, limit = null, desc = true } = opt;
    let query = 'SELECT * FROM chat_users WHERE chat_id = ?';
    const params = [chatId];
    if (orderBy) {
      const allowed = ['coins', 'bank', 'lastCmd', 'health', 'stamina', 'magic', 'warns'];
      if (!allowed.includes(orderBy)) throw new Error('Columna no permitida');
      query += ` ORDER BY ${orderBy} ${desc ? 'DESC' : 'ASC'}`;
    }
    if (limit) {
      query += ' LIMIT ?';
      params.push(limit);
    }
    return stmt(query)
      .all(...params)
      .map((u) => hydrateChatUser(u));
  }
  const ck = `cu:${chatId}:${userId}`;
  const cached = cacheGet(ck);
  if (cached) return cloneChatUser(cached);
  let cu = stmt('SELECT * FROM chat_users WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
  if (!cu) {
    stmt(
      `INSERT OR IGNORE INTO chat_users (
        chat_id, user_id, coins, bank, lastCmd, usedTime, afk, afkReason, health, stamina, magic, characters, stats, warns,
        lastwork, lastdaily, lastweekly, lastmonthly, lastcoffer, lastcrime, lastslut, lastmine, lastfish, lasthunt,
        lastadventure, lastdungeon, laststeal, lastRoll, lastClaim, lastVote, muted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      chatId,
      userId,
      defChatUser.coins,
      defChatUser.bank,
      defChatUser.lastCmd,
      defChatUser.usedTime,
      defChatUser.afk,
      defChatUser.afkReason,
      defChatUser.health,
      defChatUser.stamina,
      defChatUser.magic,
      defChatUser.characters,
      defChatUser.stats,
      defChatUser.warns,
      defChatUser.lastwork,
      defChatUser.lastdaily,
      defChatUser.lastweekly,
      defChatUser.lastmonthly,
      defChatUser.lastcoffer,
      defChatUser.lastcrime,
      defChatUser.lastslut,
      defChatUser.lastmine,
      defChatUser.lastfish,
      defChatUser.lasthunt,
      defChatUser.lastadventure,
      defChatUser.lastdungeon,
      defChatUser.laststeal,
      defChatUser.lastRoll,
      defChatUser.lastClaim,
      defChatUser.lastVote,
      defChatUser.muted,
    );
    cu = stmt('SELECT * FROM chat_users WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
  }
  hydrateChatUser(cu);
  cacheSet(ck, cu);
  return cloneChatUser(cu);
}

export function setChatUser(chatId, userId, field, val) {
  getDb();
  getChatUser(chatId, userId);
  const r = stmt(`UPDATE chat_users SET "${field}" = ? WHERE chat_id = ? AND user_id = ?`).run(
    toStore(val),
    chatId,
    userId,
  );
  cacheDel(`cu:${chatId}:${userId}`);
  return r;
}

export function patchChatUser(chatId, userId, fields = {}) {
  getDb();
  const cu = getChatUser(chatId, userId);
  const entries = Object.entries(fields);
  if (!entries.length) return cu;
  for (const [field, val] of entries) {
    stmt(`UPDATE chat_users SET "${field}" = ? WHERE chat_id = ? AND user_id = ?`).run(
      toStore(val),
      chatId,
      userId,
    );
    cu[field] = val;
  }
  cacheDel(`cu:${chatId}:${userId}`);
  cacheSet(`cu:${chatId}:${userId}`, cu);
  return cloneChatUser(cu);
}

export function getSettings(id) {
  getDb();
  if (!id) {
    return stmt('SELECT * FROM settings')
      .all()
      .map((row) => {
        row.prefix = parseJSON(row.prefix, ['.', '/', '#']);
        return row;
      });
  }
  const ck = `s:${id}`;
  const cached = cacheGet(ck);
  if (cached) {
    const out = cloneRow(cached);
    out.prefix = Array.isArray(cached.prefix) ? [...cached.prefix] : parseJSON(cached.prefix, ['.', '/', '#']);
    return out;
  }
  let row = stmt('SELECT * FROM settings WHERE id = ?').get(id);
  if (!row) {
    stmt(
      `INSERT OR IGNORE INTO settings (id, self, prefix, commandsejecut, newsletter_id, nameid, type, link, banner, icon, currency, namebot, botname, owner)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      defSets.self,
      defSets.prefix,
      defSets.commandsejecut,
      defSets.newsletter_id,
      defSets.nameid,
      defSets.type,
      defSets.link,
      defSets.banner,
      defSets.icon,
      defSets.currency,
      defSets.namebot,
      defSets.botname,
      defSets.owner,
    );
    row = stmt('SELECT * FROM settings WHERE id = ?').get(id);
  }
  row.prefix = parseJSON(row.prefix, ['.', '/', '#']);
  cacheSet(ck, row);
  const out = cloneRow(row);
  out.prefix = [...row.prefix];
  return out;
}

export function setSettings(id, field, val) {
  getDb();
  getSettings(id);
  let stored = val;
  if (val === true) stored = 1;
  else if (Array.isArray(val) || typeof val === 'object') stored = JSON.stringify(val);
  const r = stmt(`UPDATE settings SET "${field}" = ? WHERE id = ?`).run(stored, id);
  cacheDel(`s:${id}`);
  return r;
}

export function getCharacter(id) {
  getDb();
  if (!id) {
    const rows = stmt('SELECT id, data FROM characters').all();
    const out = {};
    for (const row of rows) out[row.id] = parseJSON(row.data, row.data);
    return out;
  }
  const row = stmt('SELECT data FROM characters WHERE id = ?').get(id);
  if (!row) return null;
  return parseJSON(row.data, row.data);
}

export function setCharacter(id, data) {
  getDb();
  stmt('REPLACE INTO characters (id, data) VALUES (?, ?)').run(id, toStore(data));
  return true;
}

export function setCreate(table, identifier, field, value) {
  getDb();
  if (table === 'characters') {
    let existing = getCharacter(identifier);
    if (!existing) {
      setCharacter(identifier, { [field]: value });
      return value;
    }
    if (existing[field] === undefined || existing[field] === null || existing[field] === '') {
      existing[field] = value;
      setCharacter(identifier, existing);
    }
    return existing[field];
  }
  if (table === 'users') {
    getUser(identifier);
    const u = getUser(identifier);
    if (u[field] === undefined || u[field] === null || u[field] === '') {
      setUser(identifier, field, value);
    }
    return getUser(identifier)[field];
  }
  if (table === 'chat_users') {
    const [chatId, userId] = identifier;
    getChatUser(chatId, userId);
    const cu = getChatUser(chatId, userId);
    if (cu[field] === undefined || cu[field] === null) {
      setChatUser(chatId, userId, field, value);
    }
    return getChatUser(chatId, userId)[field];
  }
  throw new Error(`Tabla no soportada: ${table}`);
}

export function getSale(id) {
  getDb();
  if (!id) {
    return stmt('SELECT id, data FROM sales')
      .all()
      .map((r) => ({ id: r.id, ...parseJSON(r.data, {}) }));
  }
  const row = stmt('SELECT data FROM sales WHERE id = ?').get(id);
  return row ? parseJSON(row.data, null) : null;
}

export function setSale(id, data) {
  getDb();
  stmt('REPLACE INTO sales (id, data) VALUES (?, ?)').run(id, toStore(data));
}

export function deleteSale(id) {
  getDb();
  return stmt('DELETE FROM sales WHERE id = ?').run(id).changes > 0;
}

export function bumpExp(userId, amount = 5, { countCommand = true, chatId = null } = {}) {
  getDb();
  const u = getUser(userId);
  let exp = (u.exp || 0) + amount;
  let level = u.level || 0;
  const before = level;
  const need = (lvl) => 100 + lvl * 50;
  while (exp >= need(level)) {
    exp -= need(level);
    level += 1;
  }
  let milestone = false;
  let bonus = 0;
  if (level > before) {
    for (let lv = before + 1; lv <= level; lv++) {
      if (lv % 5 === 0) {
        milestone = true;
        bonus += Math.floor(Math.random() * (8000 - 5000 + 1)) + 5000;
        exp += Math.floor(Math.random() * (500 - 100 + 1)) + 100;
      }
    }
  }
  const patch = { exp, level };
  if (countCommand) patch.usedcommands = (u.usedcommands || 0) + 1;
  patchUser(userId, patch);
  if (milestone && chatId && bonus > 0) {
    const cu = getChatUser(chatId, userId);
    setChatUser(chatId, userId, 'coins', (cu.coins || 0) + bonus);
  }
  return { exp, level, before, leveled: level > before, milestone, bonus };
}

export function getStickersPack(id) {
  getDb();
  if (!id) {
    return stmt('SELECT * FROM sticker_packs')
      .all()
      .map((row) => {
        row.packs = parseJSON(row.packs, []);
        return row;
      });
  }
  let row = stmt('SELECT * FROM sticker_packs WHERE id = ?').get(id);
  if (!row) {
    stmt('INSERT OR IGNORE INTO sticker_packs (id, packs) VALUES (?, ?)').run(id, '[]');
    row = stmt('SELECT * FROM sticker_packs WHERE id = ?').get(id);
  }
  row.packs = parseJSON(row.packs, []);
  return row;
}

export function setStickersPack(id, field, val) {
  getDb();
  getStickersPack(id);
  return stmt(`UPDATE sticker_packs SET "${field}" = ? WHERE id = ?`).run(toStore(val), id);
}

export function linkLid(lid, jid) {
  getDb();
  if (!lid || !jid) return;
  if (String(lid) === String(jid)) return;
  stmt('INSERT OR REPLACE INTO lid_map (lid, jid, at) VALUES (?, ?, ?)').run(String(lid), String(jid), Date.now());
}

export function findJidByLid(lid) {
  getDb();
  const row = stmt('SELECT jid FROM lid_map WHERE lid = ?').get(String(lid || ''));
  return row?.jid || '';
}

export function findLidByJid(jid) {
  getDb();
  const row = stmt('SELECT lid FROM lid_map WHERE jid = ?').get(String(jid || ''));
  return row?.lid || '';
}

export function mergeLidUser(lid, jid) {
  getDb();
  if (!lid || !jid || lid === jid) return;
  const old = getUser(lid);
  const dest = getUser(jid);
  if (!old || !dest) return;
  const fresh = !dest.name && !dest.exp && !dest.level && !dest.usedcommands;
  if (fresh && (old.exp || old.level || old.usedcommands)) {
    stmt('UPDATE users SET name = ?, exp = ?, level = ?, usedcommands = ? WHERE id = ?').run(
      old.name || dest.name,
      old.exp,
      old.level,
      old.usedcommands,
      jid,
    );
    cacheDel(`u:${jid}`);
  }
}

export function linkLidUser(lid, jid) {
  if (!lid || !jid || !String(lid).endsWith('@lid') || String(jid).endsWith('@lid')) return;
  linkLid(lid, jid);
  mergeLidUser(lid, jid);
}

const api = {
  initDB,
  getDb,
  closeDb,
  migrateExtraColumns,
  getUser,
  setUser,
  patchUser,
  getChat,
  setChat,
  getChatUser,
  setChatUser,
  patchChatUser,
  getSettings,
  setSettings,
  getCharacter,
  setCharacter,
  setCreate,
  getSale,
  setSale,
  deleteSale,
  bumpExp,
  linkLid,
  findJidByLid,
  findLidByJid,
  linkLidUser,
  mergeLidUser,
  getStickersPack,
  setStickersPack,
};

export default api;
