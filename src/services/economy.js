import db from '#db';
import { formatRemaining } from '#utils/time.js';

export function ensureEconomy(chat, usedPrefix) {
  if (chat.adminonly || !chat.economy) {
    return `🦈 Economía desactivada aquí.\nUn admin puede activarla: *${usedPrefix}economy on*`;
  }
  return null;
}

export function currencyOf(settings) {
  return settings?.currency || 'deniques';
}

export function checkCooldown(user, field, label, usedPrefix, command) {
  const until = user[field] || 0;
  if (Date.now() < until) {
    return `🦈 Espera *${formatRemaining(until - Date.now())}* para usar *${usedPrefix}${command}* otra vez.`;
  }
  return null;
}

export function addCoins(chatId, userId, amount) {
  const u = db.getChatUser(chatId, userId);
  const next = Math.max(0, (u.coins || 0) + amount);
  db.setChatUser(chatId, userId, 'coins', next);
  return next;
}

export function setCooldown(chatId, userId, field, ms) {
  db.setChatUser(chatId, userId, field, Date.now() + ms);
}
