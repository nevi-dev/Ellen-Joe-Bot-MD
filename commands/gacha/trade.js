import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, charKey } from '#services/character.js';

const pending = new Map();

export default {
  command: ['trade', 'intercambiar'],
  category: 'gacha',
  description: 'Intercambiar personajes (cita propuesta o inicia: miWaifu | suWaifu @user).',
  run: async ({ msg, usedPrefix, command, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (text.toLowerCase() === 'aceptar' || text.toLowerCase() === 'accept') {
      const offer = pending.get(msg.sender);
      if (!offer) return msg.reply('🦈 No tienes oferta pendiente.');
      const a = db.getChatUser(msg.chat, offer.from);
      const b = db.getChatUser(msg.chat, offer.to);
      if (!(a.characters || []).includes(offer.give) || !(b.characters || []).includes(offer.take)) {
        pending.delete(msg.sender);
        return msg.reply('🦈 Algún personaje ya no está disponible.');
      }
      a.characters = a.characters.filter((x) => x !== offer.give);
      b.characters = b.characters.filter((x) => x !== offer.take);
      a.characters.push(offer.take);
      b.characters.push(offer.give);
      db.setChatUser(msg.chat, offer.from, 'characters', a.characters);
      db.setChatUser(msg.chat, offer.to, 'characters', b.characters);
      for (const [id, owner] of [[offer.give, offer.to], [offer.take, offer.from]]) {
        const st = db.getCharacter(charKey(msg.chat, id)) || {};
        st.user = owner;
        db.setCharacter(charKey(msg.chat, id), st);
      }
      pending.delete(msg.sender);
      return msg.reply('🦈 Intercambio completado.');
    }
    const parts = text.split('|').map((s) => s.trim());
    if (parts.length < 2 || !msg.mention?.[0]) {
      return msg.reply(`🦈 Uso: *${usedPrefix}${command} miWaifu | suWaifu @user*\nAceptar: *${usedPrefix}${command} aceptar*`);
    }
    const catalog = loadCatalog();
    const give = findCharactersByQuery(parts[0], catalog)[0];
    const take = findCharactersByQuery(parts[1].replace(/@\d+/g, '').trim(), catalog)[0];
    const target = msg.mention[0];
    if (!give || !take) return msg.reply('🦈 No encontré alguno de los personajes.');
    if (!(user.characters || []).includes(String(give.id))) return msg.reply('🦈 No tienes el primero.');
    const other = db.getChatUser(msg.chat, target);
    if (!(other.characters || []).includes(String(take.id))) return msg.reply('🦈 El otro no tiene ese personaje.');
    pending.set(target, { from: msg.sender, to: target, give: String(give.id), take: String(take.id) });
    await msg.reply(`🦈 Oferta a @${target.split('@')[0]}: *${give.name}* ⇄ *${take.name}*\nQue acepte con *${usedPrefix}${command} aceptar*`);
  },
};
