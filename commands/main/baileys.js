import { S_WHATSAPP_NET } from '@nevi-dev/Ellen-Bails';

const CACHE_LABEL = {
  group: 'grupos',
  participating: 'lista de grupos',
  pfp: 'fotos de perfil',
  exists: 'onWhatsApp',
  community: 'comunidades',
};

const fmtMs = (ms) => (ms == null ? '—' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

function fmtDur(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

// Muestra solo los extremos del número: nunca la cuenta completa.
function maskJid(raw = '') {
  const digits = String(raw).split('@')[0].split(':')[0].replace(/\D/g, '');
  if (!digits) return '—';
  if (digits.length <= 7) return `${digits.slice(0, 2)}•••`;
  return `${digits.slice(0, 4)}•••${digits.slice(-3)}`;
}

// Ping real de Baileys: IQ `w:p` al servidor (lo mismo que usa el keepalive).
async function baileysPing(sock) {
  const t0 = Date.now();
  try {
    const res = await sock.query(
      {
        tag: 'iq',
        attrs: { to: S_WHATSAPP_NET, type: 'get', xmlns: 'w:p' },
        content: [{ tag: 'ping', attrs: {} }],
      },
      8000,
    );
    if (!res) return { ok: false, ms: Date.now() - t0 };
    return { ok: true, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, error: e?.message || String(e) };
  }
}

export default {
  command: ['baileys', 'bayleis', 'bails', 'ellenbails'],
  category: 'main',
  description: 'Salud del socket y de Ellen-Bails (sin datos sensibles).',
  run: async ({ msg, sock }) => {
    const ellen = sock?.ellen;
    const ping = sock?.ws?.isOpen ? await baileysPing(sock) : { ok: false, ms: null };
    const snap = ellen?.health?.snapshot?.();
    const caches = ellen?.stats?.().caches || {};
    const mem = process.memoryUsage();

    const lines = ['🦈 *Ellen-Bails*'];
    lines.push(`› Versión: *${ellen?.version || 'Baileys sin fork'}*`);
    lines.push(`› Ping Baileys: ${ping.ok ? `*${fmtMs(ping.ms)}*` : '*sin respuesta*'}`);
    lines.push(
      `› Socket: *${sock?.ws?.isOpen ? 'abierto' : 'cerrado'}*` +
        (snap ? ` · conectado hace *${fmtDur(snap.uptimeMs)}*` : ''),
    );
    lines.push(`› Cuenta: *${maskJid(sock?.user?.phoneNumber || sock?.user?.id)}*`);

    if (snap) {
      lines.push(`› Sin actividad: *${fmtDur(snap.idleMs)}*`);
      if (snap.ping?.lastMs) lines.push(`› Ping del watchdog: *${fmtMs(snap.ping.lastMs)}* · fallos seguidos *${snap.ping.failures}*`);
      lines.push(`› Sondas del watchdog: *${snap.probesOk}/${snap.probes} ok* · reciclados *${snap.reconnects}*`);
      if (snap.lastReconnectReason) lines.push(`› Último reciclado: _${snap.lastReconnectReason}_`);
      if (snap.maxTickLagMs > 2000) lines.push(`› ⚠ Event loop bloqueado hasta *${fmtDur(snap.maxTickLagMs)}*`);
      if (ping.ok && snap.idleMs > 12 * 60_000) lines.push('› ⚠ Stream en silencio: el watchdog va a reciclar el socket');
      lines.push(`› Consultas p50/p95: *${fmtMs(snap.latency.p50)} / ${fmtMs(snap.latency.p95)}*`);
    }

    const cacheLines = Object.entries(caches)
      .filter(([, c]) => c.size > 0)
      .map(([name, c]) => `› Caché ${CACHE_LABEL[name] || name}: *${c.hitRate}%* de acierto (${c.size} en memoria)`);
    if (cacheLines.length) lines.push(...cacheLines);
    else if (ellen) lines.push('› Caché: aún sin datos');

    lines.push(`› RAM: *${(mem.rss / 1024 / 1024).toFixed(0)} MB* · proceso *${fmtDur(process.uptime() * 1000)}*`);
    if (!ping.ok && ping.error) lines.push(`› Detalle: _${String(ping.error).slice(0, 120)}_`);

    await msg.reply(lines.join('\n'));
  },
};
