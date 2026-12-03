import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '#config';
import db from '#db';
import { mentionedOrQuoted } from '#bus/serialize.js';
import { logError } from '#utils/errorLog.js';
async function readJson(url) {
  const res = await fetch(url);
  const raw = await res.text();
  const head = raw.trimStart().slice(0, 1);
  if (head === '<') throw new Error(`respuesta HTML ${res.status}`);
  return JSON.parse(raw);
}

const sfwPath = path.join(DATA_DIR, 'anime', 'sfw.json');
const LOCAL = JSON.parse(fs.readFileSync(sfwPath, 'utf8'));

const ALIAS = {
  angry: ['angry', 'enojado', 'enojada'],
  bath: ['bath', 'bañarse', 'banarse'],
  bite: ['bite', 'morder'],
  bleh: ['bleh', 'meh'],
  blush: ['blush', 'sonrojarse'],
  bored: ['bored', 'aburrido', 'aburrida'],
  clap: ['clap', 'aplaudir'],
  coffee: ['coffee', 'cafe', 'café'],
  comfort: ['comfort', 'consolar'],
  cry: ['cry', 'llorar'],
  cuddle: ['cuddle', 'acurrucar'],
  curious: ['curious', 'curioso', 'curiosa'],
  dance: ['dance', 'bailar'],
  draw: ['draw', 'dibujar'],
  drunk: ['drunk', 'ebrio', 'ebria'],
  eat: ['eat', 'comer', 'nom'],
  facepalm: ['facepalm', 'palmada'],
  gaming: ['gaming', 'jugar'],
  happy: ['happy', 'feliz'],
  heat: ['heat', 'calor'],
  highfive: ['highfive', 'chocar'],
  hug: ['hug', 'abrazar'],
  jump: ['jump', 'saltar'],
  kill: ['kill', 'matar'],
  kiss: ['kiss', 'muak', 'besar'],
  kisscheek: ['kisscheek', 'beso'],
  laugh: ['laugh', 'reír', 'reir'],
  lick: ['lick', 'lamer'],
  love: ['love', 'amor'],
  nope: ['nope', 'nop'],
  pat: ['pat', 'acariciar'],
  peek: ['peek'],
  poke: ['poke', 'tocar'],
  pout: ['pout', 'mueca'],
  punch: ['punch', 'golpear'],
  push: ['push', 'empujar'],
  run: ['run', 'correr'],
  sad: ['sad', 'triste'],
  scared: ['scared', 'asustado', 'asustada'],
  scream: ['scream', 'gritar'],
  seduce: ['seduce', 'seducir'],
  shy: ['shy', 'timido', 'timida', 'tímido', 'tímida'],
  sing: ['sing', 'cantar'],
  slap: ['slap', 'bofetada'],
  sleep: ['sleep', 'dormir'],
  smile: ['smile', 'sonreir', 'sonreír'],
  smoke: ['smoke', 'fumar'],
  sniff: ['sniff', 'oler'],
  snuggle: ['snuggle', 'acurrucarse'],
  spit: ['spit', 'escupir'],
  stare: ['stare', 'mirar'],
  step: ['step', 'pisar'],
  think: ['think', 'pensar'],
  thinkhard: ['thinkhard'],
  tickle: ['tickle', 'cosquillas'],
  trip: ['trip', 'tropezar'],
  walk: ['walk', 'caminar'],
  wave: ['wave', 'saludar'],
  wink: ['wink', 'guiñar'],
  blowkiss: ['blowkiss', 'besito'],
  bonk: ['bonk', 'golpe'],
  bully: ['bully', 'molestar'],
  call: ['call', 'llamar'],
  cold: ['cold', 'frio', 'frío'],
  cringe: ['cringe', 'asco'],
  dramatic: ['dramatic', 'drama'],
  handhold: ['handhold', 'tomar'],
  impregnate: ['impregnate', 'embarazar', 'preñar', 'preg'],
  smug: ['smug', 'presumir'],
};

const CAPTIONS = {
  angry: (s) => (s ? 'está de mal humor. Qué sorpresa.' : 'está molesta con'),
  bath: (s) => (s ? 'se está bañando. Privacidad, ¿sí?' : 'está bañando a'),
  bite: (s) => (s ? 'se mordió. Drama innecesario.' : 'mordió a'),
  bleh: (s) => (s ? 'sacó la lengua al vacío.' : 'le hizo bleh a'),
  blush: (s) => (s ? 'se sonrojó. Embarazoso.' : 'se sonrojó por'),
  bored: (s) => (s ? 'está aburrida. Como siempre.' : 'está aburrida de'),
  clap: (s) => (s ? 'aplaude… con ironía.' : 'aplaude por'),
  coffee: (s) => (s ? 'toma café. Prioridades.' : 'toma café con'),
  comfort: (s) => (s ? 'se consuela a sí misma. Patético.' : 'consoló a'),
  cry: (s) => (s ? 'está llorando. Qué espectáculo.' : 'llora por'),
  cuddle: (s) => (s ? 'se acurruca sola.' : 'se acurrucó con'),
  curious: (s) => (s ? 'mira todo con curiosidad.' : 'está curiosa por'),
  dance: (s) => (s ? 'baila. Sin comentarios.' : 'baila con'),
  draw: (s) => (s ? 'dibuja algo. Aceptable.' : 'dibuja inspirada en'),
  drunk: (s) => (s ? 'está demasiado ebria.' : 'está ebria con'),
  eat: (s) => (s ? 'está comiendo. No molestar.' : 'come con'),
  facepalm: (s) => (s ? 'se da una palmada en la cara.' : 'facepalm por'),
  gaming: (s) => (s ? 'está jugando. Productividad cero.' : 'juega con'),
  happy: (s) => (s ? 'está… feliz. Raro.' : 'está feliz con'),
  heat: (s) => (s ? 'tiene calor. Quejarse es su hobby.' : 'tiene calor por'),
  highfive: (s) => (s ? 'chocó los cinco con el aire.' : 'chocó los cinco con'),
  hug: (s) => (s ? 'se abrazó a sí misma. Ok.' : 'abrazó a'),
  jump: (s) => (s ? 'salta. Energía de más.' : 'salta con'),
  kill: (s) => (s ? 'se autoeliminó… dramáticamente.' : 'eliminó a'),
  kiss: (s) => (s ? 'mandó un beso al aire.' : 'besó a'),
  kisscheek: (s) => (s ? 'se besó la mejilla en el espejo.' : 'besó la mejilla de'),
  laugh: (s) => (s ? 'se ríe sola. Sospechoso.' : 'se burla de'),
  lick: (s) => (s ? 'se lamió. Por qué.' : 'lamió a'),
  love: (s) => (s ? 'se quiere mucho. Ego saludable.' : 'siente algo por'),
  nope: (s) => (s ? 'dice que no. Cortante.' : 'le dijo nope a'),
  pat: (s) => (s ? 'se acarició la cabeza.' : 'acarició a'),
  peek: (s) => (s ? 'espió detrás de una puerta.' : 'espió a'),
  poke: (s) => (s ? 'se tocó a sí misma. Ok.' : 'tocó a'),
  pout: (s) => (s ? 'hace pucheros.' : 'hace pucheros con'),
  punch: (s) => (s ? 'golpeó el aire.' : 'le dio un puñetazo a'),
  push: (s) => (s ? 'se empujó. Física dudosa.' : 'empujó a'),
  run: (s) => (s ? 'está corriendo. Huir es válido.' : 'corre con'),
  sad: (s) => (s ? 'está triste. Trabajo no pagado.' : 'está triste por'),
  scared: (s) => (s ? 'está asustada.' : 'está asustada de'),
  scream: (s) => (s ? 'grita al vacío.' : 'le grita a'),
  seduce: (s) => (s ? 'lanza una mirada seductora al vacío.' : 'intenta seducir a'),
  shy: (s) => (s ? 'se puso tímida. Embarazoso.' : 'está demasiado tímida para mirar a'),
  sing: (s) => (s ? 'está cantando. Volumen bajo, por favor.' : 'le canta a'),
  slap: (s) => (s ? 'se dio una bofetada.' : 'abofeteó a'),
  sleep: (s) => (s ? 'está durmiendo. Relatable.' : 'duerme con'),
  smile: (s) => (s ? 'sonríe. Momento raro.' : 'le sonrió a'),
  smoke: (s) => (s ? 'fuma con calma.' : 'fuma con'),
  sniff: (s) => (s ? 'olfatea el aire.' : 'olfatea a'),
  snuggle: (s) => (s ? 'se acurruca con una almohada.' : 'se acurruca con'),
  spit: (s) => (s ? 'se escupió. Clase.' : 'escupió a'),
  stare: (s) => (s ? 'mira el techo sin razón.' : 'mira fijamente a'),
  step: (s) => (s ? 'se pisó. Coordinación cero.' : 'pisó a'),
  think: (s) => (s ? 'piensa… o finge.' : 'no deja de pensar en'),
  thinkhard: (s) => (s ? 'pensa demasiado. Dolor de cabeza.' : 'piensa intensamente en'),
  tickle: (s) => (s ? 'se hace cosquillas.' : 'hace cosquillas a'),
  trip: (s) => (s ? 'se tropezó. Otra vez.' : 'tropezó con'),
  walk: (s) => (s ? 'salió a caminar sola.' : 'pasea con'),
  wave: (s) => (s ? 'se saludó en el espejo.' : 'saluda a'),
  wink: (s) => (s ? 'se guiñó al espejo.' : 'le guiñó a'),
  blowkiss: (s) => (s ? 'mandó un besito al aire.' : 'le lanzó un besito a'),
  bonk: (s) => (s ? 'se dio un bonk.' : 'le dio un bonk a'),
  bully: (s) => (s ? 'se hace bullying sola. Terapia?' : 'molesta a'),
  call: (s) => (s ? 'marca su propio número. Genial.' : 'llamó a'),
  cold: (s) => (s ? 'tiene frío. Quejarse otra vez.' : 'se congela por'),
  cringe: (s) => (s ? 'siente cringe. Justificado.' : 'siente cringe por'),
  dramatic: (s) => (s ? 'hace un drama exagerado.' : 'le hace un drama a'),
  handhold: (s) => (s ? 'se tomó de la mano sola.' : 'tomó de la mano a'),
  impregnate: (s) => (s ? '… prefiero no preguntar.' : 'embarazó a'),
  smug: (s) => (s ? 'presume demasiado.' : 'presume ante'),
};

const COMMANDS = [...new Set(Object.values(ALIAS).flat())];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function resolveKey(command) {
  const c = String(command || '').toLowerCase();
  return Object.keys(ALIAS).find((k) => ALIAS[k].includes(c)) || c;
}

function displayName(jid) {
  try {
    const u = db.getUser(jid);
    if (u?.name) return u.name;
  } catch (e) {
    logError('debug', 'animeReactions:displayName', e, { jid });
  }
  return `@${String(jid).split('@')[0]}`;
}

async function fetchRemote() {
  return null;
}

export default {
  command: COMMANDS,
  category: 'anime',
  description: 'Reacciones anime.',
  run: async ({ msg, sock, command }) => {
    const key = resolveKey(command);
    if (!CAPTIONS[key] && !LOCAL[key]) return msg.reply('🦈 Esa reacción no existe.');
    const who = mentionedOrQuoted(msg) || msg.sender;
    const self = who === msg.sender;
    const from = displayName(msg.sender);
    const to = displayName(who);
    const fn = CAPTIONS[key] || ((s) => (s ? `hace *${key}*` : `hace *${key}* con`));
    const caption = self
      ? `🦈 \`${from}\` ${fn(true)}`
      : `🦈 \`${from}\` ${fn(false)} \`${to}\`.`;

    let url = LOCAL[key]?.length ? pick(LOCAL[key]) : null;
    if (!url) url = await fetchRemote(key);
    if (!url) return msg.reply('🦈 Sin media para esa reacción. Intenta otra.');

    try {
      const isVid = /\.mp4(\?|$)/i.test(String(url)) || String(url).includes('gif');
      if (isVid) {
        await sock.sendMessage(msg.chat, {
          video: { url },
          gifPlayback: true,
          caption,
          mentions: [msg.sender, who].filter(Boolean),
        });
      } else {
        await sock.sendMessage(msg.chat, {
          image: { url },
          caption,
          mentions: [msg.sender, who].filter(Boolean),
        });
      }
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
