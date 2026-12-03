import { BRAND, LINKS } from '#config';
import db from '#db';
import { downloadQuotedOrOwnMedia } from '#services/downloadMedia.js';
import {
  MAX_AUDIO_SECONDS,
  buildSticker,
  buildStickerAudioMessage,
  isAnimatedWebp,
  sendAudioSticker,
} from '#services/audioSticker.js';

const SESSION_SECONDS = 60;
const sessions = (globalThis.__ellenAudioStickerSessions ??= new Map());

function sessionKey(msg) {
  return `${msg.chat}:${msg.sender}`;
}

function clearSession(key) {
  const existing = sessions.get(key);
  if (existing?.timer) clearTimeout(existing.timer);
  sessions.delete(key);
}

function resolveDestination(text, fallbackChat) {
  const raw = String(text || '').trim();
  const match = raw.match(/\b(\d{10,}@newsletter)\b/i);
  if (match) {
    return {
      chat: match[1],
      isChannel: true,
      clean: raw.replace(match[0], '').trim(),
    };
  }
  if (/\b(canal|channel)\b/i.test(raw)) {
    return {
      chat: LINKS.newsletterJid,
      isChannel: true,
      clean: raw.replace(/\b(canal|channel)\b/gi, '').trim(),
    };
  }
  return { chat: fallbackChat, isChannel: false, clean: raw };
}

function extOf(mime, fallback = 'mp3') {
  const ext = String(mime || '').split('/')[1]?.split(';')[0]?.trim();
  return ext && /^[a-z0-9]+$/i.test(ext) ? ext : fallback;
}

function destinationLabel(target) {
  if (!target?.isChannel) return 'Este chat';
  if (target.chat === LINKS.newsletterJid) return 'Canal de Ellen';
  return `Canal (${target.chat})`;
}

const CHANNEL_ERROR_HINTS = {
  400: 'El canal no aceptó el formato del audio sticker.',
  401: 'Ellen no tiene permiso para publicar en el canal.',
  403: 'Ellen no es administradora del canal.',
  404: 'El canal no existe o Ellen no es miembro.',
  479: 'El servidor rechazó el formato (sesión de dispositivo desactualizada).',
};

function channelDeliveryReply(delivery, target) {
  const label = destinationLabel(target);
  if (delivery?.status === 'error') {
    const code = delivery.code || 'desconocido';
    const hint = CHANNEL_ERROR_HINTS[code] ? ` ${CHANNEL_ERROR_HINTS[code]}` : '';
    return `🦈 WhatsApp rechazó el envío a *${label}* (error ${code}).${hint}`;
  }
  if (delivery?.status === 'unknown') {
    return (
      `🦈 Enviado a *${label}*, pero WhatsApp no confirmó en 6 s. ` +
      'Revisa que Ellen sea administradora del canal.'
    );
  }
  return `🦈 Audio sticker enviado a *${label}*.`;
}

function startSession(key, msg, data) {
  clearSession(key);
  const timer = setTimeout(() => {
    if (!sessions.has(key)) return;
    sessions.delete(key);
    Promise.resolve(
      msg.reply(
        '🦈 Sesión de *audio sticker* expirada. Responde otra imagen/sticker con */audiosticker* para empezar de nuevo.',
      ),
    ).catch(() => {});
  }, SESSION_SECONDS * 1000);
  timer.unref?.();
  sessions.set(key, {
    ...data,
    timer,
    expiresAt: Date.now() + SESSION_SECONDS * 1000,
  });
}

export default {
  command: ['audiosticker', 'as', 'stickerconaudio', 'audsticker'],
  category: 'stickers',
  description: 'Crea un audio sticker real desde una imagen/sticker + audio o desde un video.',
  run: async ({ msg, sock, usedPrefix, command, text, isOwner }) => {
    const key = sessionKey(msg);
    const raw = String(text || '').trim();

    if (/\b(cancel|cancelar|off|stop)\b/i.test(raw)) {
      const existed = sessions.has(key);
      clearSession(key);
      return msg.reply(existed ? '🦈 Sesión cancelada.' : '🦈 No tienes una sesión activa.');
    }

    const target = resolveDestination(raw, msg.chat);
    if (target.isChannel && !isOwner) {
      return msg.reply('🦈 Solo el *owner* puede enviar audio stickers al canal.');
    }

    let media = null;
    try {
      media = await downloadQuotedOrOwnMedia(msg);
    } catch (e) {
      return msg.reply(`🦈 No pude descargar el archivo: ${e.message || e}`);
    }

    if (!media?.buffer) {
      return msg.reply(
        `🦈 *Audio sticker*\n` +
          `› Responde a una *imagen* o *sticker* para iniciar la sesión.\n` +
          `› Luego responde a un *audio / nota de voz / video* con *${usedPrefix}${command}*.\n` +
          `› O responde directo a un *video* para crearlo de una vez.\n` +
          `› Agrega *canal* (solo owner) para enviarlo al canal de Ellen.\n` +
          `› Cancela con *${usedPrefix}${command} cancelar*.`,
      );
    }

    const session = sessions.get(key);
    if (session?.target?.isChannel && !isOwner) {
      clearSession(key);
      return msg.reply('🦈 Solo el *owner* puede usar el canal.');
    }
    const user = db.getUser(msg.sender);
    const pack = user?.metadatos || BRAND.packname;
    const author = user?.metadatos2 || BRAND.author;

    try {
      if (session && (media.type === 'audio' || media.type === 'video')) {
        await msg.react('⏳');
        const audio = await buildStickerAudioMessage(
          sock,
          media.buffer,
          extOf(media.mime, media.type === 'video' ? 'mp4' : 'ogg'),
          Number(media.node?.seconds) || 0,
          session.target.chat,
        );
        const delivery = await sendAudioSticker(
          sock,
          session.target.chat,
          session.sticker,
          session.isAnimated,
          audio,
        );
        clearSession(key);
        await msg.react(delivery?.status === 'error' ? '✖️' : '🦈');
        await msg.reply(
          session.target.isChannel
            ? channelDeliveryReply(delivery, session.target)
            : '🦈 Audio sticker enviado.',
        );
        return;
      }

      if (media.type === 'video') {
        await msg.react('⏳');
        const stickerBuf = await buildSticker(media.buffer, 'video', pack, author);
        const audio = await buildStickerAudioMessage(
          sock,
          media.buffer,
          extOf(media.mime, 'mp4'),
          Number(media.node?.seconds) || 0,
          target.chat,
        );
        const delivery = await sendAudioSticker(
          sock,
          target.chat,
          stickerBuf,
          isAnimatedWebp(stickerBuf),
          audio,
        );
        await msg.react(delivery?.status === 'error' ? '✖️' : '🦈');
        await msg.reply(
          target.isChannel ? channelDeliveryReply(delivery, target) : '🦈 Audio sticker creado.',
        );
        return;
      }

      if (media.type === 'sticker' || media.type === 'image') {
        await msg.react('⏳');
        const stickerBuf = await buildSticker(media.buffer, media.type, pack, author);
        startSession(key, msg, {
          sticker: stickerBuf,
          isAnimated: isAnimatedWebp(stickerBuf),
          pack,
          author,
          target,
        });
        await msg.react('🦈');
        await msg.reply(
          `🦈 *Sesión audio sticker activa*\n` +
            `› Destino: *${destinationLabel(target)}*\n` +
            `› Pack: *${pack}*\n` +
            `› Autor: *${author}*\n` +
            `› Tipo: ${isAnimatedWebp(stickerBuf) ? 'animado' : 'estático'}\n` +
            `› Tiempo: *${SESSION_SECONDS} s*\n\n` +
            `Ahora responde a un *audio / nota de voz / video* (máx ${MAX_AUDIO_SECONDS} s) con *${usedPrefix}${command}*.\n` +
            `Cancela con *${usedPrefix}${command} cancelar*.`,
        );
        return;
      }

      return msg.reply(
        `🦈 Responde a una *imagen/sticker* para iniciar, o a un *audio/video* con la sesión activa.`,
      );
    } catch (e) {
      clearSession(key);
      await msg.react('✖️');
      await msg.reply(`🦈 Error audiosticker: ${e.message || e}`);
    }
  },
};
