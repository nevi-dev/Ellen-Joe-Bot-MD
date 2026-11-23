import db from '#db';
import {
  ensureGachaEnabled, loadCatalog, getCharacterById, CLAIM_COOLDOWN,
} from '#services/character.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['claim', 'c', 'reclamar'],
  category: 'gacha',
  description: 'Reclamar personaje citando el roll.',
  run: async ({ msg, sock, usedPrefix, command, chat, user }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const now = Date.now();
    if (user.lastClaim && now < user.lastClaim) {
      return msg.reply(`🦈 Espera *${formatRemaining(user.lastClaim - now)}* para reclamar.`);
    }
    const quotedId = msg.quoted?.id;
    if (!quotedId || !chat.rolls[quotedId]) {
      return msg.reply('🦈 Cita un personaje válido del roll para reclamar.');
    }
    const rollData = chat.rolls[quotedId];
    const id = String(rollData.id);
    const charKey = rollData.charKey || `${msg.chat}__${id}`;
    const sourceData = getCharacterById(id, loadCatalog());
    if (!sourceData) return msg.reply('🦈 Personaje no está en el catálogo.');

    db.setCreate('characters', charKey, 'name', sourceData.name);
    let character = db.getCharacter(charKey) || { name: sourceData.name, value: sourceData.value || 0, votes: 0 };

    if (character.reservedBy && character.reservedBy !== msg.sender && now < character.reservedUntil) {
      const name = db.getUser(character.reservedBy)?.name || 'alguien';
      return msg.reply(`🦈 Protegido por *${name}* · ${((character.reservedUntil - now) / 1000).toFixed(1)}s`);
    }
    if (character.expiresAt && now > character.expiresAt && !character.user) {
      return msg.reply('🦈 Este roll ya expiró.');
    }
    if (character.user) {
      const owner = db.getUser(character.user)?.name || character.user.split('@')[0];
      return msg.reply(`🦈 *${character.name}* ya es de *${owner}*`);
    }

    character.user = msg.sender;
    character.claimedAt = now;
    delete character.reservedBy;
    delete character.reservedUntil;
    db.setCharacter(charKey, character);

    if (!user.characters.includes(id)) user.characters.push(id);
    db.setChatUser(msg.chat, msg.sender, 'characters', user.characters);
    db.setChatUser(msg.chat, msg.sender, 'lastClaim', now + CLAIM_COOLDOWN);
    chat.rolls[quotedId].claimed = true;
    db.setChat(msg.chat, 'rolls', chat.rolls);

    const display = db.getUser(msg.sender)?.name || msg.senderNum;
    const custom = db.getUser(msg.sender)?.claimMessage;
    const finalMessage = custom
      ? String(custom).replace(/€user/g, `*${display}*`).replace(/€character/g, `*${character.name}*`)
      : `*${character.name}* reclamado por *${display}*`;
    await msg.reply(`❀ ${finalMessage}`);
  },
};
