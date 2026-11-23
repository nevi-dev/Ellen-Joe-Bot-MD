import db from '#db';
import { ensureGachaEnabled, charKey, getCharacterById, loadCatalog } from '#services/character.js';
import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['robwaifu', 'robarwaifu'],
  category: 'gacha',
  description: 'Intentar robar un personaje (caro y arriesgado).',
  run: async ({ msg, usedPrefix, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const target = mentionedOrQuoted(msg, text);
    if (!target || target === msg.sender) return msg.reply('🦈 Menciona a la víctima.');
    const other = db.getChatUser(msg.chat, target);
    if (!(other.characters || []).length) return msg.reply('🦈 No tiene personajes.');
    const cost = 5000;
    if ((user.coins || 0) < cost) return msg.reply(`🦈 Necesitas ${cost} deniques para intentarlo.`);
    db.setChatUser(msg.chat, msg.sender, 'coins', user.coins - cost);
    if (Math.random() < 0.35) {
      const id = other.characters[Math.floor(Math.random() * other.characters.length)];
      other.characters = other.characters.filter((x) => x !== id);
      if (!user.characters.includes(id)) user.characters.push(id);
      db.setChatUser(msg.chat, target, 'characters', other.characters);
      db.setChatUser(msg.chat, msg.sender, 'characters', user.characters);
      const st = db.getCharacter(charKey(msg.chat, id)) || {};
      st.user = msg.sender;
      db.setCharacter(charKey(msg.chat, id), st);
      const meta = getCharacterById(id, loadCatalog());
      return msg.reply(`🦈 Robo exitoso: *${meta?.name || id}* (−${cost})`);
    }
    await msg.reply(`🦈 Fallaste el robo. −${cost} deniques. La seguridad de Victoria no perdona.`);
  },
};
