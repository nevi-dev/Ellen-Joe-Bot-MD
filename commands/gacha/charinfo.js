import db from '#db';
import { ensureGachaEnabled, findCharactersByQuery, loadCatalog, getSeriesNameByCharacterId, charKey } from '#services/character.js';

export default {
  command: ['charinfo', 'winfo', 'waifuinfo'],
  category: 'gacha',
  description: 'Info de un personaje.',
  run: async ({ msg, usedPrefix, command, chat, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <nombre>*`);
    const catalog = loadCatalog();
    const hits = findCharactersByQuery(text, catalog);
    if (!hits.length) return msg.reply('🦈 No encontré ese personaje.');
    const c = hits[0];
    const st = db.getCharacter(charKey(msg.chat, c.id)) || db.getCharacter(c.id) || {};
    const owner = st.user ? (db.getUser(st.user)?.name || st.user.split('@')[0]) : null;
    await msg.reply(
      `❀ *${c.name}*\n⚥ ${c.gender || '?'}\n✰ Valor » *${Number(st.value || c.value || 0).toLocaleString()}*\n` +
      `♡ ${owner ? `Reclamado por *${owner}*` : '*Libre*'}\n❖ ${getSeriesNameByCharacterId(c.id, catalog)}\n#${c.id}`
    );
  },
};
