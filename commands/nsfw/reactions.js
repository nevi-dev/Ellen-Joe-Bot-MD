import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '#config';
import db from '#db';
import { mentionedOrQuoted } from '#bus/serialize.js';
import { logError } from '#utils/errorLog.js';

const MEDIA = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'anime', 'nsfw.json'), 'utf8'));

const CAPTIONS = {
  anal: (a, b, self) => (self ? 'se la metió… sin filtro.' : `se la metió a ${b}`),
  cum: (a, b, self) => (self ? 'se vino… omitamos detalles.' : `se vino dentro de ${b}`),
  undress: (a, b, self) => (self ? 'se está quitando la ropa.' : `le está quitando la ropa a ${b}`),
  fuck: (a, b, self) => (self ? 'se entrega al deseo.' : `se está cogiendo a ${b}`),
  spank: (a, b, self) => (self ? 'se da una nalgada.' : `le da una nalgada a ${b}`),
  lickpussy: (a, b, self) => (self ? 'está lamiendo…' : `le lame a ${b}`),
  fap: (a, b, self) => (self ? 'se masturba.' : `se masturba pensando en ${b}`),
  grope: (a, b, self) => (self ? 'se manosea.' : `manosea a ${b}`),
  sixnine: (a, b, self) => (self ? 'hace un 69 consigo.' : `hace un 69 con ${b}`),
  suckboobs: (a, b, self) => (self ? 'chupa tetas al aire.' : `le chupa las tetas a ${b}`),
  grabboobs: (a, b, self) => (self ? 'agarra tetas imaginarias.' : `le agarra las tetas a ${b}`),
  blowjob: (a, b, self) => (self ? 'practica una mamada.' : `le da una mamada a ${b}`),
  boobjob: (a, b, self) => (self ? 'hace una rusa.' : `le hace una rusa a ${b}`),
  footjob: (a, b, self) => (self ? 'hace footjob.' : `le hace footjob a ${b}`),
  yuri: (a, b, self) => (self ? 'hace tijeras.' : `hace tijeras con ${b}`),
  cummouth: (a, b, self) => (self ? 'llena una boca.' : `llena la boca de ${b}`),
  cumshot: (a, b, self) => (self ? 'disparó…' : `le dio un cumshot a ${b}`),
  handjob: (a, b, self) => (self ? 'se hace una paja.' : `le hace una paja a ${b}`),
  lickass: (a, b, self) => (self ? 'lame un culo.' : `le lame el culo a ${b}`),
  lickdick: (a, b, self) => (self ? 'chupa con ganas.' : `se la mete a ${b}`),
  fingering: (a, b, self) => (self ? 'se mete los dedos.' : `le mete los dedos a ${b}`),
  creampie: (a, b, self) => (self ? 'terminó dentro…' : `terminó dentro de ${b}`),
  facesitting: (a, b, self) => (self ? 'se sienta en una cara.' : `se sienta en la cara de ${b}`),
  deepthroat: (a, b, self) => (self ? 'traga hasta el fondo.' : `le hace garganta profunda a ${b}`),
  thighjob: (a, b, self) => (self ? 'frotando entre muslos.' : `le hace thighjob a ${b}`),
  bondage: (a, b, self) => (self ? 'está atado/a.' : `ató a ${b}`),
  pegging: (a, b, self) => (self ? 'recibe lo inesperado.' : `le da por detrás a ${b}`),
  futanari: (a, b, self) => (self ? 'muestra lo mejor de ambos.' : `le demuestra a ${b}`),
  yaoi: (a, b, self) => (self ? 'momento intenso.' : `se lo pasó genial con ${b}`),
  bukkake: (a, b, self) => (self ? 'terminó… especial.' : `invitó a acabar encima de ${b}`),
  orgy: (a, b, self) => (self ? 'está en una orgía.' : `organizó una orgía con ${b}`),
  squirting: (a, b, self) => (self ? 'llegó al límite.' : `llevó al límite a ${b}`),
};

const ALIAS = {
  anal: ['anal', 'violar'],
  cum: ['cum'],
  undress: ['undress', 'encuerar'],
  fuck: ['fuck', 'coger'],
  spank: ['spank', 'nalgada'],
  lickpussy: ['lickpussy'],
  fap: ['fap', 'paja'],
  grope: ['grope'],
  sixnine: ['sixnine', '69'],
  suckboobs: ['suckboobs'],
  grabboobs: ['grabboobs'],
  blowjob: ['blowjob', 'mamada', 'bj'],
  boobjob: ['boobjob'],
  footjob: ['footjob'],
  yuri: ['yuri', 'tijeras'],
  cummouth: ['cummouth', 'cummoth'],
  cumshot: ['cumshot'],
  handjob: ['handjob'],
  lickass: ['lickass'],
  lickdick: ['lickdick'],
  fingering: ['fingering'],
  creampie: ['creampie'],
  facesitting: ['facesitting'],
  deepthroat: ['deepthroat'],
  thighjob: ['thighjob'],
  bondage: ['bondage'],
  pegging: ['pegging'],
  futanari: ['futanari', 'futa'],
  yaoi: ['yaoi'],
  bukkake: ['bukkake'],
  orgy: ['orgy', 'orgia'],
  squirting: ['squirt', 'squirting'],
};

const COMMANDS = [...new Set(Object.values(ALIAS).flat())];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function resolveKey(command) {
  return Object.keys(ALIAS).find((k) => ALIAS[k].includes(command)) || command;
}

function mediaFor(key) {
  if (MEDIA[key]?.length) return MEDIA[key];
  if (key === 'sixnine' && MEDIA['69']?.length) return MEDIA['69'];
  if (key === 'cummouth' && MEDIA.cummoth?.length) return MEDIA.cummoth;
  if (key === '69' && MEDIA.sixnine?.length) return MEDIA.sixnine;
  return null;
}

function displayName(jid) {
  try {
    const u = db.getUser(jid);
    if (u?.name) return u.name;
  } catch (e) {
    logError('debug', 'nsfwReactions:displayName', e, { jid });
  }
  return `@${String(jid).split('@')[0]}`;
}

export default {
  command: COMMANDS,
  category: 'nsfw',
  description: 'Reacciones NSFW.',
  group: true,
  run: async ({ msg, sock, usedPrefix, command, chat }) => {
    if (!chat?.nsfw) return msg.reply(`🦈 NSFW apagado. Un admin: *${usedPrefix}nsfw on*`);
    const key = resolveKey(command);
    const list = mediaFor(key);
    if (!list?.length) return msg.reply('🦈 Sin media para esa reacción.');
    const who = mentionedOrQuoted(msg) || msg.sender;
    const from = displayName(msg.sender);
    const to = displayName(who);
    const self = who === msg.sender;
    const fn = CAPTIONS[key] || ((a, b, s) => (s ? `hace *${command}*` : `hace *${command}* con ${b}`));
    const caption = `🦈 \`${from}\` ${fn(from, `\`${to}\``, self)}.`;
    const url = pick(list);
    try {
      await sock.sendMessage(msg.chat, {
        video: { url },
        gifPlayback: true,
        caption,
        mentions: [msg.sender, who].filter(Boolean),
      });
    } catch (e) {
      await msg.reply(`🦈 Error: ${e.message}`);
    }
  },
};
