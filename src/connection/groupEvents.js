import db from '#db';
import { logger } from '#utils/logger.js';
import {
  botJidFromSock,
  cleanJid,
  isConfiguredBotOnline,
  isThisPrimaryBot,
  jidToNumber,
  participantPhone,
  participantLid,
} from '#utils/jid.js';
import { invalidateGroupMeta, setGroupMeta } from '#utils/groupMetaCache.js';
import { logError } from '#utils/errorLog.js';

const FALLBACK_PP =
  'uploads/assets/ellen/ellen-pp.jpg';

function formatWhen() {
  const now = new Date();
  const date = now.toLocaleDateString('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const time = now.toLocaleTimeString('es-CO', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${date} ${time}`;
}

function resolveParticipant(p, sock) {
  if (typeof p === 'string') return cleanJid(p);
  const phone = participantPhone(p);
  if (phone) {
    const lid = participantLid(p);
    if (lid) {
      try {
        db.linkLid(lid, phone);
      } catch (e) {
        logError('debug', 'groupEvents:linkLid', e, { lid, phone });
      }
    }
    return phone;
  }
  const raw = p?.id || p?.phoneNumber || p?.jid || p?.lid || '';
  const cleaned = cleanJid(raw);
  if (cleaned) return cleaned;
  return '';
}

async function fetchMeta(sock, id) {
  for (let i = 0; i < 3; i++) {
    try {
      const m = await sock.groupMetadata(id);
      if (m) return m;
    } catch (e) {
      logError('debug', 'groupEvents:fetchMeta', e, { id, intento: i + 1 });
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  return null;
}

function fillTemplate(tpl, { phone, subject, desc, members, when }) {
  return String(tpl)
    .replace(/@user/gi, `@${phone}`)
    .replace(/@group/gi, subject || 'Grupo')
    .replace(/@desc/gi, desc || 'Sin descripción')
    .replace(/@members/gi, String(members))
    .replace(/@time/gi, when);
}

export function attachGroupEvents(sock) {
  if (!sock || sock.__ellenGroupEvents) return;
  sock.__ellenGroupEvents = true;

  sock.ev.on('group-participants.update', async (anu) => {
    try {
      if (!anu?.id || anu.id === 'status@broadcast') return;
      if (['add', 'remove', 'leave', 'promote', 'demote'].includes(anu.action)) {
        invalidateGroupMeta(anu.id);
      }
      const botJid = botJidFromSock(sock);
      const chat = db.getChat(anu.id);
      const settings = db.getSettings(botJid);
      if (settings.self) return;
      if (
        chat.primaryBot &&
        isConfiguredBotOnline(chat.primaryBot) &&
        !isThisPrimaryBot(chat.primaryBot, sock, { subBotNumber: sock?.userId })
      )
        return;

      const needsMeta =
        (anu.action === 'add' && chat.welcome) ||
        ((anu.action === 'remove' || anu.action === 'leave') && chat.goodbye) ||
        ((anu.action === 'promote' || anu.action === 'demote') && chat.alerts);

      const metadata = needsMeta ? await fetchMeta(sock, anu.id) : null;
      if (metadata) setGroupMeta(anu.id, metadata);
      const members = metadata?.participants?.length || 0;
      const when = formatWhen();
      const subject = metadata?.subject || 'Grupo';
      const desc = metadata?.desc || 'Sin descripción';

      for (const p of anu.participants || []) {
        const jid = resolveParticipant(p, sock);
        if (!jid) continue;
        const phone = jidToNumber(jid) || jid.split('@')[0];

        if (anu.action === 'add' && chat.welcome && metadata) {
          const pp = await sock.profilePictureUrl(jid, 'image').catch(() => FALLBACK_PP);
          const caption = chat.sWelcome?.trim()
            ? fillTemplate(chat.sWelcome, { phone, subject, desc, members, when })
            : `🦈 *Victoria Housekeeping*\nBienvenida a *${subject}*, @${phone}.\nAhora somos *${members}*. Usa el menú si no sabes qué hacer.\n_${when}_`;
          await sock.sendMessage(anu.id, {
            image: { url: pp || FALLBACK_PP },
            caption,
            mentions: [jid],
          });
        }

        if ((anu.action === 'remove' || anu.action === 'leave') && chat.goodbye && metadata) {
          const pp = await sock.profilePictureUrl(jid, 'image').catch(() => FALLBACK_PP);
          const caption = chat.sGoodbye?.trim()
            ? fillTemplate(chat.sGoodbye, { phone, subject, desc, members, when })
            : `🦈 Se fue @${phone} de *${subject}*.\nQuedan *${members}*. Qué alivio… o no.\n_${when}_`;
          await sock.sendMessage(anu.id, {
            image: { url: pp || FALLBACK_PP },
            caption,
            mentions: [jid],
          });
        }

        if (anu.action === 'remove' || anu.action === 'leave') {
          try {
            const cu = db.getChatUser(anu.id, jid);
            if (cu.afk > -1) {
              db.setChatUser(anu.id, jid, 'afk', -1);
              db.setChatUser(anu.id, jid, 'afkReason', '');
            }
          } catch (e) {
            logError('debug', 'groupEvents:resetAfk', e, { chat: anu.id, jid });
          }
        }

        if (anu.action === 'promote' && chat.alerts) {
          const author = cleanJid(anu.author) || anu.author || '';
          const authorNum = jidToNumber(author) || 'alguien';
          await sock.sendMessage(anu.id, {
            text: `🦈 @${phone} ahora es admin. Gracias a @${authorNum}, supongo.`,
            mentions: [jid, author].filter(Boolean),
          });
        }

        if (anu.action === 'demote' && chat.alerts) {
          const author = cleanJid(anu.author) || anu.author || '';
          const authorNum = jidToNumber(author) || 'alguien';
          await sock.sendMessage(anu.id, {
            text: `🦈 @${phone} ya no es admin. Decisión de @${authorNum}.`,
            mentions: [jid, author].filter(Boolean),
          });
        }
      }
    } catch (e) {
      logger.error('group-participants.update', e);
    }
  });

  sock.ev.on('groups.update', async (updates) => {
    try {
      for (const u of updates || []) {
        if (!u?.id || u.id === 'status@broadcast') continue;
        invalidateGroupMeta(u.id);
        const botJid = botJidFromSock(sock);
        const chat = db.getChat(u.id);
        const settings = db.getSettings(botJid);
        if (settings.self || !chat.alerts) continue;
        if (
          chat.primaryBot &&
          isConfiguredBotOnline(chat.primaryBot) &&
          !isThisPrimaryBot(chat.primaryBot, sock, { subBotNumber: sock?.userId })
        )
          continue;

        if (u.subject) {
          await sock.sendMessage(u.id, {
            text: `🦈 Nombre del grupo actualizado:\n*${u.subject}*`,
          });
        } else if (u.desc !== undefined && u.announce === undefined) {
          await sock.sendMessage(u.id, {
            text: '🦈 Descripción del grupo actualizada.',
          });
        }
        if (u.announce !== undefined) {
          await sock.sendMessage(u.id, {
            text: u.announce
              ? '🦈 Solo admins pueden escribir ahora.'
              : '🦈 Todos pueden escribir otra vez.',
          });
        }
      }
    } catch (e) {
      logger.error('groups.update', e);
    }
  });
}
