import { fetchLatestBaileysVersion, fetchLatestWaWebVersion } from '@whiskeysockets/baileys';
import { logError } from '#utils/errorLog.js';

// Cabeceras mínimas para que web.whatsapp.com/sw.js no responda 400.
const WA_WEB_HEADERS = {
  accept: '*/*',
  'accept-language': 'en-US,en;q=0.9',
  'sec-fetch-site': 'none',
  'sec-fetch-mode': 'cors',
  'sec-fetch-dest': 'empty',
  'user-agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

// Última revisión conocida de WhatsApp Web; solo se usa sin red.
// WhatsApp responde 405 Connection Failure cuando la versión está vieja.
const FALLBACK_VERSION = [2, 3000, 1057574009];

let cached = null;

export function resetWaVersionCache() {
  cached = null;
}

export async function resolveWaVersion() {
  if (cached) return cached;
  try {
    const res = await fetchLatestWaWebVersion({ headers: WA_WEB_HEADERS });
    if (res?.isLatest && Array.isArray(res.version) && res.version.length === 3) {
      cached = res.version;
      return cached;
    }
    logError('debug', 'waVersion:webNoLatest', res?.error, {});
  } catch (e) {
    logError('debug', 'waVersion:web', e, {});
  }
  try {
    const res = await fetchLatestBaileysVersion();
    if (res?.isLatest && Array.isArray(res.version) && res.version.length === 3) {
      cached = res.version;
      return cached;
    }
  } catch (e) {
    logError('debug', 'waVersion:baileys', e, {});
  }
  cached = FALLBACK_VERSION;
  return cached;
}
