import db from '#db';
import {
  botJidFromSock,
  jidToNumber,
  normalizePhone,
  cleanJid,
  isConnOnline,
  isLidJid,
  findJidByLid,
} from '#utils/jid.js';

const replyGuard = new Map();

function claimReply(msg, command) {
  const key = `${msg.chat}:${command}:${msg.key?.id || ''}`;
  const now = Date.now();
  const last = replyGuard.get(key);
  if (last && now - last < 5000) return false;
  replyGuard.set(key, now);
  if (replyGuard.size > 300) replyGuard.delete(replyGuard.keys().next().value);
  return true;
}

function connectedBots(sock) {
  const list = [sock, globalThis.sock, ...(globalThis.conns || [])].filter(Boolean);
  const out = [];
  const seen = new Set();
  for (const conn of list) {
    if (!isConnOnline(conn)) continue;
    const jid = botJidFromSock(conn);
    const num = jidToNumber(jid);
    if (!num || seen.has(num)) continue;
    seen.add(num);
    out.push({ jid, num, lid: cleanJid(conn?.user?.lid || '') });
  }
  return out;
}

export default {
  command: ['setprimary', 'primario', 'resetprimary'],
  category: 'group',
  description: 'Bot primario del grupo (solo admins).',
  admin: true,
  group: true,
  run: async ({
    msg,
    sock,
    args,
    usedPrefix,
    command,
    participants = [],
    isAdmin,
    isRowner,
    isSubBot,
  }) => {
    if (!isAdmin && !isRowner) {
      if (claimReply(msg, command)) {
        await msg.reply('🦈 Solo *administradores* del grupo pueden cambiar el bot primario.');
      }
      return;
    }

    const self = botJidFromSock(sock);
    const selfNum = jidToNumber(self);
    const raw = String(args[0] || '').trim();
    const lower = raw.toLowerCase();
    const current = db.getChat(msg.chat).primaryBot || '';
    const isSelf = (jid) => Boolean(jid) && jidToNumber(jid) === selfNum;

    if (command === 'resetprimary' || ['off', 'reset', 'ninguno', 'todos'].includes(lower)) {
      db.setChat(msg.chat, 'primaryBot', null);
      if (claimReply(msg, command)) {
        await msg.reply('🦈 Primario desactivado: responden todos los bots del grupo.');
      }
      return;
    }

    const bots = connectedBots(sock);
    const mainNum = jidToNumber(botJidFromSock(globalThis.sock));
    const preferred = bots.find((b) => b.num === mainNum) || bots[0];

    const mention = msg.mention?.[0] || '';
    if (!mention && !raw) {
      if (!preferred) {
        if (!claimReply(msg, command)) return;
        await msg.reply('🦈 No hay bots conectados para asignar como primario.');
        return;
      }
      db.setChat(msg.chat, 'primaryBot', preferred.jid);
      if (claimReply(msg, command)) {
        await msg.reply(
          `🦈 *${preferred.jid}* ahora es el bot primario del grupo.` +
            `\n› Cambiar a otro: *${usedPrefix}setprimary @bot*` +
            `\n› Quitar: *${usedPrefix}resetprimary*`,
        );
      }
      return;
    }

    let target = mention || raw;
    if (isLidJid(target)) {
      const lid = cleanJid(target);
      const p = participants.find(
        (x) => cleanJid(x.id) === lid || (x.lid && cleanJid(x.lid) === lid),
      );
      const phone = p?.phoneNumber ? cleanJid(p.phoneNumber) : '';
      const known = bots.find((b) => b.lid && jidToNumber(b.lid) === jidToNumber(lid));
      target = phone || findJidByLid(lid) || known?.jid || '';
    }

    if (!target) {
      if (!claimReply(msg, command)) return;
      await msg.reply(
        `🦈 No pude convertir *${mention || raw}* a número real.` +
          `\n› Menciona al bot con *${usedPrefix}setprimary @bot* o usa el número completo.`,
      );
      return;
    }

    const num = normalizePhone(jidToNumber(target) || target);
    if (!num) {
      if (!claimReply(msg, command)) return;
      await msg.reply(
        `🦈 Uso: *${usedPrefix}setprimary @bot* · *${usedPrefix}resetprimary*` +
          (current ? `\n› Actual: *${current}*` : ''),
      );
      return;
    }

    const bot = bots.find((b) => b.num === num);
    if (!bot) {
      if (!claimReply(msg, command)) return;
      await msg.reply(
        `🦈 *${num}* no es un bot conectado en esta sesión.` +
          `\n› Revisa los bots en línea con *${usedPrefix}bots* o menciona el bot correcto.`,
      );
      return;
    }

    db.setChat(msg.chat, 'primaryBot', bot.jid);
    if (claimReply(msg, command)) {
      await msg.reply(
        `🦈 *${bot.jid}* ahora es el bot primario del grupo.` +
          (isSelf(bot.jid) ? `\n› Quitar: *${usedPrefix}resetprimary*` : ''),
      );
    }
  },
};
