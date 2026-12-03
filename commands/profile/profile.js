import db from '#db';
import { mentionedOrQuoted } from '#bus/serialize.js';
import { currencyOf } from '#services/economy.js';
import { getCharacterById, loadCatalog, charKey } from '#services/character.js';
import { stableUserIdFromIdentity } from '#utils/lidUser.js';
import { isLidJid, resolveActionJid } from '#utils/jid.js';

const xpNeed = (level) => 100 + (level || 0) * 50;

export default {
  command: ['profile', 'perfil'],
  category: 'profile',
  description: 'Ver perfil.',
  run: async ({ msg, sock, settings, text }) => {
    let target = mentionedOrQuoted(msg, text) || msg.sender;
    if (isLidJid(target)) target = resolveActionJid(target) || target;
    const u = db.getUser(target);
    const cu = db.getChatUser(msg.chat, target);
    const name = u.name || target.split('@')[0];
    const birth = u.birth || 'Sin especificar';
    const genre = u.genre || 'Oculto';
    const hobby = u.pasatiempo || 'No definido';
    const desc = u.description ? `\n${u.description}` : '';
    const cmds = Number(u.usedcommands || 0);
    const level = u.level || 0;
    const exp = u.exp || 0;
    const need = xpNeed(level);
    const pct = need > 0 ? Math.min(100, Math.floor((exp / need) * 100)) : 0;
    let partner = 'Nadie';
    if (u.marry) {
      partner = db.getUser(u.marry)?.name || 'Alguien';
    }
    const bond =
      genre === 'Mujer' ? 'Casada con' : genre === 'Hombre' ? 'Casado con' : 'Casadx con';
    const coins = Number(cu.coins || 0) + Number(cu.bank || 0);
    const ids = Array.isArray(cu.characters) ? cu.characters : [];
    const catalog = loadCatalog();
    let haremValue = 0;
    for (const id of ids) {
      const st = db.getCharacter(charKey(msg.chat, id)) || {};
      const meta = getCharacterById(id, catalog);
      haremValue += Number(st.value || meta?.value || 0);
    }
    let favLine = '';
    if (u.favourite) {
      const fav = getCharacterById(u.favourite, catalog) || db.getCharacter(u.favourite);
      if (fav?.name) favLine = `\n› Favorito: *${fav.name}*`;
    }
    const ranked = (db.getUser(null, { orderBy: 'level' }) || []).slice().sort((a, b) => {
      if ((b.level || 0) !== (a.level || 0)) return (b.level || 0) - (a.level || 0);
      return (b.exp || 0) - (a.exp || 0);
    });
    const rank = ranked.findIndex((r) => r.id === target) + 1;
    const internalId = u.internalId || stableUserIdFromIdentity(target);
    const body = `🦈 *Perfil · ${name}*${desc}

› ID interno: *${internalId || '—'}*
› Cumpleaños: *${birth}*
› Pasatiempo: *${hobby}*
› Género: *${genre}*
› ${bond}: *${partner}*

› Nivel: *${level}*
› XP: *${exp.toLocaleString()} / ${need.toLocaleString()}* _(${pct}%)_
› Puesto: *#${rank || '—'}*

› Harem: *${ids.length}* · valor *¥${haremValue.toLocaleString()}*${favLine}
› Coins: *¥${coins.toLocaleString()} ${currencyOf(settings)}*
› Comandos: *${cmds.toLocaleString()}*`;
    const PP_FALLBACK = 'uploads/assets/ellen/ellen-pp.jpg';
    try {
      const pic = await sock.profilePictureUrl(target, 'image');
      await sock.sendMessage(msg.chat, { image: { url: pic }, caption: body });
    } catch {
      await sock.sendMessage(msg.chat, { image: { url: PP_FALLBACK }, caption: body });
    }
  },
};
