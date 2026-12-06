// Adaptador para que los avisos de @whiskeysockets/baileys (watchdog de stream,
// caché) salgan por el logger del bot y queden en data/logs/errors-*.ndjson.
import { logger } from './logger.js';

function format(args = []) {
  const parts = [];
  for (const a of args) {
    if (a == null) continue;
    if (typeof a === 'string') parts.push(a);
    else if (a instanceof Error) parts.push(a.message);
    else if (typeof a === 'object') {
      const { err, error, ...rest } = a;
      if (err || error) parts.push((err || error)?.message || String(err || error));
      const keys = Object.keys(rest);
      if (keys.length) {
        try {
          parts.push(JSON.stringify(rest).slice(0, 300));
        } catch {}
      }
    } else parts.push(String(a));
  }
  return parts.join(' · ');
}

const adapter = {
  level: 'error',
  child: () => adapter,
  trace() {},
  debug() {},
  info() {},
  warn: (...args) => logger.warn(`[ellen-bails] ${format(args)}`),
  error: (...args) => logger.error(`[ellen-bails] ${format(args)}`),
};

export function ellenLogger(label = 'principal') {
  return {
    ...adapter,
    warn: (...args) => logger.warn(`[ellen-bails:${label}] ${format(args)}`),
    error: (...args) => logger.error(`[ellen-bails:${label}] ${format(args)}`),
  };
}

export default ellenLogger;
