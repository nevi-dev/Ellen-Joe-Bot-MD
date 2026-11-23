import fs from 'node:fs';
import path from 'node:path';
import { COMMANDS_DIR } from '#config';
import { loadCommands } from './loader.js';
import { logger } from '#utils/logger.js';

let timer = null;

export function watchCommands(dir = COMMANDS_DIR) {
  if (!fs.existsSync(dir)) return;
  const reload = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      loadCommands(dir).catch((e) => logger.error('reload comandos', e));
    }, 400);
  };
  const watch = (d) => {
    try {
      fs.watch(d, { recursive: true }, (_e, filename) => {
        if (filename?.endsWith('.js')) reload();
      });
    } catch {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        if (entry.isDirectory()) watch(path.join(d, entry.name));
      }
      fs.watch(d, (_e, filename) => {
        if (filename?.endsWith('.js')) reload();
      });
    }
  };
  watch(dir);
  logger.info('Hot-reload de comandos activo');
}
