import path from 'node:path';
import fs from 'node:fs';
import { SESSIONS } from '#config';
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

export function wipePrincipalSession() {
  wipeSessionAt(SESSIONS.principal, 'auth.db');
}

export function wipeSubSession(userId) {
  const dir = subSessionDir(userId);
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
