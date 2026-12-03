import db from '#db';
import { ensureGachaEnabled, getCharacterById, loadCatalog, charKey } from '#services/character.js';

export default {
  command: ['harem', 'waifus', 'claims'],
  category: 'gacha',
  description: 'Lista de personajes reclamados.',
  run: async ({ msg, usedPrefix, chat, text }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const target = msg.mention?.[0] || msg.sender;
    const cu = db.getChatUser(msg.chat, target);
    const ids = cu.characters || [];
    if (!ids.length) return msg.reply('🦈 Harem vacío.');
    const catalog = loadCatalog();
    const lines = ids.slice(0, 40).map((id, i) => {
      const meta = getCharacterById(id, catalog);
      const st = db.getCharacter(charKey(msg.chat, id)) || {};
      return `${i + 1}. *${meta?.name || st.name || id}* · ¥${Number(st.value || meta?.value || 0).toLocaleString()}`;
    });
    const name = db.getUser(target)?.name || target.split('@')[0];
    await msg.reply(`🦈 Harem de *${name}* (${ids.length})\n${lines.join('\n')}${ids.length > 40 ? '\n…' : ''}`);
  },
};
