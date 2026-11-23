import { mentionedOrQuoted } from '#bus/serialize.js';

export default {
  command: ['getpic', 'pfp', 'avatar'],
  category: 'utils',
  description: 'Foto de perfil.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    const who = mentionedOrQuoted(msg, text) || msg.sender;
    try {
      const url = await sock.profilePictureUrl(who, 'image').catch(() => null);
      if (!url) {
        return sock.sendMessage(msg.chat, {
          text: `🦈 Sin foto de perfil para @${who.split('@')[0]}.`,
          mentions: [who],
        });
      }
      await sock.sendMessage(msg.chat, { image: { url }, caption: `🦈 @${who.split('@')[0]}`, mentions: [who] });
    } catch (e) {
      await msg.reply(`🦈 Error getpic: ${e.message}`);
    }
  },
};
