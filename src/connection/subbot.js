import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from 'baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import qrcode from 'qrcode';
import { loadSubAuth, wipeSubSession, isSubRegistered, listSubSessionIds, subSessionDir } from './auth.js';
import { createMessageHandler } from '#bus/handler.js';
import { logger } from '#utils/logger.js';
import { normalizePhone, botJidFromSock, jidToNumber, toUserJid } from '#utils/jid.js';
import db from '#db';
import { attachGroupEvents } from './groupEvents.js';
import { attachChannelContext } from './channelCtx.js';
import { logError } from '#utils/errorLog.js';

const silent = pino({ level: 'silent' });
const MAX_FAILS = 5;
const MAX_SUBS = 50;
const retries = new Map();
const starting = new Set();
const cooldown = new Map();
const COOLDOWN_MS = 80_000;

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

function upsertConn(sock) {
  const list = ensureConns();
  const id = sock.userId || jidToNumber(sock.user?.id);
  const idx = list.findIndex((c) => (c.userId || jidToNumber(c.user?.id)) === id);
  if (idx >= 0) list[idx] = sock;
  else list.push(sock);
}

function dropConn(userId) {
  const id = String(userId || '').replace(/\D/g, '');
  ensureConns();
  globalThis.conns = globalThis.conns.filter((c) => (c.userId || jidToNumber(c.user?.id)) !== id);
}

export function listLiveSubBots() {
  return ensureConns().filter((c) => c?.userId || c?.user?.id);
}

export function findSubByUserId(userId) {
  const id = String(userId || '').replace(/\D/g, '');
  return ensureConns().find((c) => (c.userId || jidToNumber(c.user?.id)) === id) || null;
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
  if (wipe) wipeSubSession(id);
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
    const { version } = await fetchLatestBaileysVersion();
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
      markOnlineOnConnect: false,
      browser: Browsers.ubuntu('Chrome'),
    });

    sock.userId = phone;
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

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify' && type !== 'append') return;
      await onMessage(messages);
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
        retries.delete(phone);
        starting.delete(phone);
        sock.userId = jidToNumber(sock.user?.id) || phone;
        sock.uptime = Date.now();
        const jid = botJidFromSock(sock);
        const settings = db.getSettings(jid);
        db.setSettings(jid, 'type', 'Sub');
        if (!settings.owner && sock.ownerJid) db.setSettings(jid, 'owner', sock.ownerJid);
        upsertConn(sock);
        logger.success(`Sub conectada · ${jid}`);
        if (opts.notifyConnect !== false) {
          await notifyParent(opts, `🦈 Socket *Sub* en línea.\n› ${jid}`);
        }
      }

      if (connection === 'close') {
        const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
        detachSock(sock);
        dropConn(phone);
        starting.delete(phone);

        if (sock.__stopping) return;

        const loggedOut = code === DisconnectReason.loggedOut || code === 401 || code === 403;
        if (loggedOut) {
          const n = (retries.get(phone) || 0) + 1;
          retries.set(phone, n);
          if (n >= MAX_FAILS) {
            wipeSubSession(phone);
            retries.delete(phone);
            logger.warn(`Sub ${phone} purgado tras logout / ${n} fallos`);
            return;
          }
        }

        if (code === DisconnectReason.loggedOut) {
          wipeSubSession(phone);
          retries.delete(phone);
          logger.warn(`Sub ${phone} loggedOut · sesión borrada`);
          return;
        }

        const attempt = (retries.get(phone) || 0) + 1;
        retries.set(phone, attempt);
        if (attempt >= MAX_FAILS) {
          wipeSubSession(phone);
          retries.delete(phone);
          logger.warn(`Sub ${phone} sin reconectar tras ${attempt} intentos`);
          return;
        }

        logger.warn(`Sub ${phone} cerró (${code}) · reintento ${attempt}/${MAX_FAILS}`);
        setTimeout(() => {
          startSubBot({
            ...opts,
            force: true,
            notifyConnect: false,
            pairing: false,
          }).catch((e) => logger.error(`Reintento sub ${phone}`, e));
        }, 4000);
      }
    });

    upsertConn(sock);
    return sock;
  } catch (e) {
    starting.delete(phone);
    throw e;
  }
}

export async function restoreSubBots() {
  const ids = listSubSessionIds();
  for (const id of ids) {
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
