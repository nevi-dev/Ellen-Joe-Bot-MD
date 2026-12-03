import db from '#db';
import { ensureGachaEnabled, getCharacterById, loadCatalog, charKey } from '#services/character.js';
import { formatRemaining } from '#utils/time.js';

export default {
  command: ['gachainfo', 'ginfo', 'infogacha'],
  category: 'gacha',
  description: 'Tu info de gacha.',
  run: async ({ msg, usedPrefix, chat, user }) => {
    const deny = ensureGachaEnabled(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const catalog = loadCatalog();
    let total = 0;
    for (const id of user.characters || []) {
      const st = db.getCharacter(charKey(msg.chat, id));
      const meta = getCharacterById(id, catalog);
      total += Number(st?.value || meta?.value || 0);
    }
    const rollWait = user.lastRoll && Date.now() < user.lastRoll ? formatRemaining(user.lastRoll - Date.now()) : 'listo';
    const claimWait = user.lastClaim && Date.now() < user.lastClaim ? formatRemaining(user.lastClaim - Date.now()) : 'listo';
    await msg.reply(
      `🦈 Gacha info\n› Claims: *${(user.characters || []).length}*\n› Valor total: *${total.toLocaleString()}*\n` +
      `› Roll: *${rollWait}*\n› Claim: *${claimWait}*`
    );
  },
};
