import { silenceSignalNoise } from './utils/quiet.js';
import { installProcessHandlers } from './utils/errorLog.js';
import fs from 'node:fs';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { BOT_NAME, BOT_TAGLINE, TMP_DIR, SESSIONS, installGlobalApis } from '#config';
import db from '#db';
import { logger } from '#utils/logger.js';
import { normalizePhone } from '#utils/jid.js';
import { loadCommands } from '#registry/loader.js';
import { watchCommands } from '#registry/watcher.js';
import { startMainBot } from '#connection/main.js';
import { isPrincipalRegistered, wipePrincipalSession } from '#connection/auth.js';

installGlobalApis();
silenceSignalNoise();
installProcessHandlers();

async function askAuthMode() {
  const args = process.argv.slice(2);
  const pairIdx = args.findIndex((a) => a === '--pairing' || a === '--pair');
  if (pairIdx !== -1) {
    const phone = args[pairIdx + 1];
    if (!phone) {
      logger.error('Usa: npm start -- --pairing 18096758983');
      process.exit(1);
    }
    return { pairing: true, phoneNumber: normalizePhone(phone) };
  }
  if (args.includes('--qr')) {
    wipePrincipalSession();
    return { pairing: false };
  }
  if (isPrincipalRegistered()) {
    logger.success('Sesión encontrada — reconectando…');
    return { pairing: false };
  }
  const rl = readline.createInterface({ input, output });
  try {
    console.log('');
    logger.info('¿Cómo vincular a Ellen Joe?');
    console.log('  [1] Código QR');
    console.log('  [2] Pairing code');
    const choice = (await rl.question('Elige 1 o 2: ')).trim();
    if (choice === '2') {
      const raw = await rl.question('Número con código de país (sin +): ');
      return { pairing: true, phoneNumber: normalizePhone(raw) };
    }
    return { pairing: false };
  } finally {
    rl.close();
  }
}

async function main() {
  logger.banner();
  logger.info(`${BOT_NAME} · ${BOT_TAGLINE}`);
  fs.mkdirSync(SESSIONS.principal, { recursive: true });
  fs.mkdirSync(SESSIONS.subs, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  db.initDB();
  db.migrateExtraColumns();
  await loadCommands();
  watchCommands();

  const auth = await askAuthMode();
  await startMainBot(auth);

  const shutdown = (sig) => {
    logger.warn(`Señal ${sig} — cerrando…`);
    db.closeDb();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Fatal al arrancar', err);
  process.exit(1);
});
