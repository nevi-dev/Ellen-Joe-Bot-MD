import db from '#db';
import { currencyOf } from '#services/economy.js';
import { formatRemaining } from '#utils/time.js';
import { botJidFromSock, isConfiguredBotOnline } from '#utils/jid.js';

async function clearOrWarnAfk({ msg, sock, chat, settings }) {
  const botJid = botJidFromSock(sock);
  if (chat?.primaryBot && chat.primaryBot !== botJid && isConfiguredBotOnline(chat.primaryBot)) return;
  const cu = db.getChatUser(msg.chat, msg.sender);
  if (typeof cu.afk === 'number' && cu.afk > -1) {
    const ms = Date.now() - cu.afk;
    const minutes = Math.floor(ms / 60000);
    const hours = Math.floor(ms / 3600000);
    let coins = minutes * 8;
    const bonuses = Math.floor(hours / 3);
    for (let i = 0; i < bonuses; i++) {
      coins += Math.floor(Math.random() * (1500 - 300 + 1)) + 300;
    }
    db.setChatUser(msg.chat, msg.sender, 'coins', (cu.coins || 0) + coins);
    const name = db.getUser(msg.sender)?.name || msg.sender.split('@')[0];
    const reward = coins > 0 ? `\n› Recompensa: *¥${coins.toLocaleString()} ${currencyOf(settings)}*` : '';
    await msg.reply(
      `🦈 *${name}* ya no está AFK.\n› Motivo: *${cu.afkReason || 'sin especificar'}*\n› Tiempo: *${formatRemaining(ms)}*${reward}`,
    );
    db.setChatUser(msg.chat, msg.sender, 'afk', -1);
    db.setChatUser(msg.chat, msg.sender, 'afkReason', '');
  }
  const jids = [...new Set([...(msg.mention || []), ...(msg.quoted?.sender ? [msg.quoted.sender] : [])])].filter(
    (j) => j && j.endsWith('@s.whatsapp.net') && j !== msg.sender,
  );
  for (const jid of jids) {
    const target = db.getChatUser(msg.chat, jid);
    if (!target || typeof target.afk !== 'number' || target.afk < 0) continue;
    const name = db.getUser(jid)?.name || jid.split('@')[0];
    await msg.reply(
      `🦈 *${name}* está AFK.\n› Motivo: *${target.afkReason || 'sin especificar'}*\n› Tiempo: *${formatRemaining(Date.now() - target.afk)}*`,
    );
  }
}

export default {
  command: ['afk'],
  category: 'profile',
  description: 'Activar modo ausente.',
  before: clearOrWarnAfk,
  run: async ({ msg, args }) => {
    const reason = args.join(' ').trim();
    db.setChatUser(msg.chat, msg.sender, 'afk', Date.now());
    db.setChatUser(msg.chat, msg.sender, 'afkReason', reason);
    const name = db.getUser(msg.sender)?.name || msg.sender.split('@')[0];
    await msg.reply(`🦈 *${name}* está AFK.\n› Motivo: *${reason || 'Sin especificar'}*`);
  },
};
