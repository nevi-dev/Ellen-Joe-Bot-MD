import makeWASocket, { Browsers, makeCacheableSignalKeyStore } from '@nevi-dev/Ellen-Bails';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import { loadPrincipalAuth } from '../src/connection/auth.js';
import { resolveWaVersion } from '../src/utils/waVersion.js';

const logger = pino({ level: 'warn' });
const { state, saveCreds } = await loadPrincipalAuth();
const version = await resolveWaVersion();
console.log('creds.registered:', state.creds.registered, 'me:', state.creds.me?.id || '(sin me)');
console.log('versión WA:', JSON.stringify(version));

const sock = makeWASocket({
  version,
  auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
  logger,
  printQRInTerminal: false,
  syncFullHistory: false,
  shouldSyncHistoryMessage: () => false,
  fireInitQueries: false,
  markOnlineOnConnect: false,
  keepAliveIntervalMs: 30000,
  connectTimeoutMs: 20000,
  browser: Browsers.ubuntu('Chrome'),
});

sock.ev.on('creds.update', saveCreds);
sock.ev.on('connection.update', (u) => {
  console.log('\n[update]', JSON.stringify({ connection: u.connection, hasQr: Boolean(u.qr), isNewLogin: u.isNewLogin }));
  if (u.lastDisconnect) {
    const err = u.lastDisconnect.error;
    const boom = new Boom(err);
    console.log('lastDisconnect statusCode:', boom.output?.statusCode);
    console.log('lastDisconnect message:', err?.message || String(err));
    if (err?.output?.payload) console.log('payload:', JSON.stringify(err.output.payload));
    if (err?.data) console.log('data:', JSON.stringify(err.data));
    console.log('stack:', String(err?.stack || '').split('\n').slice(0, 4).join('\n'));
  }
  if (u.connection === 'open') {
    console.log('ABIERTA ·', sock.user?.id);
    setTimeout(() => process.exit(0), 1500);
  }
  if (u.connection === 'close') setTimeout(() => process.exit(0), 500);
});

setTimeout(() => {
  console.log('timeout de diagnóstico (sin open/close)');
  process.exit(2);
}, 25000);
