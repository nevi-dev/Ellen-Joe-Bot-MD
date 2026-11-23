import { loadCommands } from '#registry/loader.js';

export default {
  command: ['reload', 'recargar', 'fix'],
  category: 'socket',
  description: 'Recargar comandos.',
  owner: true,
  run: async ({ msg }) => {
    const r = await loadCommands();
    await msg.reply(`🦈 Recargado.\n› Archivos: *${r.total}*\n› Alias: *${r.aliases}*`);
  },
};
