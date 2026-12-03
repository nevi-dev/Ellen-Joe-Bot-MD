import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '#config';

const LOG_DIR = path.join(DATA_DIR, 'logs');
let stream = null;
let currentDay = '';

function today() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Bogota' });
}

function openStream() {
  const day = today();
  if (stream && currentDay === day) return stream;
  if (stream) {
    try {
      stream.end();
    } catch {}
    stream = null;
  }
  fs.mkdirSync(LOG_DIR, { recursive: true });
  currentDay = day;
  stream = fs.createWriteStream(path.join(LOG_DIR, `errors-${day}.ndjson`), { flags: 'a' });
  stream.on('error', () => {
    stream = null;
  });
  return stream;
}

function describe(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (value instanceof Error) return value.message;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function logError(level, scope, error, meta) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    scope: String(scope || 'general'),
    message: describe(error),
    stack: error instanceof Error ? error.stack || null : null,
    meta: meta || null,
  };
  try {
    openStream().write(`${JSON.stringify(entry)}\n`);
  } catch {}
  return entry;
}

export function errorCountToday() {
  try {
    const file = path.join(LOG_DIR, `errors-${today()}.ndjson`);
    if (!fs.existsSync(file)) return 0;
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length;
  } catch {
    return 0;
  }
}

export function installProcessHandlers() {
  process.on('unhandledRejection', (reason) => {
    logError('error', 'unhandledRejection', reason);
  });
  process.on('uncaughtException', (error) => {
    logError('fatal', 'uncaughtException', error);
  });
  return true;
}

export const LOG_PATH = LOG_DIR;
