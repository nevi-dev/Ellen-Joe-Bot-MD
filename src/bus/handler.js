import db from '#db';
import { PREFIXES } from '#config';
import { parseCommand } from '#utils/text.js';
import { logger } from '#utils/logger.js';
import { getCommand, hooks } from '#registry/registry.js';
import { serializeMessage } from './serialize.js';
import { resolvePermissions, assertCommandAccess, ensureUserName } from './permissions.js';
import { botJidFromSock, cleanJid, isLidJid, isThisPrimaryBot, resolveJidAsync, resolveActionJid } from '#utils/jid.js';
import { getGroupMeta } from '#utils/groupMetaCache.js';

export function createMessageHandler(sock, { isSubBot = false } = {}) {
  return async (messages) => {
    for (const raw of messages) {
      try {
        await processOne(sock, raw, { isSubBot });
      } catch (e) {
        logger.error('Error procesando mensaje', e);
      }
    }
  };
}

async function processOne(sock, raw, opts) {
  if (!raw?.message) return;
  if (raw.key?.remoteJid === 'status@broadcast') return;

  const msg = serializeMessage(sock, raw);
  const botJid = botJidFromSock(sock);
  const settings = db.getSettings(botJid);

  let groupMetadata = null;
  let participants = [];
  if (msg.isGroup) {
    groupMetadata = await getGroupMeta(sock, msg.chat);
    participants = groupMetadata?.participants || [];
    for (const p of participants) {
      const lid = p.lid || '';
      const phone = p.phoneNumber || (p.id && !isLidJid(p.id) ? p.id : '');
      if (lid && phone) db.linkLid(cleanJid(lid), cleanJid(phone));
    }
    if (isLidJid(msg.sender)) {
      const real = await resolveJidAsync(msg.sender, sock, participants);
      if (real && !isLidJid(real)) {
        db.linkLidUser(msg.sender, real);
        msg.sender = real;
        msg.senderNum = real.split('@')[0];
      }
    }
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
  if (chat.isBanned && !perms.isOwner) {
    const adminToggle =
      perms.isAdmin && /^[./#]\s*(bot|boton|botoff|botapagar|botencender)\b/i.test(msg.text || '');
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

  const primaryGate = parsed.command !== 'setprimary' && parsed.command !== 'primario';
  if (msg.isGroup && chat.primaryBot && primaryGate && !isThisPrimaryBot(chat.primaryBot, sock) && !perms.isOwner) {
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
    await msg.reply(
      `🦈 El comando *${parsed.prefix}${parsed.command}* no existe.\n› Prueba *${parsed.prefix}menu* o *${parsed.prefix}help* para ver la lista.`,
    );
    return;
  }

  const access = assertCommandAccess(cmd, perms, { isGroup: msg.isGroup });
  if (!access.ok) {
    await msg.reply(access.reason);
    return;
  }

  const lv = db.bumpExp(msg.sender, 8, { chatId: msg.chat });
  const day = new Date().toISOString().slice(0, 10);
  const cu = db.getChatUser(msg.chat, msg.sender);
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
      await msg.reply(
        `🦈 Nivel *${lv.level}*. Bonus: *${lv.bonus}* ${settings?.currency || 'deniques'}.`,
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
    await msg.reply(`🦈 Falló *${parsed.prefix}${parsed.command}*.\n> ${e.message || e}`);
  }
}
