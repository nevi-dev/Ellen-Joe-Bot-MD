import chalk from 'chalk';
import { logError } from './errorLog.js';

const debugEnabled = () => process.env.ELLEN_DEBUG === '1';

function stamp() {
  return new Date().toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    hour12: false,
  });
}

export const logger = {
  info: (m) => console.log(chalk.cyan('INFO'), chalk.gray(stamp()), m),
  success: (m) => console.log(chalk.green('OK'), chalk.gray(stamp()), m),
  warn: (m, e) => {
    logError('warn', m, e);
    console.log(chalk.yellow('WARN'), chalk.gray(stamp()), m, e?.message || e || '');
  },
  error: (m, e) => {
    logError('error', m, e);
    console.log(chalk.red('ERR'), chalk.gray(stamp()), m, e?.stack || e || '');
  },
  debug: (m, e) => {
    logError('debug', m, e);
    if (debugEnabled()) console.log(chalk.gray('DEBUG'), chalk.gray(stamp()), m, e?.message || e || '');
  },
  banner: () => {
    console.log(chalk.magentaBright('\n🦈 Ellen Joe Bot MD · Victoria Housekeeping\n'));
  },
  message({ botJid, pushName, sender, isGroup, groupName, chat, command, preview, status }) {
    const lines = [
      chalk.bold.blue('╭─ mensaje ───────────────────'),
      `│ ${chalk.cyan('Bot')}: ${chalk.white(botJid || '?')}`,
      `│ ${chalk.yellow('Hora')}: ${chalk.white(stamp())}`,
      `│ ${chalk.blueBright('Usuario')}: ${chalk.white(pushName || 'Sin nombre')}`,
      `│ ${chalk.magenta('Remitente')}: ${chalk.white(sender || '?')}`,
      isGroup
        ? `│ ${chalk.green('Grupo')}: ${chalk.white(groupName || chat || '?')}`
        : `│ ${chalk.green('Chat')}: ${chalk.white('Privado')}`,
      `│ ${chalk.gray('JID')}: ${chalk.white(chat || '?')}`,
      command
        ? `│ ${chalk.cyanBright('Comando')}: ${chalk.white(command)}`
        : `│ ${chalk.cyanBright('Contenido')}: ${chalk.gray(String(preview || '').slice(0, 80) || '(sin texto)')}`,
      status ? `│ ${chalk.white('Estado')}: ${status}` : null,
      chalk.bold.blue('╰─────────────────────────────'),
    ].filter(Boolean);
    console.log(lines.join('\n'));
  },
};
