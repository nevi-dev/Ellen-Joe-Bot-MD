import { logError } from './errorLog.js';

const SILENT_PREFIXES = [
  'Closing session:',
  'Opening session:',
  'Session already open',
  'Session already closed',
  'Removing old closed session:',
  'Migrating session to:',
];

function isNoise(value) {
  if (typeof value !== 'string') return false;
  return SILENT_PREFIXES.some((prefix) => value.startsWith(prefix));
}

function textOf(args) {
  return args
    .filter((a) => typeof a === 'string')
    .join(' ')
    .slice(0, 500);
}

export function silenceSignalNoise() {
  if (globalThis.__ellenQuiet) return;
  globalThis.__ellenQuiet = true;

  const info = console.info.bind(console);
  const warn = console.warn.bind(console);
  const error = console.error.bind(console);

  console.info = (...args) => {
    if (isNoise(args[0])) return;
    info(...args);
  };

  console.warn = (...args) => {
    const text = textOf(args);
    if (isNoise(args[0])) {
      logError('debug', 'libsignal', text);
      return;
    }
    logError('warn', 'libsignal', text);
    warn(...args);
  };

  console.error = (...args) => {
    logError('error', 'libsignal', textOf(args));
    error(...args);
  };
}
