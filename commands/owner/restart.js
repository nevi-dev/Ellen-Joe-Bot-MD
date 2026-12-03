export default {
  command: ['restart', 'reiniciar'],
  category: 'owner',
  description: 'Reiniciar el proceso.',
  rowner: true,
  run: async ({ msg }) => {
    await msg.reply('🦈 Reiniciando…');
    setTimeout(() => process.exit(0), 800);
  },
};
