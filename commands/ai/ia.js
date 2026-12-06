import { BRAND } from '#config';
import { logError } from '#utils/errorLog.js';

const TRAITS = `Eres Ellen Joe (Ellen), agente de Victoria Housekeeping Co. en Zenless Zone Zero.
Personalidad: calmada, seca, sarcasmo suave, profesional de maid cazadora. Te gustan los tiburones, el mar y la dulzura de la pastelería; te da pereza el trabajo innecesario pero siempre terminas siendo eficiente y precisa.
Hablas español natural, frases cortas o medias, sin sonar robótica, sin exceso de emojis. Nunca dices que eres un modelo de lenguaje: si preguntan quién eres, eres Ellen Joe.
Ayudas con lo que te pidan sin romper el personaje.`;

function contextBlock({ settings, isGroup, groupMetadata, pushName, user, isOwner, isAdmin, isRowner, sender }) {
  const roleName = isRowner ? 'rowner (creador principal)' : isOwner ? 'owner' : isAdmin ? 'admin del grupo' : 'usuario normal';
  const lugar = isGroup ? `GRUPO de WhatsApp llamado "${groupMetadata?.subject || 'desconocido'}"` : 'chat PRIVADO';
  const nombre = user?.name || pushName || 'desconocido';
  return `CONTEXTO ACTUAL:
- Estás en un ${lugar}.
- Quien habla: ${nombre} (jid ${sender}).
- Su rol: ${roleName}.
- Bot: ${settings?.botname || BRAND.botname}.
Trata al usuario acorde a su rol: cercano y leal con el creador, correcto con el resto.`;
}

async function askAlyacore(payload, chat) {
  const alyacore = globalThis.APIs?.alyacore;
  if (!alyacore?.url) return '';
  try {
    const res = await fetch(
      `${alyacore.url}/ai/chatgpt?text=${encodeURIComponent(payload)}&key=${encodeURIComponent(alyacore.key || '')}`,
      { signal: AbortSignal.timeout(60000) },
    );
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) throw new Error('HTML');
    const json = await res.json();
    return json?.status && json.result ? String(json.result) : '';
  } catch (e) {
    logError('debug', 'ia:alyacore', e, { chat });
    return '';
  }
}

export default {
  command: ['ia', 'chatgpt', 'gpt', 'ellen', 'ellenia'],
  category: 'ai',
  description: 'Asistente IA con personalidad de Ellen.',
  run: async (ctx) => {
    const { msg, usedPrefix, command, text, settings, isOwner, isAdmin, isRowner, user } = ctx;
    if (!text) return msg.reply(`🦈 Uso: *${usedPrefix}${command} <pregunta>*`);
    await msg.react('⏳');
    const sys = `${TRAITS}\n\n${contextBlock({ settings, isGroup: msg.isGroup, groupMetadata: ctx.groupMetadata, pushName: msg.pushName, user, isOwner, isAdmin, isRowner, sender: msg.sender })}`;
    let answer = await askAlyacore(`${sys}\n\nUsuario: ${text}`, msg.chat);
    if (answer) {
      await msg.react('🦈');
      return msg.reply(`🦈 ${answer}`);
    }
    if (!answer) {
      try {
        const base = globalThis.ELLEN_API?.base;
        const key = globalThis.ELLEN_API?.apiKey;
        const res = await fetch(`${base}/api/gemini`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(key ? { 'x-api-key': key } : {}),
          },
          body: JSON.stringify({
            prompt: text,
            messages: [{ role: 'system', content: sys }, { role: 'user', content: text }],
            model: 'flash-lite',
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) throw new Error('HTML');
        const json = await res.json();
        if (!res.ok || json.success === false) throw new Error(json.error?.message || json.error || json.message || 'HTTP ' + res.status);
        answer = String(json.text || json.data?.text || json.answer || '');
      } catch (e) {
        logError('debug', 'ia:ellenApi', e, { chat: msg.chat });
      }
    }
    if (!answer) {
      try {
        const base = globalThis.ELLEN_API?.base;
        const key = globalThis.ELLEN_API?.apiKey;
        const res = await fetch(`${base}/api/deepseek`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(key ? { 'x-api-key': key } : {}),
          },
          body: JSON.stringify({
            prompt: text,
            messages: [{ role: 'system', content: sys }, { role: 'user', content: text }],
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) throw new Error('HTML');
        const json = await res.json();
        if (!res.ok || json.success === false) throw new Error(json.error?.message || json.error || json.message || 'HTTP ' + res.status);
        if (json.text) answer = String(json.text);
      } catch (e) {
        logError('debug', 'ia:deepseek', e, { chat: msg.chat });
      }
    }
    if (!answer) {
      try {
        const yuki = globalThis.APIs?.yuki;
        if (yuki?.url) {
          const payload = `${sys}\n\nUsuario: ${text}`;
          const res = await fetch(
            `${yuki.url}/ai/gptprompt?text=${encodeURIComponent(text)}&prompt=${encodeURIComponent(payload)}&key=${encodeURIComponent(yuki.key || '')}`,
          );
          const ct = res.headers.get('content-type') || '';
          if (!ct.includes('application/json')) throw new Error('HTML');
          const json = await res.json();
          const out = json?.result?.text || json?.result || json?.results;
          if (out) answer = String(out);
        }
      } catch (e) {
        logError('debug', 'ia:yuki', e, { chat: msg.chat });
      }
    }
    if (!answer) return msg.reply('🦈 Sin respuesta útil. Repéntelo más tarde.');
    await msg.react('🦈');
    await msg.reply(`🦈 ${answer}`);
  },
};
