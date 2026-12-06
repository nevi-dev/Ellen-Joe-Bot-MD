import db from '#db';
import { PREFIXES } from '#config';
import { parseCommand } from '#utils/text.js';
import { logger } from '#utils/logger.js';
import { getCommand, hooks } from '#registry/registry.js';
import { serializeMessage } from './serialize.js';
import { resolvePermissions, assertCommandAccess, ensureUserName } from './permissions.js';
import {
  botJidFromSock,
  cleanJid,
  isConfiguredBotOnline,
  isLidJid,
  isThisPrimaryBot,
  resolveJidAsync,
  resolveActionJid,
  isPhoneJid,
  jidToNumber,
} from '#utils/jid.js';
import { getGroupMeta, getGroupParticipants } from '#utils/groupMetaCache.js';
import { resolveUserIdentityForSender, mentionToSend, invalidateLidCache } from '#utils/lidUser.js';

const pending = [];
const MAX_ACTIVE = 4;
// Un comando colgado (descarga, IA, API externa) no puede acaparar los slots
// para siempre: con los 4 ocupados el bot quedaba mudo aunque el socket
// estuviera perfectamente conectado.
const TASK_TIMEOUT_MS = 120_000;
let active = 0;

function runTask(task) {
  let timer = null;
  return Promise.race([
    Promise.resolve().then(task),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`tarea colgada +${TASK_TIMEOUT_MS / 1000}s`)), TASK_TIMEOUT_MS);
      timer.unref?.();
    }),
  ]).finally(() => clearTimeout(timer));
}

function drain() {
  while (active < MAX_ACTIVE && pending.length) {
    const task = pending.shift();
    active += 1;
    runTask(task)
      .catch((e) => logger.error('Error procesando mensaje', e))
      .finally(() => {
        active -= 1;
        drain();
      });
  }
}

function schedule(task) {
  pending.push(task);
  drain();
}

export function isBotOffInChat(chat, chatId, botJid) {
  return Number(chat?.isBanned) === 1 || db.isBotOff(chatId, botJid);
}

export function createMessageHandler(sock, { isSubBot = false } = {}) {
  return async (messages) => {
    for (const raw of messages) {
      schedule(() => processOne(sock, raw, { isSubBot }));
    }
  };
}

async function processOne(sock, raw, opts) {
  if (!raw?.message) return;
  if (raw.key?.remoteJid === 'status@broadcast') return;
  if (raw.key?.fromMe && sock?.__ellenSentIds?.has(raw.key.id)) return;

  const msg = serializeMessage(sock, raw);
  const botJid = botJidFromSock(sock);
  const settings = db.getSettings(botJid);

  let groupMetadata = null;
  let participants = [];
  if (msg.isGroup) {
    groupMetadata = await getGroupMeta(sock, msg.chat);
    // Una sola caché de participantes (la de groupMetaCache), que sí se
    // invalida cuando alguien es promovido o degradado. Antes había una segunda
    // caché local de 60s aquí y por eso decía "no eres admin" al recién
    // promovido.
    participants = await getGroupParticipants(sock, msg.chat);

    for (const p of participants) {
      const lid = p.lid ? cleanJid(p.lid) : '';
      const phone = p.phoneNumber ? cleanJid(p.phoneNumber) : (p.id && !isLidJid(p.id) ? cleanJid(p.id) : '');
      if (lid && phone) db.linkLid(lid, phone);
    }

  }

  const senderLid = isLidJid(msg.sender) ? cleanJid(msg.sender) : cleanJid(msg.senderLid || '');
  if (senderLid && isPhoneJid(msg.sender)) {
    db.linkLidUser(senderLid, msg.sender);
    invalidateLidCache(senderLid);
  }
  if (isLidJid(msg.sender)) {
    const realJid = await resolveJidAsync(msg.sender, sock, participants);
    if (realJid && !isLidJid(realJid)) {
      db.linkLidUser(msg.sender, realJid);
      invalidateLidCache(msg.sender);
      msg.sender = realJid;
      msg.senderNum = realJid.split('@')[0];
    }
  }

  const identity = resolveUserIdentityForSender(sock, msg.sender, participants, groupMetadata);
  if (senderLid && !identity.lid) identity.lid = senderLid;
  msg.senderIdentity = identity.userId || 'unknown';
  msg.senderLid = identity.lid || null;
  msg.senderRealJid = identity.realJid || null;

  if (identity.lid && identity.realJid && !isLidJid(identity.realJid)) {
    db.migrateUserLidToReal(identity.lid, identity.realJid);
    msg.sender = identity.realJid;
    msg.senderNum = identity.realJid.split('@')[0];
  }

  if (identity.lid) {
    const cc = identity.realJid ? db.countryCodeFromJid(identity.realJid) : 'XX';
    db.setUserInternalMeta(identity.realJid || msg.sender, identity.lid, cc);
  }

  ensureUserName(msg.sender, msg.pushName);

  const perms = resolvePermissions({
    sock,
    sender: msg.sender,
    isGroup: msg.isGroup,
    participants,
    settings,
  });

  const chat = db.getChat(msg.chat);
  // Apagado POR BOT: isBanned queda como apagado global heredado.
  const botOff = isBotOffInChat(chat, msg.chat, botJid);
  if (botOff && !perms.isOwner) {
    const adminToggle =
      perms.isAdmin && /^[./#!]\s*(bot|boton|botoff|botapagar|botencender)\b/i.test(msg.text || '');
    if (!adminToggle) return;
  }

  const ctxBase = {
    sock,
    msg,
    db,
    settings,
    chat,
    groupMetadata,
    participants,
    isGroup: msg.isGroup,
    isRowner: perms.isRowner,
    isOwner: perms.isOwner,
    isAdmin: perms.isAdmin,
    botAdmin: perms.botAdmin,
    botJid,
    isSubBot: opts.isSubBot,
  };

  for (const h of hooks) {
    if (h.all) {
      try {
        await h.all(ctxBase);
      } catch (e) {
        logger.error(`hook all ${h.key}`, e);
      }
    }
  }

  const prefixes = Array.isArray(settings.prefix) && settings.prefix.length ? settings.prefix : PREFIXES;
  const parsed = parseCommand(msg.text, prefixes);
  if (!parsed) return;

  if (settings.self && !perms.isOwner && !msg.fromMe) return;

  const primaryCommand =
    parsed.command === 'setprimary' || parsed.command === 'primario' || parsed.command === 'resetprimary';
  const primaryExempt = primaryCommand && (perms.isAdmin || perms.isRowner);
  if (
    msg.isGroup &&
    chat.primaryBot &&
    !primaryExempt &&
    isConfiguredBotOnline(chat.primaryBot) &&
    !isThisPrimaryBot(chat.primaryBot, sock, { subBotNumber: sock?.userId })
  ) {
    return;
  }

  if (msg.isGroup && chat.adminonly && !perms.isAdmin && !perms.isOwner) return;

  const cuMuted = db.getChatUser(msg.chat, msg.sender);
  if (cuMuted.muted && !perms.isAdmin && !perms.isOwner) return;

  for (const h of hooks) {
    if (h.before) {
      try {
        const stop = await h.before({ ...ctxBase, match: parsed });
        if (stop === true) return;
      } catch (e) {
        logger.error(`hook before ${h.key}`, e);
      }
    }
  }

  const cmd = getCommand(parsed.command);
  if (!cmd) {
    if (parsed.prefix === '') return;
    logger.message({
      botJid,
      pushName: msg.pushName,
      sender: msg.sender,
      isGroup: msg.isGroup,
      groupName: groupMetadata?.subject,
      chat: msg.chat,
      command: `${parsed.prefix}${parsed.command}`,
      status: 'inexistente',
    });
    try {
      await msg.reply(
        `🦈 El comando *${parsed.prefix}${parsed.command}* no existe.\n› Prueba *${parsed.prefix}menu* o *${parsed.prefix}help* para ver la lista.`,
      );
    } catch (e) {
      logger.debug('handler:comandoInexistente', e);
    }
    return;
  }

  // Verificación de admin a prueba de caché: si el mensaje llegó justo después
  // de una promoción y la caché aún no se enteró, se consulta el grupo en vivo
  // antes de negar el comando.
  if (
    msg.isGroup &&
    (cmd.admin || cmd.botAdmin) &&
    (!perms.isAdmin || (cmd.botAdmin && !perms.botAdmin))
  ) {
    try {
      const fresh = await getGroupParticipants(sock, msg.chat, { fresh: true });
      if (fresh?.length) {
        const retry = resolvePermissions({
          sock,
          sender: msg.sender,
          isGroup: msg.isGroup,
          participants: fresh,
          settings,
        });
        perms.isAdmin = retry.isAdmin;
        perms.botAdmin = retry.botAdmin;
        participants = fresh;
        ctxBase.participants = fresh;
        ctxBase.isAdmin = retry.isAdmin;
        ctxBase.botAdmin = retry.botAdmin;
      }
    } catch (e) {
      logger.debug('handler:adminFresco', e);
    }
  }

  const access = assertCommandAccess(cmd, perms, { isGroup: msg.isGroup });
  if (!access.ok) {
    await msg.reply(access.reason);
    return;
  }

  const userId = msg.sender;
  const lv = db.bumpExp(userId, 8, { chatId: msg.chat });
  const day = new Date().toISOString().slice(0, 10);
  const cu = db.getChatUser(msg.chat, userId);
  const stats = cu.stats && typeof cu.stats === 'object' ? { ...cu.stats } : {};
  if (!stats[day]) stats[day] = { msgs: 0, cmds: 0 };
  stats[day].cmds = (stats[day].cmds || 0) + 1;
  db.patchChatUser(msg.chat, msg.sender, {
    lastCmd: Date.now(),
    usedTime: Date.now(),
    stats,
  });
  db.setSettings(botJid, 'commandsejecut', (settings.commandsejecut || 0) + 1);

  logger.message({
    botJid,
    pushName: msg.pushName,
    sender: msg.sender,
    isGroup: msg.isGroup,
    groupName: groupMetadata?.subject,
    chat: msg.chat,
    command: `${parsed.prefix}${parsed.command}`,
    status: 'ejecutando',
  });

  try {
    await msg.react('🦈');
    if (lv?.milestone) {
      const at = msg.isGroup && msg.sender ? `@${jidToNumber(msg.sender)} ` : '';
      await msg.reply(
        `🦈 ${at}subió a nivel *${lv.level}*. Bonus: *${lv.bonus}* ${settings?.currency || 'deniques'}.`,
        msg.isGroup && msg.sender ? { mentions: [msg.sender] } : {},
      );
    }
    await cmd.run({
      ...ctxBase,
      usedPrefix: parsed.prefix,
      command: parsed.command,
      args: parsed.args,
      text: parsed.text,
      user: db.getChatUser(msg.chat, msg.sender),
    });
  } catch (e) {
    logger.error(`cmd ${cmd.key}`, e);
    logger.message({
      botJid,
      pushName: msg.pushName,
      sender: msg.sender,
      isGroup: msg.isGroup,
      groupName: groupMetadata?.subject,
      chat: msg.chat,
      command: `${parsed.prefix}${parsed.command}`,
      status: `error: ${e.message || e}`,
    });
    try {
      await msg.reply(`🦈 Falló *${parsed.prefix}${parsed.command}*.\n> ${e.message || e}`);
    } catch (error) {
      logger.debug('handler:errorReply', error);
    }
  }
}
