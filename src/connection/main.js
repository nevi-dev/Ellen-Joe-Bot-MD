import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from 'baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { Boom } from '@hapi/boom';
import { loadPrincipalAuth } from './auth.js';
import { createMessageHandler } from '#bus/handler.js';
import { logger } from '#utils/logger.js';
import { normalizePhone, botJidFromSock } from '#utils/jid.js';
import db from '#db';
import { startRollCleanup } from '#services/character.js';
import { startTmpCleanup } from '#utils/tmpCleanup.js';
import { restoreSubBots } from './subbot.js';
import { attachGroupEvents } from './groupEvents.js';
import { attachChannelContext } from './channelCtx.js';

const silent = pino({ level: 'silent' });
let sock = null;
let reconnecting = false;
let subsRestored = false;
let tmpCleanupStarted = false;
let rollCleanupStarted = false;

export function getSock() {
  return sock;
}

export async function startMainBot(opts = {}) {
  const { version } = await fetchLatestBaileysVersion();
  const { state, saveCreds } = await loadPrincipalAuth();

  sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, silent),
    },
    logger: silent,
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: false,
    browser: Browsers.ubuntu('Chrome'),
  });

  const onMessage = createMessageHandler(sock, { isSubBot: false });
  attachGroupEvents(sock);
  attachChannelContext(sock);

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('lid-mapping.update', (mapping) => {
    try {
      if (Array.isArray(mapping)) {
        for (const m of mapping) {
          if (m?.lid && m?.pn) db.linkLidUser(m.lid.includes('@') ? m.lid : `${m.lid}@lid`, m.pn);
        }
      } else if (mapping?.lid && mapping?.pn) {
        db.linkLidUser(mapping.lid.includes('@') ? mapping.lid : `${mapping.lid}@lid`, mapping.pn);
      }
    } catch (e) {
      logger.error('lid-mapping.update', e);
    }
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr && !opts.pairing) {
      logger.info('Escanea el QR con WhatsApp:');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      reconnecting = false;
      const jid = botJidFromSock(sock);
      db.getSettings(jid);
      logger.success(`Conectada · ${jid}`);
      if (!rollCleanupStarted) {
        rollCleanupStarted = true;
        startRollCleanup();
      }
      if (!tmpCleanupStarted) {
        tmpCleanupStarted = true;
        startTmpCleanup();
      }
      if (!subsRestored) {
        subsRestored = true;
        restoreSubBots().catch((e) => logger.error('Restaurar subs', e));
      }
    }
    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      logger.warn(`Conexión cerrada (${code}) · reintento: ${shouldReconnect}`);
      if (shouldReconnect && !reconnecting) {
        reconnecting = true;
        setTimeout(() => startMainBot(opts), 3000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify' && type !== 'append') return;
    await onMessage(messages);
  });

  if (opts.pairing && opts.phoneNumber) {
    const phone = normalizePhone(opts.phoneNumber);
    if (!state.creds.registered) {
      setTimeout(async () => {
        try {
          const code = await sock.requestPairingCode(phone);
          logger.success(`Código de emparejamiento: ${code}`);
        } catch (e) {
          logger.error('Pairing falló', e);
        }
      }, 2000);
    }
  }

  globalThis.sock = sock;
  globalThis.conns = globalThis.conns || [];
  return sock;
}
