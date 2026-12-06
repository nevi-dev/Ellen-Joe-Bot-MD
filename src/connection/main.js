import makeWASocket, {
  Browsers,
  DisconnectReason,
  makeCacheableSignalKeyStore,
  proto,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import NodeCache from 'node-cache';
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
const msgStore = new Map();
const MSG_STORE_LIMIT = 500;

// Baileys pide `getMessage` al reintentar la desencriptación de un mensaje.
// Sin esta caché los reintentos devuelven vacío y WhatsApp termina cerrando
// la sesión por mensajes que nunca se pudieron leer.
function cacheMessage(msg) {
  if (!msg?.key?.id || !msg?.message) return;
  msgStore.set(`${msg.key.remoteJid}:${msg.key.id}`, msg.message);
  if (msgStore.size > MSG_STORE_LIMIT) msgStore.delete(msgStore.keys().next().value);
}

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
let bootStartedAt = 0;
let wsClosedStreak = 0;
let pairingPending = false;
let lastQrAt = 0;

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
  db.setPrincipalSub(num);
  if (jid) db.setSettings(jid, 'type', 'Principal');
  return true;
}

// Baileys 7 puede devolver el JID propio como @lid (sin teléfono). Si eso pasa,
// el número del principal se resolvía vacío y se saltaba el cierre del sub-bot
// duplicado (dos sockets con la misma cuenta = mensajes que se pierden).
async function resolvePrincipalNumber(sock, jid = '') {
  if (jid && !isLidJid(jid)) {
    const num = jidToNumber(jid);
    if (num) return num;
  }
  const phone = normalizePhone(sock?.user?.phoneNumber || '');
  if (phone) return phone;
  try {
    const lid = sock?.user?.lid || (isLidJid(jid) ? jid : '');
    const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(lid);
    const num = jidToNumber(pn || '');
    if (num) return num;
  } catch {
    // sin mapeo LID→PN disponible todavía
  }
  return '';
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
  // WhatsApp recicla los streams (~cada 50 min) y corta con 500; estos cortes
  // son normales y deben volver lo antes posible, no convertirse en una espera
  // de minutos con el bot mudo.
  const base = replaced ? 60000 : loggedOut ? 300000 : code === 503 || code === 408 ? 8000 : code === 500 || code === 428 ? 1200 : 2500;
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
  bootStartedAt = Date.now();
  try {
    return await bootSocket(opts);
  } finally {
    starting = false;
  }
}

// Este watchdog cubre los tres estados en los que el principal se quedaba mudo
// para siempre: socket que nunca abre (status 'starting' eterno), socket que se
// cree conectado con el websocket cerrado y caída sin reintento programado.
function startWatchdog() {
  if (watchdogTimer) return;
  watchdogTimer = setInterval(() => {
    if (reconnectTimer) return;

    // En modo pairing el socket espera a que una persona escriba el código en
    // su teléfono (y el código se refresca cada 45 s). No es un arranque
    // colgado: si el watchdog lo cortaba a los 100 s, el emparejamiento moría
    // justo cuando el usuario iba a meter el código.
    if (pairingPending) return;
    // Mientras no haya sesión vinculada el socket solo espera a que alguien
    // escanee el QR. Matarlo cada 100 s solo rota el código sin necesidad y
    // llena el log de "no abrió"; si el QR deja de refrescarse, el guard vuelve
    // a aplicar.
    if (!sock?.authState?.creds?.registered && Date.now() - lastQrAt < 120000) return;

    if (mainStatus === 'starting' && Date.now() - bootStartedAt > 100000) {
      logger.error('El principal no abrió en 100s · se descarta el socket y se reintenta');
      starting = false;
      try {
        sock?.ws?.close?.();
        sock?.end?.(new Boom('Arranque colgado', { statusCode: DisconnectReason.connectionLost }));
      } catch {}
      scheduleReconnect(currentOpts, DisconnectReason.connectionLost);
      return;
    }

    if (mainStatus === 'open' && !sock?.ws?.isOpen) {
      wsClosedStreak += 1;
      if (wsClosedStreak >= 2) {
        wsClosedStreak = 0;
        logger.warn('El principal se cree conectado pero el websocket está cerrado · reconectando');
        sock.__online = false;
        mainStatus = 'closed';
        scheduleReconnect(currentOpts, 500);
      }
      return;
    }
    wsClosedStreak = 0;

    if (mainStatus !== 'closed' || starting) return;
    if (Date.now() - (lastOpenAt || startedAt) < 120000) return;
    logger.warn('Principal sin reconexión pendiente · reiniciando socket');
    startMainBot(currentOpts).catch((e) => logger.error('Watchdog del principal falló', e));
  }, 15000);
  watchdogTimer.unref?.();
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
    // No cortar TODA la sincronización: sin ella Baileys no recibe los mapeos
    // LID↔teléfono iniciales y termina con sesiones desincronizadas (Bad MAC) y
    // mensajes que nunca llegan. El default solo excluye el historial FULL.
    shouldSyncHistoryMessage: ({ syncType }) => syncType !== proto.HistorySync.HistorySyncType.FULL,
    fireInitQueries: false,
    markOnlineOnConnect: false,
    generateHighQualityLinkPreview: true,
    keepAliveIntervalMs: 30000,
    connectTimeoutMs: 20000,
    retryRequestDelayMs: 3000,
    defaultQueryTimeoutMs: 60000,
    transactionOpts: { maxCommitRetries: 10, delayBetweenTriesMs: 3000 },
    emitOwnEvents: false,
    msgRetryCounterCache: new NodeCache({ stdTTL: 3600, checkperiod: 600, useClones: false }),
    getMessage: async (key) => msgStore.get(`${key.remoteJid}:${key.id}`),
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
      lastQrAt = Date.now();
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
      pairingPending = false;
      sock.__online = true;
      mainStatus = 'open';
      wsClosedStreak = 0;
      lastOpenAt = Date.now();
      reconnectAttempts = 0;
      replacedAttempts = 0;
      openedAt = Date.now();
      const jid = botJidFromSock(sock);
      db.getSettings(jid);
      const num = await resolvePrincipalNumber(sock, jid);
      if (num) {
        const pnJid = `${num}@s.whatsapp.net`;
        await dropDuplicateSub(num, pnJid);
        db.setPrincipalSub(num);
        db.setSettings(jid, 'type', 'Principal');
        db.setSettings(pnJid, 'type', 'Principal');
      }
      // WhatsApp no entregaba tráfico *en vivo* al principal mientras el
      // servidor lo seguía viendo "offline": solo llegaban lotes `append` con
      // mensajes viejos y el chat quedaba mudo. Anunciar presencia al abrir
      // marca el stream como activo y destraba la entrega.
      sock.sendPresenceUpdate('available').catch((e) => logger.debug('principal:presencia', e));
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
      if (opts.pairing && !sock.authState?.creds?.registered) {
        // El código caducó o el intento se cortó: se vuelve a pedir otro sin
        // borrar nada ni entrar en el estado muerto de 'loggedout'.
        pairingPending = true;
        reconnectAttempts = 0;
        logger.warn(`Pairing cortado (${code}) · pidiendo otro código…`);
        scheduleReconnect(opts, 0);
        return;
      }
      if (loggedOut) {
        const num = jidToNumber(botJidFromSock(sock));
        if (num) db.demotePrincipal(num);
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
    for (const m of messages) cacheMessage(m);
    const cutoff = Math.min(startedAt, openedAt) - 120000;
    const fresh = messages.filter((m) => {
      const ts = Number(m?.messageTimestamp || 0) * 1000;
      return !ts || ts >= cutoff;
    });
    if (fresh.length) await onMessage(fresh);
  });

  if (opts.pairing && opts.phoneNumber) {
    const phone = normalizePhone(opts.phoneNumber);
    pairingPending = !state.creds.registered;
    if (pairingPending) startPairingRefresh(sock, phone);
  } else {
    pairingPending = false;
  }

  globalThis.sock = sock;
  globalThis.conns = globalThis.conns || [];
  startWatchdog();
  return sock;
}
