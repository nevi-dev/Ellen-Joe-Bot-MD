import db from '#db';
import { ensureGachaEnabled, charKey } from '#services/character.js';
import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['giveallharem'],
  category: 'gacha',
  description: 'Regalar todo el harem.',
  run: async ({ msg, usedPrefix, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const target = mentionedOrQuoted(msg, text);
    if (!target) return msg.reply('🦈 Menciona a alguien.');
    if (!(user.characters || []).length) return msg.reply('🦈 Harem vacío.');
    const other = db.getChatUser(msg.chat, target);
    for (const id of user.characters) {
      if (!other.characters.includes(id)) other.characters.push(id);
      const st = db.getCharacter(charKey(msg.chat, id)) || {};
      st.user = target;
      db.setCharacter(charKey(msg.chat, id), st);
    }
    const n = user.characters.length;
    db.setChatUser(msg.chat, msg.sender, 'characters', []);
    db.setChatUser(msg.chat, target, 'characters', other.characters);
    await msg.reply(`🦈 Transferiste *${n}* personajes.`);
  },
};
