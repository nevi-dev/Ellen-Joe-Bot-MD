import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { COMMANDS_DIR } from '#config';
import { clearRegistry, registerCommand, commands } from './registry.js';
import { logger } from '#utils/logger.js';

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      walk(full, out);
    } else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

export async function loadCommands(dir = COMMANDS_DIR) {
  clearRegistry();
  const files = walk(dir);
  let errors = 0;
  for (const file of files) {
    try {
      const key = path.relative(dir, file).replace(/\\/g, '/').replace(/\.js$/, '');
      const mod = await import(`${pathToFileURL(file).href}?t=${Date.now()}`);
      registerCommand(mod, key);
    } catch (e) {
      errors++;
      logger.error(`Error cargando ${path.basename(file)}`, e);
    }
  }
  logger.success(`${commands.size} alias de comando · ${files.length} archivos${errors ? ` · ${errors} errores` : ''}`);
  return { total: files.length, aliases: commands.size, errors };
}
