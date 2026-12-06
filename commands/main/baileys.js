import { S_WHATSAPP_NET } from '@whiskeysockets/baileys';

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
  command: ['baileys', 'bayleis', 'bails'],
  category: 'main',
  description: 'Salud del socket de Baileys (sin datos sensibles).',
  run: async ({ msg, sock }) => {
    const ping = sock?.ws?.isOpen ? await baileysPing(sock) : { ok: false, ms: null };
    const mem = process.memoryUsage();

    const lines = ['🦈 *Baileys*'];
    lines.push(`› Ping Baileys: ${ping.ok ? `*${fmtMs(ping.ms)}*` : '*sin respuesta*'}`);
    lines.push(`› Socket: *${sock?.ws?.isOpen ? 'abierto' : 'cerrado'}*`);
    lines.push(`› Cuenta: *${maskJid(sock?.user?.phoneNumber || sock?.user?.id)}*`);
    lines.push(`› Proceso: *${fmtDur(process.uptime() * 1000)}* · RAM *${(mem.rss / 1024 / 1024).toFixed(0)} MB*`);
    if (sock?.uptime) lines.push(`› Sesión: *${fmtDur(Date.now() - sock.uptime)}*`);
    if (!ping.ok && ping.error) lines.push(`› Detalle: _${String(ping.error).slice(0, 120)}_`);

    await msg.reply(lines.join('\n'));
  },
};
