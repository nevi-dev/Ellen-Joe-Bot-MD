export default {
  command: ['groupinfo', 'gp'],
  category: 'group',
  description: 'Info del grupo.',
  group: true,
  run: async ({ msg, chat, groupMetadata }) => {
    await msg.reply(
      `🦈 *${groupMetadata?.subject || 'Grupo'}*\n` +
      `› Miembros: *${groupMetadata?.participants?.length || '?'}*\n` +
      `› Welcome: *${chat.welcome ? 'on' : 'off'}* · Gacha: *${chat.gacha ? 'on' : 'off'}* · Eco: *${chat.economy ? 'on' : 'off'}*\n` +
      `› NSFW: *${chat.nsfw ? 'on' : 'off'}* · Antilink: *${chat.antilinks ? 'on' : 'off'}*`
    );
  },
};
