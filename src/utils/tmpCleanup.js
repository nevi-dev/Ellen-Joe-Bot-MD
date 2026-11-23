import fs from 'node:fs';
import path from 'node:path';
import { TMP_DIR } from '#config';
import { logger } from '#utils/logger.js';
import { logError } from '#utils/errorLog.js';

const MAX_AGE_MS = 1000 * 60 * 60;

export function cleanTmp(maxAgeMs = MAX_AGE_MS) {
  try {
    fs.mkdirSync(TMP_DIR, { recursive: true });
    const now = Date.now();
    for (const name of fs.readdirSync(TMP_DIR)) {
      const full = path.join(TMP_DIR, name);
      try {
        const st = fs.statSync(full);
        if (!st.isFile()) continue;
        if (now - st.mtimeMs > maxAgeMs) fs.unlinkSync(full);
      } catch (e) {
        logError('debug', 'tmpCleanup:unlink', e, { file: full });
      }
    }
  } catch (e) {
    logger.warn(`tmp cleanup: ${e.message}`);
  }
}

export function startTmpCleanup(intervalMs = 1000 * 60 * 30) {
  cleanTmp();
  const id = setInterval(() => cleanTmp(), intervalMs);
  if (typeof id.unref === 'function') id.unref();
  return id;
}
