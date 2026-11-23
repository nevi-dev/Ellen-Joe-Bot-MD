import { listLiveSubBots } from '#connection/subbot.js';
import { jidToNumber, botJidFromSock } from '#utils/jid.js';
import db from '#db';
import { logError } from '#utils/errorLog.js';

export default {
  command: ['bots', 'sockets', 'subs'],
  category: 'socket',
  description: 'Listar sockets activos.',
  run: async ({ msg, sock, args }) => {
    const main = botJidFromSock(globalThis.sock || sock);
    const mainNum = jidToNumber(main);
    const subs = listLiveSubBots();
    const showAll = String(args[0] || '').toLowerCase() === 'all';
    let groupMembers = null;
    if (msg.isGroup && !showAll) {
      try {
        const meta = await sock.groupMetadata(msg.chat);
        groupMembers = new Set((meta.participants || []).map((p) => jidToNumber(p.id || p)));
      } catch (e) {
        logError('debug', 'bots:groupMetadata', e, { chat: msg.chat });
      }
    }
    const lines = [];
    const mentions = [];
    if (mainNum && (!groupMembers || groupMembers.has(mainNum))) {
      const s = db.getSettings(main);
      lines.push(`› [Principal *${s?.namebot || 'Ellen'}*] @${mainNum}`);
      mentions.push(main);
    }
    for (const c of subs) {
      const num = c.userId || jidToNumber(c.user?.id);
      if (!num) continue;
      if (groupMembers && !groupMembers.has(num)) continue;
      const jid = `${num}@s.whatsapp.net`;
      const s = db.getSettings(jid);
      lines.push(`› [Sub *${s?.namebot || 'Ellen'}*] @${num}`);
      mentions.push(jid);
    }
    const total = 1 + subs.length;
    const body = `🦈 *Sockets activos* (${total})\n› Principales: 1\n› Subs: ${subs.length}\n\n${lines.join('\n') || '_Ninguno visible aquí._'}${showAll ? '' : '\n\n_Usa *bots all* para ver todos._'}`;
    await sock.sendMessage(msg.chat, { text: body, mentions }, { quoted: msg.key ? { key: msg.key, message: msg.message } : undefined });
  },
};
