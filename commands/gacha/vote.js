import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, charKey } from '#services/character.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['vote', 'votar'],
  category: 'gacha',
  description: 'Votar para subir valor de un personaje.',
  run: async ({ msg, usedPrefix, command, chat, user, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
    if (user.lastVote && Date.now() < user.lastVote) {
      return msg.reply(`🦈 Espera *${formatRemaining(user.lastVote - Date.now())}*`);
    }
    const hits = findCharactersByQuery(text, loadCatalog());
    if (!hits.length) return msg.reply('🦈 No encontrado.');
    const c = hits[0];
    const key = charKey(msg.chat, c.id);
    let st = db.getCharacter(key) || { name: c.name, value: c.value || 100, votes: 0 };
    st.votes = Number(st.votes || 0) + 1;
    st.value = Number(st.value || c.value || 100) + 25;
    st.name = c.name;
    db.setCharacter(key, st);
    const g = db.getCharacter(String(c.id)) || { name: c.name, value: st.value, votes: 0 };
    g.value = st.value;
    g.votes = Number(g.votes || 0) + 1;
    db.setCharacter(String(c.id), g);
    db.setChatUser(msg.chat, msg.sender, 'lastVote', Date.now() + 10 * 60 * 1000);
    await msg.reply(`🦈 Voto para *${c.name}* · valor *${st.value.toLocaleString()}* (${st.votes} votos)`);
  },
};
