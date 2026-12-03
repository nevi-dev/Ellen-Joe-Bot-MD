import { LINKS } from '#config';

export default {
  command: ['invite', 'invitar', 'group', 'grupo'],
  category: 'main',
  description: 'Links oficiales.',
  run: async ({ msg }) => {
    await msg.reply(
      `🦈 *Enlaces Ellen Joe*\n› Grupo: ${LINKS.gp1}\n› Comunidad: ${LINKS.comunidad1}\n› Canal: ${LINKS.channel}`,
    );
  },
};
