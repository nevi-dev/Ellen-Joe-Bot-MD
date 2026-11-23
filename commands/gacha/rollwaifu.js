import axios from 'axios';
import db from '#db';
import {
  ensureGachaEnabled, loadCatalog, pickRandomCharacter, getSeriesNameByCharacterId,
  prepareRollCharacter, registerRollMessage, tryAcquireRollLock, releaseRollLock,
  fetchCharacterImages, ROLL_COOLDOWN, formatTag,
} from '#services/character.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['rollwaifu', 'rw', 'roll'],
  category: 'gacha',
  description: 'Personaje aleatorio para reclamar.',
  run: async ({ msg, sock, usedPrefix, command, chat, user }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!tryAcquireRollLock(msg.sender)) return;
    try {
      if (user.lastRoll && Date.now() < user.lastRoll) {
        return msg.reply(`🦈 Espera *${formatRemaining(user.lastRoll - Date.now())}* para *${usedPrefix}rw*.`);
      }
      const catalog = loadCatalog();
      const selected = pickRandomCharacter(catalog);
      if (!selected) return msg.reply('🦈 Catálogo vacío.');
      const tag = formatTag(selected.tags?.[0] || '');
      const mediaList = await fetchCharacterImages(tag);
      const media = mediaList[Math.floor(Math.random() * mediaList.length)];
      if (!media) return msg.reply(`🦈 Sin imagen para *${selected.name}*.`);

      const { id, key, chatChar } = prepareRollCharacter(msg.chat, selected, msg.sender);
      const claimedBy = chatChar?.user || null;
      const owner = claimedBy ? (db.getUser(claimedBy)?.name || claimedBy.split('@')[0]) : null;
      const source = getSeriesNameByCharacterId(id, catalog);
      const caption =
        `❀ Nombre » *${chatChar.name}*\n` +
        `⚥ Género » *${selected.gender || 'Desconocido'}*\n` +
        `✰ Valor » *${Number(chatChar.value).toLocaleString()}*\n` +
        `♡ Estado » *${claimedBy ? `Reclamado por ${owner}` : 'Libre'}*\n` +
        `❖ Fuente » *${source}*\n` +
        `\nCita este mensaje y usa *${usedPrefix}claim*`;

      const imgRes = await axios.get(media, {
        responseType: 'arraybuffer',
        timeout: 20000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      const sent = await sock.sendMessage(msg.chat, { image: Buffer.from(imgRes.data), caption });
      registerRollMessage(msg.chat, sent.key.id, {
        id, charKey: key, name: chatChar.name,
        expiresAt: chatChar.expiresAt, reservedBy: msg.sender, reservedUntil: chatChar.reservedUntil,
      });
      db.setChatUser(msg.chat, msg.sender, 'lastRoll', Date.now() + ROLL_COOLDOWN);
    } catch (e) {
      await msg.reply(`🦈 Error en roll: ${e.message}`);
    } finally {
      releaseRollLock(msg.sender);
    }
  },
};
