export default {
  command: ['ping', 'p', 'speed', 'latencia'],
  category: 'main',
  description: 'Latencia del bot en vivo.',
  run: async ({ msg, sock, usedPrefix }) => {
    const t0 = Date.now();
    const sent = await sock.sendMessage(
      msg.chat,
      { text: '🦈 Midiendo latencia…' },
      { quoted: msg.key ? msg : undefined },
    );
    const first = Date.now() - t0;
    const ws = sock.ws?.readyState;
    const state = ws === 1 ? 'estable' : ws === undefined ? 'activa' : 'inestable';
    const uptime = process.uptime();
    const d = Math.floor(uptime / 86400);
    const h = Math.floor((uptime % 86400) / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const upTxt = d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m`;
    await new Promise((r) => setTimeout(r, 400));
    const t2 = Date.now();
    await sock.sendMessage(msg.chat, {
      text: `🦈 *Pong · ${first}ms*\n› Edición: *${Date.now() - t2}ms*\n› Conexión: *${state}*\n› Activa desde: *${upTxt}*`,
      edit: sent?.key || sent,
    });
  },
};
