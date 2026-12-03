export default {
  command: ['inspect', 'rawmsg'],
  category: 'owner',
  description: 'Mostrar el JSON crudo del mensaje citado (o del propio).',
  owner: true,
  run: async ({ msg }) => {
    const target = msg.quoted
      ? { id: msg.quoted.id, sender: msg.quoted.sender, message: msg.quoted.message }
      : { key: msg.key, sender: msg.sender, message: msg.message };
    const dump = JSON.stringify(target, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2);
    const chunk = dump.length > 3500 ? `${dump.slice(0, 3500)}\n…` : dump;
    await msg.reply('```\n' + chunk + '\n```');
  },
};
