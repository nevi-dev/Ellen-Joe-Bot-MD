import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, charKey } from '#services/character.js';
import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['givechar', 'givewaifu', 'regalar'],
  category: 'gacha',
  description: 'Regalar un personaje.',
  run: async ({ msg, usedPrefix, command, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const target = mentionedOrQuoted(msg, text);
    if (!target) return msg.reply(`🦈 Menciona a alguien: *${usedPrefix}${command} <waifu> @user*`);
    const name = text.replace(/@\d+/g, '').trim();
    const hits = findCharactersByQuery(name, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const id = String(hits[0].id);
    if (!(user.characters || []).includes(id)) return msg.reply('🦈 No lo tienes.');
    const other = db.getChatUser(msg.chat, target);
    user.characters = user.characters.filter((x) => x !== id);
    if (!other.characters.includes(id)) other.characters.push(id);
    db.setChatUser(msg.chat, msg.sender, 'characters', user.characters);
    db.setChatUser(msg.chat, target, 'characters', other.characters);
    const ck = charKey(msg.chat, id);
    const st = db.getCharacter(ck) || { name: hits[0].name };
    st.user = target;
    db.setCharacter(ck, st);
    await msg.reply(`🦈 Regalaste *${hits[0].name}* a @${target.split('@')[0]}`);
  },
};
