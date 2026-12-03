
import { normalizeCmd } from '#utils/text.js';

export const commands = new Map();

export const hooks = [];

export function clearRegistry() {
  commands.clear();
  hooks.length = 0;
}

function registerOne(cmd, key, idx = 0) {
  if (!cmd) return;
  const allFn = typeof cmd.all === 'function' ? cmd.all : null;
  const beforeFn = typeof cmd.before === 'function' ? cmd.before : null;
  if (allFn || beforeFn) {
    hooks.push({ key: idx ? `${key}#${idx}` : key, all: allFn, before: beforeFn });
  }
  if (typeof cmd.run !== 'function') return;
  const names = (Array.isArray(cmd.command) ? cmd.command : [cmd.command])
    .filter(Boolean)
    .map((c) => normalizeCmd(c));
  for (const name of names) {
    commands.set(name, {
      ...cmd,
      command: names,
      key: idx ? `${key}#${idx}` : key,
      category: cmd.category || 'general',
      description: cmd.description || '',
      rowner: !!cmd.rowner,
      owner: !!cmd.owner,
      admin: !!cmd.admin,
      botAdmin: !!cmd.botAdmin,
      group: !!cmd.group,
      private: !!cmd.private,
    });
  }
}

export function registerCommand(mod, key) {
  const cmd = mod?.default ?? mod;
  if (!cmd) return;
  if (Array.isArray(cmd)) {
    cmd.forEach((c, i) => registerOne(c, key, i));
    return;
  }
  registerOne(cmd, key);
}

export function getCommand(name) {
  return commands.get(normalizeCmd(name)) || null;
}

export function listByCategory() {
  const map = new Map();
  for (const cmd of new Set(commands.values())) {
    const cat = cmd.category || 'general';
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat).push(cmd);
  }
  return map;
}
