import { format } from 'node:util';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT } from '#config';

export default {
  command: ['exec', 'ex', 'e', '>', '=>'],
  category: 'owner',
  description: 'Ejecutar JS (rowner).',
  rowner: true,
  run: async ({ msg, sock, command, text, db, args }) => {
    if (!text) return msg.reply('🦈 Escribe código.');
    const require = createRequire(pathToFileURL(ROOT + '/').href);
    const code = command === '=>' || command === '>' ? `return (${text})` : text;
    try {
      await msg.react('⏳');
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      const fn = new AsyncFunction('msg', 'sock', 'db', 'require', 'args', 'console', code);
      const result = await fn(msg, sock, db, require, args, console);
      await msg.reply('```\n' + format(result) + '\n```');
    } catch (e) {
      await msg.reply('```\n' + format(e) + '\n```');
    }
  },
};
