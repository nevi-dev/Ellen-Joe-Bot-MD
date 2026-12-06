import db from '#db';
import { LINKS, PREFIXES } from '#config';
import { isConfiguredBotOnline, isThisPrimaryBot, jidToNumber, resolveActionJid, toUserJid } from '#utils/jid.js';
import { matchAudio } from '#services/media.js';
import { registerFloodHit } from '#utils/floodGuard.js';
import { logError } from '#utils/errorLog.js';

const GROUP_LINK_RE =
  /(https?:\/\/)?(chat\.whatsapp\.com\/[0-9A-Za-z]{20,24}|whatsapp\.com\/channel\/[0-9A-Za-z]{20,24})/i;
const GENERIC_LINK_RE =
  /(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|discord\.gg|discord\.com\/invite)\/\S+/i;
const CHANNEL_LINK_RE = /whatsapp\.com\/channel\/[0-9A-Za-z]{20,24}/i;

function isStatusMention(msg) {
  const m = msg.message || {};
  if (m.groupStatusMentionMessage) return true;
  const q = msg.quoted?.message || {};
  if (q.groupStatusMentionMessage) return true;
  const ctx = m.extendedTextMessage?.contextInfo;
  if (ctx?.quotedMessage?.groupStatusMentionMessage) return true;
  return false;
}

function looksLikeCommand(text, settings) {
  const raw = String(text || '').trim();
  if (!raw) return false;
  const prefs = Array.isArray(settings?.prefix) && settings.prefix.length ? settings.prefix : PREFIXES;
  return prefs.some((p) => raw.startsWith(p));
}

function audiosOn(chat, isGroup) {
  if (chat?.audios === 0) return false;
  if (isGroup) return true;
  return chat?.audios !== undefined && chat?.audios !== null && Number(chat.audios) !== 0;
}

async function sendMatchedAudio(sock, msg, entry) {
  const link = entry.link;
  if (!link) return;
  const lower = String(link).toLowerCase();
  if (lower.includes('.mp4')) {
    await sock.sendMessage(msg.chat, { video: { url: link }, gifPlayback: false }, { quoted: msg });
    return;
  }
  if (lower.endsWith('.ogg') || lower.endsWith('.opus') || entry.ptt) {
    await sock.sendMessage(
      msg.chat,
      { audio: { url: link }, mimetype: 'audio/ogg; codecs=opus', ptt: true },
      { quoted: msg },
    );
    return;
  }
  await sock.sendMessage(
    msg.chat,
    { audio: { url: link }, mimetype: 'audio/mpeg', ptt: false },
    { quoted: msg },
  );
}

export default {
  command: [],
  category: 'group',
  all: async ({ msg, sock, chat, isAdmin, isOwner, botAdmin, botJid, settings }) => {
    if (!msg?.sender || msg.fromMe) return;

    if (!msg.isGroup) {
      const lv = db.bumpExp(msg.sender, 2, { countCommand: false, chatId: msg.chat });
      if (!looksLikeCommand(msg.text, settings) && msg.text && audiosOn(chat, msg.isGroup)) {
        const hit = matchAudio(msg.text);
        if (hit) {
          try {
            await sendMatchedAudio(sock, msg, hit);
          } catch (e) {
            logError('debug', 'hooks:audio', e, { chat: msg.chat, keyword: hit.key });
          }
        }
      }
      if (lv?.milestone) {
        try {
          await msg.reply(
            `🦈 @${jidToNumber(msg.sender)} subiste a nivel *${lv.level}*. Bonus: *${lv.bonus}* ${settings?.currency || 'deniques'}.`,
            { mentions: [msg.sender] },
          );
        } catch (e) {
          logError('debug', 'hooks:levelUpPrivado', e, { chat: msg.chat, sender: msg.sender });
        }
      }
      return;
    }

    const cu = db.getChatUser(msg.chat, msg.sender);

    if (cu.muted && botAdmin && !isAdmin && !isOwner) {
      try {
        await sock.sendMessage(msg.chat, { delete: msg.key });
      } catch (e) {
        logError('debug', 'hooks:deleteMuted', e, { chat: msg.chat, sender: msg.sender });
      }
      return true;
    }

    if (cu.afk > -1) {
      const mins = Math.floor((Date.now() - cu.afk) / 60000);
      db.patchChatUser(msg.chat, msg.sender, { afk: -1, afkReason: '' });
      await msg.reply(`🦈 Dejaste de estar AFK (${mins} min). Qué productividad.`);
    }

    for (const rawJid of msg.mention || []) {
      const jid = await resolveActionJid(rawJid);
      const other = db.getChatUser(msg.chat, jid);
      if (other.afk > -1) {
        await msg.reply(
          `🦈 @${jidToNumber(jid)} está AFK${other.afkReason ? `: ${other.afkReason}` : ''}`,
          { mentions: [jid] },
        );
      }
    }

    const day = new Date().toISOString().slice(0, 10);
    const stats = cu.stats && typeof cu.stats === 'object' ? { ...cu.stats } : {};
    if (!stats[day]) stats[day] = { msgs: 0, cmds: 0 };
    stats[day].msgs = (stats[day].msgs || 0) + 1;
    db.patchChatUser(msg.chat, msg.sender, { stats, usedTime: Date.now() });

    const lv = db.bumpExp(msg.sender, 3, { countCommand: false, chatId: msg.chat });
    if (lv?.milestone) {
      try {
        await msg.reply(
          `🦈 @${jidToNumber(msg.sender)} subió a nivel *${lv.level}*. Bonus: *${lv.bonus}* ${settings?.currency || 'deniques'}.`,
          { mentions: [msg.sender] },
        );
      } catch (e) {
        logError('debug', 'hooks:levelUpGrupo', e, { chat: msg.chat, sender: msg.sender });
      }
    }

    const primaryOk =
      !chat.primaryBot ||
      !isConfiguredBotOnline(chat.primaryBot) ||
      isThisPrimaryBot(chat.primaryBot, sock, { subBotNumber: sock?.userId });
    if (!primaryOk || settings?.self) return;

    if (!looksLikeCommand(msg.text, settings) && msg.text && audiosOn(chat, msg.isGroup)) {
      const hit = matchAudio(msg.text);
      if (hit) {
        try {
          await sendMatchedAudio(sock, msg, hit);
        } catch (e) {
          logError('debug', 'hooks:audioGrupo', e, { chat: msg.chat, keyword: hit.key });
        }
      }
    }

    if (chat?.antistatus && botAdmin && !isAdmin && !isOwner && isStatusMention(msg)) {
      try {
        await sock.sendMessage(msg.chat, { delete: msg.key });
        const warns = (cu.warns || 0) + 1;
        db.setChatUser(msg.chat, msg.sender, 'warns', warns);
        const limit = chat.warnLimit || 3;
        let extra = '';
        if (warns >= limit) {
          try {
            await sock.groupParticipantsUpdate(msg.chat, [toUserJid(msg.sender)], 'remove');
            db.setChatUser(msg.chat, msg.sender, 'warns', 0);
            extra = '\n› Límite de warns. Fuera.';
          } catch {
            extra = '\n› Límite alcanzado; no pude expulsar.';
          }
        }
        await sock.sendMessage(msg.chat, {
          text: `🦈 Anti-status: @${jidToNumber(msg.sender)} warn *${warns}/${limit}*.${extra}`,
          mentions: [msg.sender],
        });
      } catch (e) {
        logError('warn', 'hooks:antistatus', e, { chat: msg.chat, sender: msg.sender });
      }
      return true;
    }

    if (chat?.antiflood && botAdmin && !isAdmin && !isOwner) {
      const flooded = registerFloodHit(msg.chat, msg.sender);
      if (flooded) {
        try {
          await sock.sendMessage(msg.chat, { delete: msg.key });
          const warns = (cu.warns || 0) + 1;
          db.setChatUser(msg.chat, msg.sender, 'warns', warns);
          const limit = chat.warnLimit || 3;
          let extra = '';
          if (warns >= limit) {
            try {
              await sock.groupParticipantsUpdate(msg.chat, [toUserJid(msg.sender)], 'remove');
              db.setChatUser(msg.chat, msg.sender, 'warns', 0);
              extra = '\n› Límite de warns. Fuera.';
            } catch {
              extra = '\n› Límite alcanzado; no pude expulsar.';
            }
          }
          await sock.sendMessage(msg.chat, {          text: `🦈 Anti-flood: @${jidToNumber(msg.sender)} warn *${warns}/${limit}*.${extra}`,
          mentions: [msg.sender],
        });
        } catch (e) {
          logError('warn', 'hooks:antiflood', e, { chat: msg.chat, sender: msg.sender });
        }
        return true;
      }
    }

    const text = msg.text || '';
    if (!text || !botAdmin || isAdmin || isOwner) return;

    const allowedChannel = LINKS?.channel && text.includes(LINKS.channel);
    const hitGroup = GROUP_LINK_RE.test(text);
    const hitGeneric = GENERIC_LINK_RE.test(text);

    if (chat?.antilinks && (hitGroup || hitGeneric) && !allowedChannel) {
      try {
        await sock.sendMessage(msg.chat, { delete: msg.key });
        const kind = CHANNEL_LINK_RE.test(text) ? 'canales' : hitGroup ? 'grupos' : 'enlaces';
        await sock.sendMessage(msg.chat, {
          text: `🦈 Anti-link: @${jidToNumber(msg.sender)} fuera por *${kind}*.`,
          mentions: [msg.sender],
        });
        if (hitGroup) {
          try {
            await sock.groupParticipantsUpdate(msg.chat, [toUserJid(msg.sender)], 'remove');
          } catch (e) {
            logError('warn', 'hooks:antilinkKick', e, { chat: msg.chat, sender: msg.sender });
          }
        }
      } catch (e) {
        logError('warn', 'hooks:antilink', e, { chat: msg.chat, sender: msg.sender });
      }
      return true;
    }
  },
};
