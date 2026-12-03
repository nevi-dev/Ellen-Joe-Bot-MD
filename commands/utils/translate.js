import { logError } from '#utils/errorLog.js';

async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  if (raw.trimStart().startsWith('<')) throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

export default {
  command: ['translate', 'trad', 'traducir'],
  category: 'utils',
  description: 'Traducir texto.',
  run: async ({ msg, sock, usedPrefix, command, args, text }) => {
    let lang = 'es';
    let body = '';
    if (args[0] && /^[a-z]{2}$/i.test(args[0])) {
      lang = args[0].toLowerCase();
      body = args.slice(1).join(' ');
    } else {
      body = text || '';
    }
    if (!body && msg.quoted?.message) {
      const q = msg.quoted.message;
      body =
        q.conversation ||
        q.extendedTextMessage?.text ||
        q.imageMessage?.caption ||
        q.videoMessage?.caption ||
        '';
    }
    if (!body.trim()) return msg.reply(`🦈 Uso: *${usedPrefix}${command} [lang] <texto>*`);
    await msg.react('⏳');
    let out = '';
    try {
      const json = await readJson(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(body.slice(0, 450))}&langpair=autodetect|${lang}`,
      );
      const t = String(json?.responseData?.translatedText || '');
      if (t && !t.includes('MYMEMORY WARNING')) out = t;
    } catch (e) {
      logError('debug', 'translate:mymemory', e, { lang });
    }
    if (!out) {
      try {
        const delirius = globalThis.APIs?.delirius;
        const json = await readJson(
          `${delirius.url}/tools/translate?text=${encodeURIComponent(body.slice(0, 450))}&language=${lang}`,
        );
        if (json?.status && json?.data) out = String(json.data);
      } catch (e) {
        logError('debug', 'translate:delirius', e, { lang });
      }
    }
    if (!out) {
      await msg.react('✖️');
      return msg.reply('🦈 No pude traducir eso ahora. Cupo agotado o fuente caída.');
    }
    await msg.react('🦈');
    await msg.reply(`🦈 *${lang}*\n${out}`);
  },
};
