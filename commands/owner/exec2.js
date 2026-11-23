import { exec } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(exec);

export default {
  command: ['exec2', '$', 'shell'],
  category: 'owner',
  description: 'Shell (rowner).',
  rowner: true,
  run: async ({ msg, text }) => {
    if (!text) return msg.reply('🦈 Escribe un comando shell.');
    try {
      await msg.react('⏳');
      const { stdout, stderr } = await run(text, { cwd: process.cwd(), timeout: 60_000, maxBuffer: 1024 * 1024 * 4 });
      const out = (stdout || stderr || 'ok').toString().slice(0, 4000);
      await msg.reply('```\n' + out + '\n```');
    } catch (e) {
      await msg.reply('```\n' + String(e.stdout || e.stderr || e.message).slice(0, 4000) + '\n```');
    }
  },
};
