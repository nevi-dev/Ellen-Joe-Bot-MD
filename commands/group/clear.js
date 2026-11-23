export default {
  command: ['clear', 'limpiar'],
  category: 'group',
  description: 'Borrar el chat (solo visual).',
  group: true,
  admin: true,
  run: async ({ msg, sock }) => {
    await sock.sendMessage(msg.chat, { text: '🦈 Chat limpio…\n'.repeat(30) });
  },
};
