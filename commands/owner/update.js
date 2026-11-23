import { exec } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(exec);

export default {
  command: ['update', 'actualizar'],
  category: 'owner',
  description: 'git pull del bot.',
  rowner: true,
  run: async ({ msg }) => {
    await msg.react('⏳');
    try {
      const { stdout, stderr } = await run('git pull', { cwd: process.cwd() });
      await msg.reply(`🦈 *update*\n\`\`\`\n${(stdout || stderr || 'ok').slice(0, 3500)}\n\`\`\``);
    } catch (e) {
      await msg.reply(`🦈 ${e.message}`);
    }
  },
};
