export default {
  command: ['tagall', 'tag'],
  category: 'group',
  description: 'Mencionar a todos.',
  admin: true,
  group: true,
  run: async ({ msg, sock, text, participants }) => {
    const mentions = participants.map((p) => p.id).filter(Boolean);
    const body = text || '🦈 Atención.';
    await sock.sendMessage(msg.chat, { text: body, mentions });
  },
};
