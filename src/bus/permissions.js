import { ROWNER, isOwnerNumber, isRownerNumber } from '#config/owners.js';
import { jidToNumber, botJidFromSock, botLidFromSock, isLidJid } from '#utils/jid.js';
import db from '#db';

function numEq(a, b) {
  if (!a || !b) return false;
  return String(a) === String(b);
}

export function resolvePermissions({ sock, sender, isGroup, participants = [], settings }) {
  const senderNum = jidToNumber(sender);
  const botJid = botJidFromSock(sock);
  const botLid = botLidFromSock(sock);
  const botNum = jidToNumber(botJid);
  const botLidNum = jidToNumber(botLid);

  const isRowner = isRownerNumber(senderNum) || isRownerNumber(jidToNumber(db.findJidByLid(sender)));
  const settingsOwnerNum = jidToNumber(settings?.owner || '');
  const isOwner =
    isRowner ||
    isOwnerNumber(senderNum) ||
    (settingsOwnerNum && numEq(settingsOwnerNum, senderNum)) ||
    (botNum && numEq(botNum, senderNum)) ||
    (botLidNum && numEq(botLidNum, senderNum));

  let isAdmin = false;
  let botAdmin = false;
  if (isGroup && participants?.length) {
    for (const p of participants) {
      const ids = [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean).map((j) => jidToNumber(j));
      const admin = p.admin === 'admin' || p.admin === 'superadmin';
      if (!admin) continue;
      if (ids.includes(senderNum)) isAdmin = true;
      if (ids.includes(botNum) || (botLidNum && ids.includes(botLidNum))) botAdmin = true;
    }
  }

  return { isRowner, isOwner, isAdmin, botAdmin, botJid, senderNum, ROWNER };
}

export function assertCommandAccess(cmd, perms, { isGroup } = {}) {
  if (cmd.rowner && !perms.isRowner) {
    return { ok: false, reason: '🦈 Este comando es exclusivo del *creador principal* (rowner).' };
  }
  if (cmd.owner && !perms.isOwner) {
    return { ok: false, reason: '🦈 Solo el *owner* puede usar este comando.' };
  }
  if (cmd.group && !isGroup) {
    return { ok: false, reason: '🦈 Este comando solo funciona en *grupos*.' };
  }
  if (cmd.private && isGroup) {
    return { ok: false, reason: '🦈 Este comando solo funciona en *privado*.' };
  }
  if (cmd.admin && !perms.isAdmin && !perms.isOwner) {
    return { ok: false, reason: '🦈 Solo *administradores* del grupo pueden usar este comando.' };
  }
  if (cmd.botAdmin && !perms.botAdmin) {
    return { ok: false, reason: '🦈 Necesito ser *admin* del grupo para eso.' };
  }
  return { ok: true };
}

export function ensureUserName(sender, pushName) {
  if (isLidJid(sender)) return;
  const u = db.getUser(sender);
  if (pushName && pushName !== u.name) db.setUser(sender, 'name', pushName);
}
