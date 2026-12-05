import makeWASocket, {
  Browsers,
  DisconnectReason,
  makeCacheableSignalKeyStore,
} from 'baileys';
import pino from 'pino';
import path from 'node:path';
import qrcode from 'qrcode-terminal';
import QRCode from 'qrcode';
import { Boom } from '@hapi/boom';
import { loadPrincipalAuth, wipePrincipalSession, isSubRegistered } from './auth.js';
import { createMessageHandler } from '#bus/handler.js';
import { logger } from '#utils/logger.js';
import { normalizePhone, botJidFromSock, isLidJid, jidToNumber } from '#utils/jid.js';
import { ROWNER, TMP_DIR } from '#config';
import db from '#db';
import { startRollCleanup } from '#services/character.js';
import { startTmpCleanup } from '#utils/tmpCleanup.js';
import { restoreSubBots, stopSubBot, findSubByUserId } from './subbot.js';
import { attachGroupEvents } from './groupEvents.js';
import { attachChannelContext } from './channelCtx.js';
import { resolveWaVersion } from '#utils/waVersion.js';

const silent = pino({ level: 'silent' });
const startedAt = Date.now();
let sock = null;
let reconnectTimer = null;
let reconnectAttempts = 0;
let replacedAttempts = 0;
let subsRestored = false;
let openedAt = Date.now();
let tmpCleanupStarted = false;
let rollCleanupStarted = false;
let pairingTimer = null;
let watchdogTimer = null;
let currentOpts = {};
let mainStatus = 'idle';
let lastOpenAt = 0;
let starting = false;
let relinkTimer = null;
let lastRelinkAt = 0;

// Si el mismo número corre como principal y como sub, WhatsApp termina
// cerrando una de las dos sesiones. Al conectar el principal se descarta
// cualquier sub-bot que use su mismo número.
async function dropDuplicateSub(num, jid = '') {
  if (!num) return false;
  if (!findSubByUserId(num)) {
    if (!isSubRegistered(num)) return false;
  }
  logger.warn(`Sub-bot duplicado con el número principal (${num}) · se cierra y borra su sesión`);
  try {
    await stopSubBot(num, { wipe: true });
  } catch (e) {
    logger.error('No se pudo cerrar el sub-bot duplicado', e);
  }
  db.saveSub(num, { role: 'principal' });
  if (jid) db.setSettings(jid, 'type', 'Principal');
  return true;
}

function scheduleRelink(opts) {
  if (relinkTimer) return;
  mainStatus = 'relinking';
  relinkTimer = setTimeout(() => {
    relinkTimer = null;
    startMainBot({ ...opts }).catch((e) => {
      logger.error('No se pudo pedir un QR nuevo', e);
      scheduleReconnect(opts, 0);
    });
  }, 3000);
}

export function getSock() {
  return sock;
}

export function getMainStatus() {
  return mainStatus;
}

function stopPairingRefresh() {
  if (pairingTimer) {
    clearInterval(pairingTimer);
    pairingTimer = null;
  }
}

function startPairingRefresh(sock, phone) {
  stopPairingRefresh();
  let hinted = false;
  const ask = async () => {
    try {
      if (sock.authState?.creds?.registered) return stopPairingRefresh();
      const code = await sock.requestPairingCode(phone);
      logger.success(`Código de emparejamiento: ${code}`);
      if (!hinted) {
        hinted = true;
        logger.info('WhatsApp › Dispositivos vinculados › Vincular dispositivo › Vincular con número de teléfono');
      }
    } catch (e) {
      logger.error('Pairing falló', e);
    }
  };
  setTimeout(ask, 2000);
  pairingTimer = setInterval(ask, 45000);
}

function scheduleReconnect(opts, code) {
  if (reconnectTimer) return;
  try {
    sock?.ev?.removeAllListeners?.('connection.update');
    sock?.ws?.close?.();
    sock?.end?.(undefined);
  } catch {}
  const replaced = code === 440;
  const loggedOut = code === 401 || code === 403 || code === DisconnectReason.loggedOut;
  if (replaced) {
    replacedAttempts += 1;
    if (replacedAttempts > 3) {
      logger.error('Otra instancia sigue usando esta sesión · cierra la otra y reinicia el bot');
      return;
    }
    logger.warn(`Otra sesión tomó esta cuenta (440) · espera ${replacedAttempts}/3`);
  } else {
    replacedAttempts = 0;
  }
  const base = replaced ? 60000 : loggedOut ? 300000 : code === 503 || code === 408 ? 8000 : 3000;
  const delay = Math.min(loggedOut ? 300000 : 60000, base * Math.max(1, reconnectAttempts));
  reconnectAttempts += 1;
  logger.info(`Reconectando en ${Math.round(delay / 1000)}s…`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    startMainBot(opts).catch((e) => {
      logger.error('Reconexión falló', e);
      scheduleReconnect(opts, 0);
    });
  }, delay);
}

export async function startMainBot(opts = {}) {
  if (starting) return sock;
  starting = true;
  currentOpts = opts;
  mainStatus = 'starting';
  try {
    return await bootSocket(opts);
  } finally {
    starting = false;
  }
}

function startWatchdog() {
  if (watchdogTimer) return;
  watchdogTimer = setInterval(() => {
    if (mainStatus !== 'closed' || reconnectTimer || starting) return;
    if (Date.now() - (lastOpenAt || startedAt) < 120000) return;
    logger.warn('Principal sin reconexión pendiente · reiniciando socket');
    startMainBot(currentOpts).catch((e) => logger.error('Watchdog del principal falló', e));
  }, 60000);
}

async function bootSocket(opts) {
  const version = await resolveWaVersion();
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
    shouldSyncHistoryMessage: () => false,
    fireInitQueries: false,
    markOnlineOnConnect: false,
    keepAliveIntervalMs: 30000,
    connectTimeoutMs: 20000,
    shouldIgnoreJid: (jid) => String(jid).endsWith('@broadcast'),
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
    if (qr) {
      const qrFile = path.join(TMP_DIR, 'whatsapp-qr.png');
      try {
        await QRCode.toFile(qrFile, qr, { width: 640, margin: 2 });
        logger.info(`QR actualizado en ${qrFile}`);
      } catch (e) {
        logger.error('No se pudo guardar el QR como imagen', e);
      }
      if (!opts.pairing) {
        logger.info('Escanea el QR con WhatsApp:');
        qrcode.generate(qr, { small: true });
      }
    }
    if (connection === 'open') {
      stopPairingRefresh();
      sock.__online = true;
      mainStatus = 'open';
      lastOpenAt = Date.now();
      reconnectAttempts = 0;
      replacedAttempts = 0;
      openedAt = Date.now();
      const jid = botJidFromSock(sock);
      db.getSettings(jid);
      const num = jidToNumber(jid);
      if (num && !isLidJid(jid)) {
        await dropDuplicateSub(num, jid);
        db.saveSub(num, { role: 'principal' });
        db.setSettings(jid, 'type', 'Principal');
      }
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
        restoreSubBots(jidToNumber(jid)).catch((e) => logger.error('Restaurar subs', e));
      }
    }
    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const loggedOut = code === 401 || code === 403 || code === DisconnectReason.loggedOut;
      stopPairingRefresh();
      sock.__online = false;
      mainStatus = 'closed';
      if (loggedOut) {
        const num = jidToNumber(botJidFromSock(sock));
        if (num) db.saveSub(num, { role: 'principal' });
        const firstLogout = Date.now() - lastRelinkAt > 10 * 60_000;
        if (firstLogout) {
          lastRelinkAt = Date.now();
          logger.error(
            'WhatsApp cerró la sesión del principal (401) · se respalda y borra la sesión inválida para pedir un QR nuevo',
          );
          try {
            wipePrincipalSession();
          } catch (e) {
            logger.error('No se pudo respaldar la sesión inválida', e);
          }
          logger.warn('Escanea el QR con WhatsApp › Dispositivos vinculados › Vincular dispositivo');
          scheduleRelink(opts);
          return;
        }
        mainStatus = 'loggedout';
        logger.error(
          'El principal sigue desvinculándose · revisa que ninguna otra instancia use la cuenta · revincular con npm run qr o npm run pair',
        );
        return;
      }
      logger.warn(`Conexión cerrada (${code}) · reintento programado`);
      if (reconnectTimer) return;
      scheduleReconnect(opts, code);
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify' && type !== 'append') return;
    const fresh = messages.filter((m) => {
      const ts = Number(m?.messageTimestamp || 0) * 1000;
      return !ts || ts >= Math.min(startedAt, openedAt) - 120000;
    });
    if (fresh.length) await onMessage(fresh);
  });

  if (opts.pairing && opts.phoneNumber) {
    const phone = normalizePhone(opts.phoneNumber);
    if (!state.creds.registered) startPairingRefresh(sock, phone);
  }

  globalThis.sock = sock;
  globalThis.conns = globalThis.conns || [];
  startWatchdog();
  return sock;
}
