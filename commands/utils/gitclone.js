const REPO_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+?)(?:\.git)?\/?$/i;

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString('es-ES');
  } catch {
    return iso || '—';
  }
}

export default {
  command: ['gitclone', 'git'],
  category: 'utils',
  description: 'Descargar repo de GitHub.',
  run: async ({ msg, sock, usedPrefix, command, text }) => {
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <url|nombre>*`);
    try {
      await msg.react('⏳');
      let owner;
      let repo;
      const m = text.trim().match(REPO_RE);
      if (m) {
        owner = m[1];
        repo = m[2];
      } else {
        const search = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(text)}`, { headers: { 'User-Agent': 'Ellen-Bot' } });
        const sj = await search.json();
        const item = sj?.items?.[0];
        if (!item) return msg.reply('🦈 No encontré ese repo.');
        owner = item.owner.login;
        repo = item.name;
      }
      const infoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers: { 'User-Agent': 'Ellen-Bot' } });
      const info = await infoRes.json();
      if (!infoRes.ok) return msg.reply(`🦈 GitHub: ${info.message || infoRes.status}`);
      const zipRes = await fetch(`https://github.com/${owner}/${repo}/archive/refs/heads/main.zip`);
      if (!zipRes.ok) return msg.reply('🦈 No pude bajar el zip.');
      const zip = Buffer.from(await zipRes.arrayBuffer());
      const caption = `🦈 *${info.full_name}*\n› ⭐ ${info.stargazers_count} · 🍴 ${info.forks_count}\n› ${info.description || 'Sin descripción'}\n› Actualizado: ${fmtDate(info.updated_at)}\n› ${info.html_url}`;
      if (info.owner?.avatar_url) {
        await sock.sendMessage(msg.chat, { image: { url: info.owner.avatar_url }, caption });
      } else {
        await msg.reply(caption);
      }
      await sock.sendMessage(msg.chat, {
        document: zip,
        mimetype: 'application/zip',
        fileName: `${repo}-${owner}.zip`,
      });
    } catch (e) {
      await msg.reply(`🦈 Error gitclone: ${e.message}`);
    }
  },
};
