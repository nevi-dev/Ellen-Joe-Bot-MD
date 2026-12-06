import { DatabaseSync } from 'node:sqlite';
import { initAuthCreds, BufferJSON, proto } from '@whiskeysockets/baileys';
import path from 'node:path';
import fs from 'node:fs';
import { logError } from '#utils/errorLog.js';

const LEGACY_PREFIXES = [
  'pre-key-',
  'sender-key-',
  'session-',
  'app-state-sync-',
  'app-state-sync-key-',
  'app-state-sync-version-',
];

const ARCHIVE_PREFIXES = ['device-list-', 'lid-mapping-', 'identity-', 'tctoken-'];

function archiveLegacyFiles(dir) {
  const target = path.join(path.dirname(dir), 'legacy', path.basename(dir));
  let moved = 0;
  try {
    for (const file of fs.readdirSync(dir)) {
      if (!ARCHIVE_PREFIXES.some((p) => file.startsWith(p))) continue;
      try {
        fs.mkdirSync(target, { recursive: true });
        fs.renameSync(path.join(dir, file), path.join(target, file));
        moved++;
      } catch (e) {
        logError('debug', 'sqliteAuth:archive:file', e, { file });
      }
    }
  } catch (e) {
    logError('warn', 'sqliteAuth:archive', e, { dir });
  }
  if (moved) logError('warn', 'sqliteAuth:archive', `archivados ${moved} archivos legacy`, { dir, target });
  return moved;
}

function purgeLegacyFiles(dir) {
  if (!fs.existsSync(dir)) return;
  try {
    for (const file of fs.readdirSync(dir)) {
      const hit =
        LEGACY_PREFIXES.some((p) => file.startsWith(p)) ||
        file === 'creds.json' ||
        file === 'baileys_store.json';
      if (!hit) continue;
      try {
        fs.unlinkSync(path.join(dir, file));
      } catch (e) {
        logError('debug', 'sqliteAuth:purge:unlink', e, { file: path.join(dir, file) });
      }
    }
  } catch (e) {
    logError('warn', 'sqliteAuth:purge:readdir', e, { dir });
  }
}

function migrateLegacyCredsTable(authDb, writeData) {
  try {
    const table = authDb
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'creds'`)
      .get();
    if (!table?.name) return;
    const row = authDb.prepare(`SELECT value FROM creds WHERE key = '__creds__'`).get();
    if (!row?.value) return;
    const creds = JSON.parse(row.value, BufferJSON.reviver);
    writeData(creds, 'creds');
    authDb.exec('DROP TABLE creds');
  } catch (e) {
    logError('warn', 'sqliteAuth:migrateLegacyCreds', e);
  }
}

function importMultifileIfNeeded(sessionDir, readData, writeData) {
  if (readData('creds')) return;
  const credsPath = path.join(sessionDir, 'creds.json');
  if (!fs.existsSync(credsPath)) return;
  try {
    const creds = JSON.parse(fs.readFileSync(credsPath, 'utf8'), BufferJSON.reviver);
    writeData(creds, 'creds');
    for (const file of fs.readdirSync(sessionDir)) {
      if (!file.endsWith('.json') || file === 'creds.json') continue;
      const id = file.replace(/\.json$/, '');
      try {
        const raw = fs.readFileSync(path.join(sessionDir, file), 'utf8');
        writeData(JSON.parse(raw, BufferJSON.reviver), id);
      } catch (e) {
        logError('debug', 'sqliteAuth:importMultifile:file', e, { file });
      }
    }
  } catch (e) {
    logError('warn', 'sqliteAuth:importMultifile', e, { sessionDir });
  }
}

export function useSQLiteAuthState(sessionDir, options = {}) {
  const dbName = options.dbName || 'auth.db';
  const cleanOldFiles = options.cleanOldFiles !== false;
  fs.mkdirSync(sessionDir, { recursive: true });

  const authDb = new DatabaseSync(path.join(sessionDir, dbName));
  authDb.exec('PRAGMA journal_mode = WAL');
  authDb.exec('PRAGMA synchronous = NORMAL');
  authDb.exec('PRAGMA busy_timeout = 5000');
  authDb.exec('CREATE TABLE IF NOT EXISTS auth (id TEXT PRIMARY KEY, data TEXT)');

  const readData = (id) => {
    const row = authDb.prepare('SELECT data FROM auth WHERE id = ?').get(id);
    return row ? JSON.parse(row.data, BufferJSON.reviver) : null;
  };
  const writeData = (data, id) => {
    authDb
      .prepare('INSERT OR REPLACE INTO auth (id, data) VALUES (?, ?)')
      .run(id, JSON.stringify(data, BufferJSON.replacer));
  };
  const removeData = (id) => {
    authDb.prepare('DELETE FROM auth WHERE id = ?').run(id);
  };

  migrateLegacyCredsTable(authDb, writeData);
  importMultifileIfNeeded(sessionDir, readData, writeData);
  if (cleanOldFiles) {
    purgeLegacyFiles(sessionDir);
    archiveLegacyFiles(sessionDir);
  }

  let creds = readData('creds') || initAuthCreds();
  if (creds.me?.id && !creds.registered) {
    creds.registered = true;
    writeData(creds, 'creds');
  }

  const keys = {
    get: async (type, ids) => {
      const data = {};
      for (const id of ids) {
        let value = readData(`${type}-${id}`);
        if (type === 'app-state-sync-key' && value) {
          value = proto.Message.AppStateSyncKeyData.fromObject(value);
        }
        data[id] = value;
      }
      return data;
    },
    set: async (data) => {
      for (const cat of Object.keys(data)) {
        const bucket = data[cat];
        if (!bucket) continue;
        for (const id of Object.keys(bucket)) {
          const val = bucket[id];
          if (val) writeData(val, `${cat}-${id}`);
          else removeData(`${cat}-${id}`);
        }
      }
    },
  };

  return {
    state: { creds, keys },
    saveCreds: () => writeData(creds, 'creds'),
    clearDb: () => {
      authDb.prepare('DELETE FROM auth').run();
    },
    closeDb: () => {
      try {
        authDb.close();
      } catch (e) {
        logError('debug', 'sqliteAuth:closeDb', e);
      }
    },
  };
}

export function wipeSessionAt(sessionDir, dbName = 'auth.db') {
  const dbPath = path.join(sessionDir, dbName);
  for (const suffix of ['', '-shm', '-wal']) {
    const file = `${dbPath}${suffix}`;
    try {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch (e) {
      logError('debug', 'sqliteAuth:wipe:unlink', e, { file });
    }
  }
  purgeLegacyFiles(sessionDir);
  try {
    if (fs.existsSync(sessionDir)) {
      for (const f of fs.readdirSync(sessionDir)) {
        try {
          fs.rmSync(path.join(sessionDir, f), { recursive: true, force: true });
        } catch (e) {
          logError('debug', 'sqliteAuth:wipe:rm', e, { target: path.join(sessionDir, f) });
        }
      }
    }
  } catch (e) {
    logError('warn', 'sqliteAuth:wipe:readdir', e, { sessionDir });
  }
}

export function isSessionRegistered(sessionDir, dbName = 'auth.db') {
  const dbPath = path.join(sessionDir, dbName);
  if (!fs.existsSync(dbPath)) {
    const creds = path.join(sessionDir, 'creds.json');
    if (!fs.existsSync(creds)) return false;
    try {
      const data = JSON.parse(fs.readFileSync(creds, 'utf8'));
      return !!(data.registered || data.me?.id);
    } catch {
      return false;
    }
  }
  try {
    const d = new DatabaseSync(dbPath, { readOnly: true });
    const row = d.prepare(`SELECT data FROM auth WHERE id = 'creds'`).get();
    d.close();
    if (!row?.data) return false;
    const creds = JSON.parse(row.data, BufferJSON.reviver);
    return !!(creds.registered || creds.me?.id);
  } catch {
    return false;
  }
}

export async function useSqliteAuthState(opts = {}) {
  if (opts.dbPath) {
    const dir = path.dirname(opts.dbPath);
    const dbName = path.basename(opts.dbPath);
    return useSQLiteAuthState(dir, {
      dbName,
      cleanOldFiles: opts.cleanOldFiles ?? false,
    });
  }
  if (!opts.sessionDir) throw new Error('useSqliteAuthState: falta sessionDir o dbPath');
  return useSQLiteAuthState(opts.sessionDir, {
    dbName: opts.dbName,
    cleanOldFiles: opts.cleanOldFiles,
  });
}
