import { logError } from './errorLog.js';

const SILENT_PREFIXES = [
  'Closing session:',
  'Opening session:',
  'Session already open',
  'Session already closed',
  'Removing old closed session:',
  'Migrating session to:',
  // Ruido interno de libsignal: se repite por cada mensaje con la sesión
  // reciclada y llenaba la consola sin aportar nada.
  'Decrypted message with closed session',
  'Closing open session in favor of incoming prekey bundle',
  'Failed to decrypt message with any known session',
  'Session error:',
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

  const log = console.log.bind(console);
  const info = console.info.bind(console);
  const warn = console.warn.bind(console);
  const error = console.error.bind(console);

  console.log = (...args) => {
    if (isNoise(args[0])) return;
    log(...args);
  };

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
    const text = textOf(args);
    if (isNoise(args[0])) {
      logError('debug', 'libsignal', text);
      return;
    }
    logError('error', 'libsignal', text);
    error(...args);
  };
}
