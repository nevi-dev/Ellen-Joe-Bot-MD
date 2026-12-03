export default {
  command: ['status', 'estado'],
  category: 'main',
  description: 'Estado del proceso.',
  run: async ({ msg, settings }) => {
    const mem = process.memoryUsage();
    await msg.reply(
      `🦈 Estado\n› Self: *${settings.self ? 'on' : 'off'}*\n` +
      `› RAM: *${(mem.rss / 1024 / 1024).toFixed(1)} MB*\n` +
      `› Node: *${process.version}*\n› Ejecutados: *${settings.commandsejecut || 0}*`
    );
  },
};
