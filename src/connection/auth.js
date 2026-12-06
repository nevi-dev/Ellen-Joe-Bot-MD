import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BufferJSON } from '@nevi-dev/Ellen-Bails';
import { SESSIONS, ROWNER } from '#config';
import { logError } from '#utils/errorLog.js';
import {
  useSQLiteAuthState,
  wipeSessionAt,
  isSessionRegistered,
} from './sqliteAuth.js';

export async function loadPrincipalAuth() {
  fs.mkdirSync(SESSIONS.principal, { recursive: true });
  return useSQLiteAuthState(SESSIONS.principal, { dbName: 'auth.db', cleanOldFiles: true });
}

export function subSessionDir(userId) {
  return path.join(SESSIONS.subs, String(userId || '').replace(/\D/g, ''));
}

export async function loadSubAuth(userId) {
  const dir = subSessionDir(userId);
  fs.mkdirSync(dir, { recursive: true });
  return useSQLiteAuthState(dir, { dbName: 'auth.db', cleanOldFiles: true });
}

export function backupSessionAt(dir, label = 'principal') {
  const dbFile = path.join(dir, 'auth.db');
  if (!fs.existsSync(dbFile)) return '';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(path.dirname(SESSIONS.principal), 'backups', `${label}-${stamp}`);
  try {
    fs.mkdirSync(target, { recursive: true });
    for (const suffix of ['', '-shm', '-wal']) {
      const file = `${dbFile}${suffix}`;
      if (fs.existsSync(file)) fs.copyFileSync(file, path.join(target, `auth.db${suffix}`));
    }
    return target;
  } catch (e) {
    logError('warn', 'auth:backupSession', e, { dir, target });
    return '';
  }
}

export function wipePrincipalSession() {
  backupSessionAt(SESSIONS.principal, 'principal');
  wipeSessionAt(SESSIONS.principal, 'auth.db');
}

export function wipeSubSession(userId) {
  const dir = subSessionDir(userId);
  backupSessionAt(dir, `sub-${String(userId || '').replace(/\D/g, '')}`);
  wipeSessionAt(dir, 'auth.db');
  try {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    logError('warn', 'auth:wipeSubSession', e, { dir });
  }
}

export function isPrincipalRegistered() {
  return isSessionRegistered(SESSIONS.principal, 'auth.db');
}

function numberFromCreds(creds) {
  const id = String(creds?.me?.id || '');
  if (!id) return '';
  return id.split(':')[0].replace(/\D/g, '');
}

// Número de la cuenta principal según las credenciales guardadas.
// Sirve para reconocer al principal incluso si el socket está desconectado
// y evitar que se levante como sub-bot (misma cuenta en dos sockets).
export function getPrincipalSessionNumber() {
  const dbPath = path.join(SESSIONS.principal, 'auth.db');
  try {
    if (fs.existsSync(dbPath)) {
      const d = new DatabaseSync(dbPath, { readOnly: true });
      try {
        const row = d.prepare(`SELECT data FROM auth WHERE id = 'creds'`).get();
        if (row?.data) return numberFromCreds(JSON.parse(row.data, BufferJSON.reviver));
      } finally {
        d.close();
      }
      return '';
    }
    const legacy = path.join(SESSIONS.principal, 'creds.json');
    if (!fs.existsSync(legacy)) return '';
    return numberFromCreds(JSON.parse(fs.readFileSync(legacy, 'utf8'), BufferJSON.reviver));
  } catch {
    return '';
  }
}

export function promoteSubToPrincipal(userId = ROWNER) {
  if (isPrincipalRegistered()) return '';
  if (!isSubRegistered(userId)) return '';
  const dir = subSessionDir(userId);
  backupSessionAt(dir, `sub-${userId}`);
  try {
    if (fs.existsSync(SESSIONS.principal)) fs.rmSync(SESSIONS.principal, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(SESSIONS.principal), { recursive: true });
    fs.renameSync(dir, SESSIONS.principal);
    return userId;
  } catch (e) {
    logError('warn', 'auth:promoteSubToPrincipal', e, { dir });
    return '';
  }
}

export function isSubRegistered(userId) {
  return isSessionRegistered(subSessionDir(userId), 'auth.db');
}

export function listSubSessionIds() {
  fs.mkdirSync(SESSIONS.subs, { recursive: true });
  return fs
    .readdirSync(SESSIONS.subs, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name.replace(/\D/g, ''))
    .filter((id) => id && isSubRegistered(id));
}
