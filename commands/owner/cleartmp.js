import fs from 'node:fs';
import { TMP_DIR } from '#config';
import { cleanTmp } from '#utils/tmpCleanup.js';

export default {
  command: ['cleartmp', 'limpiartmp'],
  category: 'owner',
  description: 'Forzar limpieza de la carpeta temporal.',
  owner: true,
  run: async ({ msg }) => {
    const before = fs.existsSync(TMP_DIR) ? fs.readdirSync(TMP_DIR).length : 0;
    cleanTmp(0);
    const after = fs.existsSync(TMP_DIR) ? fs.readdirSync(TMP_DIR).length : 0;
    await msg.reply(`🦈 tmp limpiado: *${Math.max(before - after, 0)}* archivo(s) eliminado(s).`);
  },
};
