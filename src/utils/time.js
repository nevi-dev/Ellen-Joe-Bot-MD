export function formatRemaining(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts = [];
  if (h) parts.push(`${h} hora${h === 1 ? '' : 's'}`);
  if (m) parts.push(`${m} minuto${m === 1 ? '' : 's'}`);
  if (sec || !parts.length) parts.push(`${sec} segundo${sec === 1 ? '' : 's'}`);
  return parts.join(' ');
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
