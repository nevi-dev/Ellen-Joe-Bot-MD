import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, charKey } from '#services/character.js';

export default {
  command: ['deletewaifu', 'delwaifu', 'delchar'],
  category: 'gacha',
  description: 'Eliminar un claim propio.',
  run: async ({ msg, usedPrefix, command, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <personaje>*`);
    const hits = findCharactersByQuery(text, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const id = String(hits[0].id);
    if (!(user.characters || []).includes(id)) return msg.reply('🦈 No lo tienes.');
    user.characters = user.characters.filter((x) => x !== id);
    db.setChatUser(msg.chat, msg.sender, 'characters', user.characters);
    const ck = charKey(msg.chat, id);
    const st = db.getCharacter(ck) || {};
    delete st.user;
    delete st.claimedAt;
    db.setCharacter(ck, st);
    await msg.reply(`🦈 Liberaste a *${hits[0].name}*.`);
  },
};
