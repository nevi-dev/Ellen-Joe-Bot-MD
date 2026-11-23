export default {
  command: ['hidetag', 'notify', 'n'],
  category: 'group',
  description: 'Mencionar a todos oculto.',
  admin: true,
  group: true,
  run: async ({ msg, sock, text, participants }) => {
    const mentions = (participants || []).map((p) => p.id).filter(Boolean);
    const body = text || '🦈 Atención.';
    await sock.sendMessage(msg.chat, { text: body, mentions });
  },
};
