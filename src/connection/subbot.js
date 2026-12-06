import makeWASocket, {
  Browsers,
  DisconnectReason,
  makeCacheableSignalKeyStore,
  proto,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import NodeCache from 'node-cache';
import qrcode from 'qrcode';
import {
  loadSubAuth,
  wipeSubSession,
  isSubRegistered,
  listSubSessionIds,
  subSessionDir,
  getPrincipalSessionNumber,
} from './auth.js';
import { createMessageHandler } from '#bus/handler.js';
import { logger } from '#utils/logger.js';
import { normalizePhone, botJidFromSock, jidToNumber, toUserJid } from '#utils/jid.js';
import db from '#db';
import { ROWNER } from '#config';
import { attachGroupEvents } from './groupEvents.js';
import { attachChannelContext } from './channelCtx.js';
import { logError } from '#utils/errorLog.js';
import { resolveWaVersion } from '#utils/waVersion.js';

const silent = pino({ level: 'silent' });
const msgStore = new Map();
const MSG_STORE_LIMIT = 500;

function cacheMessage(msg) {
  if (!msg?.key?.id || !msg?.message) return;
  msgStore.set(`${msg.key.remoteJid}:${msg.key.id}`, msg.message);
  if (msgStore.size > MSG_STORE_LIMIT) msgStore.delete(msgStore.keys().next().value);
}

const MAX_SUBS = 50;
const retries = new Map();
const replaced = new Map();
const starting = new Set();
const cooldown = new Map();
const COOLDOWN_MS = 80_000;

function principalNumberSet() {
  const nums = new Set();
  const mainJid = botJidFromSock(globalThis.sock);
  const n = jidToNumber(mainJid);
  if (n && !mainJid.endsWith('@lid')) nums.add(String(n));
  const saved = getPrincipalSessionNumber();
  if (saved) nums.add(String(saved));
  try {
    for (const s of db.getSubs()) {
      if (s.role === 'principal' && s.id) nums.add(String(s.id).replace(/\D/g, ''));
    }
  } catch (e) {
    logError('debug', 'subbot:principalNumberSet', e, {});
  }
  return nums;
}

function isPrincipalNumber(value) {
  const phone = normalizePhone(value);
  if (!phone) return false;
  if (phone === ROWNER) return true;
  return principalNumberSet().has(String(phone));
}

globalThis.conns = globalThis.conns || [];

function ensureConns() {
  if (!Array.isArray(globalThis.conns)) globalThis.conns = [];
  return globalThis.conns;
}

function formatPairingCode(code) {
  const c = String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (c.length === 8) return `${c.slice(0, 4)}-${c.slice(4)}`;
  return c;
}

function detachSock(sock) {
  if (!sock) return;
  try {
    sock.ev?.removeAllListeners?.();
  } catch (e) {
    logError('debug', 'subbot:detach:listeners', e, { userId: sock.userId });
  }
  try {
    sock.ws?.close?.();
  } catch (e) {
    logError('debug', 'subbot:detach:ws', e, { userId: sock.userId });
  }
  try {
    sock.end?.(undefined);
  } catch (e) {
    logError('debug', 'subbot:detach:end', e, { userId: sock.userId });
  }
}

function connKey(conn) {
  return conn?.sessionId || conn?.userId || jidToNumber(conn?.user?.id);
}

function upsertConn(sock) {
  const list = ensureConns();
  const id = connKey(sock);
  const idx = list.findIndex((c) => connKey(c) === id);
  if (idx >= 0) list[idx] = sock;
  else list.push(sock);
}

function connMatches(conn, id) {
  const num = String(id || '').replace(/\D/g, '');
  if (!num) return false;
  return (
    connKey(conn) === num ||
    jidToNumber(conn?.user?.id) === num ||
    jidToNumber(conn?.user?.phoneNumber) === num
  );
}

function dropConn(userId) {
  ensureConns();
  globalThis.conns = globalThis.conns.filter((c) => !connMatches(c, userId));
}

export function listLiveSubBots() {
  return ensureConns().filter((c) => c?.userId || c?.user?.id);
}

export function findSubByUserId(userId) {
  return ensureConns().find((c) => connMatches(c, userId)) || null;
}

export function countActiveSubs() {
  return listLiveSubBots().length;
}

export function canRequestSub(sender) {
  const key = jidToNumber(sender) || String(sender);
  const last = cooldown.get(key) || 0;
  const left = last + COOLDOWN_MS - Date.now();
  if (left > 0) return { ok: false, left };
  return { ok: true, left: 0 };
}

export function markSubRequest(sender) {
  cooldown.set(jidToNumber(sender) || String(sender), Date.now());
}

export async function stopSubBot(userId, { wipe = false } = {}) {
  const id = normalizePhone(userId) || String(userId || '').replace(/\D/g, '');
  if (!id) return false;
  const sock = findSubByUserId(id);
  if (sock) {
    sock.__stopping = true;
    detachSock(sock);
    dropConn(id);
  }
  retries.delete(id);
  starting.delete(id);
  if (wipe) {
    wipeSubSession(id);
    if (id !== ROWNER) db.removeSub(id);
  }
  logger.info(`Sub detenido · ${id}${wipe ? ' · sesión borrada' : ''}`);
  return true;
}

async function notifyParent(opts, content) {
  const { parentSock, chatId, quoted } = opts;
  if (!parentSock || !chatId) return null;
  try {
    const payload = typeof content === 'string' ? { text: content } : content;
    return await parentSock.sendMessage(chatId, payload, quoted ? { quoted } : undefined);
  } catch (e) {
    logger.warn(`Sub notify falló · ${e?.message || e}`);
    return null;
  }
}

export async function startSubBot(opts = {}) {
  const phone = normalizePhone(opts.phoneNumber || opts.userId || '');
  if (!phone || phone.length < 8) throw new Error('Número inválido para sub-bot');
  if (isPrincipalNumber(phone)) throw new Error('Ese número es la cuenta principal, no se inicia como sub-bot');

  if (starting.has(phone)) throw new Error('Ese sub-bot ya se está iniciando');
  if (countActiveSubs() >= MAX_SUBS && !findSubByUserId(phone) && !isSubRegistered(phone)) {
    throw new Error('No hay cupos libres para más sub-bots');
  }

  const existing = findSubByUserId(phone);
  if (existing && !opts.force) {
    throw new Error('Ese sub-bot ya está en línea');
  }
  if (existing) {
    await stopSubBot(phone, { wipe: false });
    await new Promise((r) => setTimeout(r, 600));
  }

  if (opts.pairing && !isSubRegistered(phone)) {
    wipeSubSession(phone);
  }

  starting.add(phone);
  let pairingSent = false;
  let qrSent = false;

  try {
    const version = await resolveWaVersion();
    const { state, saveCreds } = await loadSubAuth(phone);

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, silent),
      },
      logger: silent,
      printQRInTerminal: false,
      syncFullHistory: false,
      // igual que el principal: mantener los mapeos LID iniciales
      shouldSyncHistoryMessage: ({ syncType }) => syncType !== proto.HistorySync.HistorySyncType.FULL,
      fireInitQueries: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false,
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

    sock.userId = phone;
    sock.sessionId = phone;
    sock.isSubBot = true;
    sock.sessionFolder = subSessionDir(phone);
    sock.ownerJid = opts.ownerJid || toUserJid(phone);
    sock.__stopping = false;
    sock.uptime = Date.now();

    const onMessage = createMessageHandler(sock, { isSubBot: true });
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
        logError('debug', 'subbot:lidMapping', e, { phone });
      }
    });

    const createdAt = Date.now();
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify' && type !== 'append') return;
      for (const m of messages) cacheMessage(m);
      const fresh = messages.filter((m) => {
        const ts = Number(m?.messageTimestamp || 0) * 1000;
        return !ts || ts >= createdAt - 120000;
      });
      if (fresh.length) await onMessage(fresh);
    });

    sock.ev.on('connection.update', async (update) => {
      if (sock.__stopping) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr && opts.pairing && opts.phoneNumber && !pairingSent && !state.creds.registered) {
        pairingSent = true;
        try {
          await new Promise((r) => setTimeout(r, 1500));
          const raw = await sock.requestPairingCode(normalizePhone(opts.phoneNumber));
          const pretty = formatPairingCode(raw);
          const plain = String(raw).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
          await notifyParent(opts, plain);
          await notifyParent(
            opts,
            `🦈 *Pairing Code*\n› Número: *${phone}*\n› Código: *${pretty}*\n\nWhatsApp → Dispositivos vinculados → Vincular con número de teléfono.\n_Caduca rápido; si falla usa el comando otra vez._`,
          );
        } catch (e) {
          logger.error(`Pairing sub ${phone}`, e);
          await notifyParent(opts, `🦈 No pude generar el código: ${e?.message || e}`);
        }
      }

      if (qr && !opts.pairing && !qrSent) {
        qrSent = true;
        try {
          const buf = await qrcode.toBuffer(qr, { scale: 8, margin: 1 });
          const sent = await notifyParent(opts, {
            image: buf,
            caption:
              '🦈 *QR Sub-Bot*\nEscanea desde WhatsApp → Dispositivos vinculados → Vincular dispositivo.\n_No uses tu cuenta principal si puedes evitarlo._',
          });
          if (sent) {
            setTimeout(async () => {
              try {
                await opts.parentSock?.sendMessage(opts.chatId, { delete: sent.key });
              } catch (e) {
                logError('debug', 'subbot:deleteQr', e, { phone });
              }
            }, 60_000);
          }
        } catch (e) {
          logger.error(`QR sub ${phone}`, e);
          await notifyParent(opts, '🦈 QR listo en la consola del servidor.');
        }
      }

      if (connection === 'open') {
        clearTimeout(sock.__bootGuard);
        sock.__online = true;
        retries.delete(phone);
        replaced.delete(phone);
        starting.delete(phone);
        sock.userId = jidToNumber(sock.user?.id) || phone;
        sock.uptime = Date.now();
        const jid = botJidFromSock(sock);
        if (isPrincipalNumber(jidToNumber(jid))) {
          logger.warn(`Sub ${phone} usa el número del bot principal · sesión descartada`);
          sock.__stopping = true;
          detachSock(sock);
          dropConn(phone);
          wipeSubSession(phone);
          db.removeSub(phone);
          return;
        }
        const settings = db.getSettings(jid);
        db.setSettings(jid, 'type', 'Sub');
        if (!settings.owner && sock.ownerJid) db.setSettings(jid, 'owner', sock.ownerJid);
        db.saveSub(jidToNumber(jid) || phone, { owner: sock.ownerJid || '', role: 'sub' });
        upsertConn(sock);
        logger.success(`Sub conectada · ${jid}`);
        if (opts.notifyConnect !== false) {
          await notifyParent(opts, `🦈 Socket *Sub* en línea.\n› ${jid}`);
        }
      }

      if (connection === 'close') {
        clearTimeout(sock.__bootGuard);
        const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
        sock.__online = false;
        detachSock(sock);
        dropConn(phone);
        starting.delete(phone);

        if (sock.__stopping) return;
        if (isPrincipalNumber(phone)) {
          logger.warn(`Sub ${phone} duplicado del principal · no se reconecta`);
          return;
        }

        if (code === 440 || code === DisconnectReason.connectionReplaced) {
          const n = (replaced.get(phone) || 0) + 1;
          replaced.set(phone, n);
          if (n > 3) {
            logger.error(`Sub ${phone}: otra instancia usa su sesión · no reintento`);
            return;
          }
          logger.warn(`Sub ${phone}: sesión reemplazada (440) · reintento en 60s (${n}/3)`);
          setTimeout(() => {
            startSubBot({
              ...opts,
              force: true,
              notifyConnect: false,
              pairing: false,
            }).catch((e) => logger.error(`Reintento sub ${phone}`, e));
          }, 60000);
          return;
        }

        // Pairing pendiente: esperar a que la persona escriba el código es
        // normal, no un socket muerto. Al caducar o cortarse se pide otro en
        // vez de abandonar el emparejamiento.
        if (opts.pairing && !sock.authState?.creds?.registered) {
          logger.warn(`Pairing sub ${phone} cortado (${code}) · se pide otro código`);
          starting.delete(phone);
          notifyParent(opts, '🦈 El código caducó · generando otro…').catch(() => {});
          setTimeout(() => {
            startSubBot({ ...opts, force: true, notifyConnect: false }).catch((e) =>
              logger.error(`Reintento pairing sub ${phone}`, e),
            );
          }, 3000);
          return;
        }

                const loggedOut = code === DisconnectReason.loggedOut || code === 401 || code === 403;
        if (loggedOut) {
          wipeSubSession(phone);
          db.removeSub(phone);
          retries.delete(phone);
          logger.warn(`Sub ${phone} desvinculado (${code}) · sesión borrada, hay que revincularlo`);
          return;
        }

        // Fallos de red (500/428/503/…): no se abandona la sesión, se reintenta
        // siempre con espera creciente mientras el principal siga sin vincular.
        const attempt = (retries.get(phone) || 0) + 1;
        retries.set(phone, attempt);
        const base = code === 500 || code === 428 || code === 503 ? 1200 : 3000;
        const delay = Math.min(60_000, base * Math.min(attempt, 20));
        logger.warn(`Sub ${phone} cerró (${code}) · reintento en ${Math.round(delay / 1000)}s (intento ${attempt})`);
        setTimeout(() => {
          startSubBot({
            ...opts,
            force: true,
            notifyConnect: false,
            pairing: false,
          }).catch((e) => logger.error(`Reintento sub ${phone}`, e));
        }, delay);
      }
    });

    // Si el sub queda en 'connecting' para siempre (handshake que nunca abre ni
    // cierra), antes se quedaba fuera para siempre: `starting` bloqueaba los
    // reintentos. Este guard lo devuelve a la vida sin reiniciar el proceso.
    // En pairing no aplica: el socket espera a que la persona escriba el código.
    if (!(opts.pairing && !state.creds.registered)) {
      sock.__bootGuard = setTimeout(() => {
        if (sock.__online || sock.__stopping || !starting.has(phone)) return;
        logger.warn(`Sub ${phone} no abrió en 120s · se descarta el socket y se reintenta`);
        detachSock(sock);
        dropConn(phone);
        starting.delete(phone);
        startSubBot({ ...opts, force: true, notifyConnect: false, pairing: false }).catch((e) =>
          logger.error(`Reintento sub ${phone}`, e),
        );
      }, 120_000);
      sock.__bootGuard.unref?.();
    }

    upsertConn(sock);
    return sock;
  } catch (e) {
    starting.delete(phone);
    throw e;
  }
}

export async function restoreSubBots(principalNumber = '') {
  const ids = new Set(listSubSessionIds());
  for (const s of db.getSubs()) {
    if (s.role !== 'principal') ids.add(s.id);
  }
  for (const id of ids) {
    if (isPrincipalNumber(id)) continue;
    if (principalNumber && normalizePhone(id) === String(principalNumber)) continue;
    if (findSubByUserId(id)) continue;
    if (!isSubRegistered(id)) continue;
    try {
      logger.info(`Restaurando sub · ${id}`);
      await startSubBot({
        phoneNumber: id,
        userId: id,
        pairing: false,
        notifyConnect: false,
        ownerJid: toUserJid(id),
      });
      await new Promise((r) => setTimeout(r, 2500));
    } catch (e) {
      logger.error(`No se restauró sub ${id}`, e);
    }
  }
}
