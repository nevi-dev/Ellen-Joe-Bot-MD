import {
  BALL_PRICE,
  TEAM_SIZE,
  allTrainers,
  catchChance,
  dexList,
  getTrainer,
  makePokemon,
  rarityLabel,
  rollWild,
  saveTrainer,
  searchDex,
  spriteUrl,
} from '#services/pokemon.js';
import { addCoins, currencyOf, ensureEconomy } from '#services/economy.js';
import { formatRemaining } from '#utils/time.js';

const WILD_TTL = 120_000;
const SPAWN_COOLDOWN = 15_000;
const HEAL_COOLDOWN = 5 * 60 * 1000;
const DAILY_COOLDOWN = 24 * 60 * 60 * 1000;

function ownerName(msg) {
  return msg.pushName || msg.senderNum || 'entrenador';
}

function monLine(mon, index) {
  const star = mon.shiny ? ' ✨' : '';
  return `› *${index}.* ${mon.name}${star} · Nv. ${mon.level} · ${mon.types.join('/')} · ${mon.hp}/${mon.maxHp} HP`;
}

async function sendCard(msg, text, mon) {
  if (mon) {
    try {
      return await msg.reply({ image: { url: spriteUrl(mon.id, mon.shiny) }, caption: text });
    } catch {
      return msg.reply(text);
    }
  }
  return msg.reply(text);
}

function wildExpired(trainer) {
  return !trainer.lastWild || Date.now() - (trainer.lastWildAt || 0) > WILD_TTL;
}

const card = {
  command: ['pokemon', 'poke', 'entrenador', 'trainer'],
  category: 'games',
  description: 'Tu ficha de entrenador Pokémon.',
  run: async ({ msg, usedPrefix, command }) => {
    const trainer = getTrainer(msg.sender);
    const total = dexList().length;
    const text =
      `🦈 *Entrenador* — ${ownerName(msg)}\n` +
      `› Pokéballs: *${trainer.balls}*\n` +
      `› Equipo: *${trainer.team.length}/${TEAM_SIZE}*\n` +
      `› Caja: *${trainer.box.length}*\n` +
      `› Especies: *${new Set([...trainer.team, ...trainer.box].map((m) => m.id)).size}/${total}*\n\n` +
      `› *${usedPrefix}encuentro* para buscar uno salvaje\n` +
      `› *${usedPrefix}equipo* · *${usedPrefix}pokedex* · *${usedPrefix}pokeballs*`;
    await sendCard(msg, text, trainer.team[0]);
  },
};

const encounter = {
  command: ['encuentro', 'wild', 'salvaje'],
  category: 'games',
  description: 'Encuentra un Pokémon salvaje.',
  run: async ({ msg, usedPrefix, command }) => {
    const trainer = getTrainer(msg.sender);
    const now = Date.now();
    if (trainer.lastWild && now - (trainer.lastWildAt || 0) < SPAWN_COOLDOWN) {
      const left = SPAWN_COOLDOWN - (now - trainer.lastWildAt);
      return msg.reply(`🦈 Espera *${formatRemaining(left)}* para buscar otro Pokémon.`);
    }
    if (!wildExpired(trainer)) {
      return msg.reply(
        `🦈 Ya tienes a *${trainer.lastWild.name}* esperando.\nUsa *${usedPrefix}capturar* antes de buscar otro.`,
      );
    }
    const wild = rollWild();
    trainer.lastWild = wild;
    trainer.lastWildAt = now;
    saveTrainer(msg.sender, trainer);
    const chance = Math.round(catchChance(wild) * 100);
    const text =
      `🦈 *Pokémon salvaje*\n` +
      `› *${wild.name}*${wild.shiny ? ' ✨ shiny' : ''}\n` +
      `› Nivel: *${wild.level}* · ${rarityLabel(wild.tier)}\n` +
      `› Tipos: ${wild.types.join('/')}\n` +
      `› HP: ${wild.hp}/${wild.maxHp}\n` +
      `› Probabilidad con una ball: *${chance}%*\n\n` +
      `› Usa *${usedPrefix}capturar* (tienes ${trainer.balls} balls).`;
    await sendCard(msg, text, wild);
  },
};

const capture = {
  command: ['capturar', 'catch', 'atrapar'],
  category: 'games',
  description: 'Captura al Pokémon salvaje.',
  run: async ({ msg, usedPrefix, command }) => {
    const trainer = getTrainer(msg.sender);
    if (wildExpired(trainer)) {
      return msg.reply(`🦈 No hay ningún Pokémon salvaje. Usa *${usedPrefix}encuentro*.`);
    }
    if (trainer.balls < 1) {
      return msg.reply(
        `🦈 No te quedan Pokéballs.\n› Compra con *${usedPrefix}pokeballs comprar* o reclama *${usedPrefix}pokedaily*.`,
      );
    }
    const wild = trainer.lastWild;
    trainer.balls -= 1;
    const chance = catchChance(wild);
    const success = Math.random() < chance;

    if (!success) {
      saveTrainer(msg.sender, trainer);
      return msg.reply(
        `🦈 ¡${wild.name} se escapó del lanzamiento!\n› Balls restantes: *${trainer.balls}*\n› Sigues a tiempo de intentarlo otra vez.`,
      );
    }

    const caught = { ...wild, types: [...wild.types] };
    const toTeam = trainer.team.length < TEAM_SIZE;
    if (toTeam) trainer.team.push(caught);
    else trainer.box.push(caught);
    trainer.lastWild = null;
    trainer.lastWildAt = 0;
    saveTrainer(msg.sender, trainer);

    const where = toTeam ? 'equipo' : 'caja (equipo lleno)';
    const text =
      `🦈 ¡Capturaste a *${caught.name}*${caught.shiny ? ' ✨' : ''}!\n` +
      `› Nivel: *${caught.level}* · ${rarityLabel(caught.tier)}\n` +
      `› Destino: *${where}*\n` +
      `› Balls restantes: *${trainer.balls}*`;
    await sendCard(msg, text, caught);
  },
};

const team = {
  command: ['equipo', 'party', 'pkteam'],
  category: 'games',
  description: 'Tu equipo Pokémon.',
  run: async ({ msg, usedPrefix }) => {
    const trainer = getTrainer(msg.sender);
    if (!trainer.team.length) {
      return msg.reply(`🦈 Tu equipo está vacío. Usa *${usedPrefix}encuentro* para empezar.`);
    }
    const lines = trainer.team.map((mon, i) => monLine(mon, i + 1)).join('\n');
    await sendCard(
      msg,
      `🦈 *Equipo* (${trainer.team.length}/${TEAM_SIZE})\n${lines}\n\n› *${usedPrefix}pokecentro* cura gratis.`,
      trainer.team[0],
    );
  },
};

const box = {
  command: ['caja', 'pkbox'],
  category: 'games',
  description: 'Pokémon guardados en la caja.',
  run: async ({ msg }) => {
    const trainer = getTrainer(msg.sender);
    if (!trainer.box.length) return msg.reply('🦈 La caja está vacía.');
    const lines = trainer.box.map((mon, i) => monLine(mon, i + 1)).join('\n');
    await msg.reply(`🦈 *Caja* (${trainer.box.length})\n${lines}`);
  },
};

const pokedex = {
  command: ['pokedex', 'dex'],
  category: 'games',
  description: 'Dex de Ellen o ficha de una especie.',
  run: async ({ msg, usedPrefix, command, text }) => {
    const term = String(text || '').trim();
    if (!term) {
      const names = dexList()
        .map((p) => p.name)
        .join(' · ');
      return msg.reply(
        `🦈 *Pokédex* (${dexList().length})\n${names}\n\n› Usa *${usedPrefix}${command} <nombre>* para la ficha.`,
      );
    }
    const entry = searchDex(term);
    if (!entry) return msg.reply(`🦈 No encontré *${term}* en la Pokédex de Ellen.`);
    const text2 =
      `🦈 *${entry.name}* #${String(entry.id).padStart(3, '0')}\n` +
      `› Tipos: ${entry.types.join('/')}\n` +
      `› Rareza: *${rarityLabel(entry.tier)}*\n` +
      `› Base: ${entry.hp} HP · ${entry.atk} ATK · ${entry.def} DEF · ${entry.spd} SPD`;
    await sendCard(msg, text2, { id: entry.id, shiny: false });
  },
};

const info = {
  command: ['pokeinfo', 'pkinfo'],
  category: 'games',
  description: 'Detalle de un Pokémon de tu equipo.',
  run: async ({ msg, usedPrefix, command, text }) => {
    const raw = String(text || '').trim();
    if (!raw) return msg.reply(`🦈 Uso: *${usedPrefix}${command} 1* o *${usedPrefix}${command} pikachu*`);
    const trainer = getTrainer(msg.sender);
    let mon = null;
    if (/^\d+$/.test(raw)) {
      const idx = parseInt(raw, 10);
      mon = trainer.team[idx - 1] || trainer.box[idx - 1] || null;
    }
    if (!mon) mon = trainer.team.find((m) => m.name.toLowerCase() === raw.toLowerCase()) || null;
    if (!mon) {
      const entry = searchDex(raw);
      if (!entry) return msg.reply(`🦈 No encontré *${raw}*.`);
      mon = makePokemon(entry, 5, false);
    }
    const text2 =
      `🦈 *${mon.name}*${mon.shiny ? ' ✨' : ''}\n` +
      `› Nivel: *${mon.level}* · ${rarityLabel(mon.tier)}\n` +
      `› Tipos: ${mon.types.join('/')}\n` +
      `› HP: ${mon.hp}/${mon.maxHp}\n` +
      `› ATK: ${mon.atk} · DEF: ${mon.def} · SPD: ${mon.spd}`;
    await sendCard(msg, text2, mon);
  },
};

const release = {
  command: ['liberar', 'release'],
  category: 'games',
  description: 'Libera un Pokémon de tu equipo.',
  run: async ({ msg, usedPrefix, command, text }) => {
    const raw = String(text || '').trim();
    if (!raw) return msg.reply(`🦈 Uso: *${usedPrefix}${command} 2* o *${usedPrefix}${command} rattata*`);
    const trainer = getTrainer(msg.sender);
    let idx = -1;
    if (/^\d+$/.test(raw)) idx = parseInt(raw, 10) - 1;
    if (idx < 0) idx = trainer.team.findIndex((m) => m.name.toLowerCase() === raw.toLowerCase());
    if (idx < 0 || !trainer.team[idx]) {
      return msg.reply(`🦈 No encontré a *${raw}* en tu equipo.`);
    }
    const [gone] = trainer.team.splice(idx, 1);
    saveTrainer(msg.sender, trainer);
    return msg.reply(`🦈 Liberaste a *${gone.name}*. Adiós, tiburón.`);
  },
};

const center = {
  command: ['pokecentro', 'pokecurar', 'pkheal'],
  category: 'games',
  description: 'Cura tu equipo gratis.',
  run: async ({ msg, usedPrefix, command }) => {
    const trainer = getTrainer(msg.sender);
    const now = Date.now();
    if (now < (trainer.lastHeal || 0)) {
      return msg.reply(`🦈 El centro Pokémon está ocupado. Vuelve en *${formatRemaining(trainer.lastHeal - now)}*.`);
    }
    if (!trainer.team.length) return msg.reply('🦈 No tienes Pokémon que curar.');
    for (const mon of trainer.team) mon.hp = mon.maxHp;
    trainer.lastHeal = now + HEAL_COOLDOWN;
    saveTrainer(msg.sender, trainer);
    return msg.reply(`🦈 Tu equipo quedó como nuevo. Vuelve en *5 min* si lo necesitas otra vez.`);
  },
};

const balls = {
  command: ['pokeballs', 'pokeball', 'balls'],
  category: 'games',
  description: 'Ver o comprar Pokéballs.',
  run: async ({ msg, usedPrefix, command, text, chat, user, settings }) => {
    const trainer = getTrainer(msg.sender);
    const parts = String(text || '').trim().toLowerCase().split(/\s+/);
    if (!/^(comprar|buy|compro|compra)$/.test(parts[0] || '')) {
      return msg.reply(
        `🦈 *Pokéballs*: *${trainer.balls}*\n› Compra: *${usedPrefix}${command} comprar 5*\n› Precio: *¥${BALL_PRICE.toLocaleString()} ${currencyOf(settings)}* cada una.`,
      );
    }
    const deny = ensureEconomy(chat, usedPrefix);
    if (deny) return msg.reply(deny);
    const amount = Math.min(Math.max(parseInt(parts[1], 10) || 1, 1), 50);
    const cost = amount * BALL_PRICE;
    if ((user.coins || 0) < cost) {
      return msg.reply(`🦈 Necesitas *¥${cost.toLocaleString()} ${currencyOf(settings)}* para *${amount}* balls.`);
    }
    addCoins(msg.chat, msg.sender, -cost);
    trainer.balls += amount;
    saveTrainer(msg.sender, trainer);
    return msg.reply(`🦈 Compraste *${amount}* Pokéballs por *¥${cost.toLocaleString()}*. Ahora tienes *${trainer.balls}*.`);
  },
};

const daily = {
  command: ['pokedaily', 'pkdaily'],
  category: 'games',
  description: 'Recompensa diaria de entrenador.',
  run: async ({ msg, usedPrefix, chat, settings }) => {
    const trainer = getTrainer(msg.sender);
    const now = Date.now();
    if (now < (trainer.lastDaily || 0)) {
      return msg.reply(`🦈 Vuelve en *${formatRemaining(trainer.lastDaily - now)}* por tus balls diarias.`);
    }
    trainer.lastDaily = now + DAILY_COOLDOWN;
    trainer.balls += 3;
    let coinsLine = '';
    if (!ensureEconomy(chat, usedPrefix)) {
      addCoins(msg.chat, msg.sender, 2000);
      coinsLine = `\n› +¥2,000 ${currencyOf(settings)}`;
    }
    saveTrainer(msg.sender, trainer);
    return msg.reply(`🦈 *Poké daily*\n› +3 Pokéballs (total *${trainer.balls}*)${coinsLine}`);
  },
};

const top = {
  command: ['poketop', 'pktop'],
  category: 'games',
  description: 'Entrenadores con más capturas.',
  run: async ({ msg }) => {
    const list = allTrainers()
      .filter((t) => t.caught > 0)
      .sort((a, b) => b.caught - a.caught)
      .slice(0, 10);
    if (!list.length) return msg.reply('🦈 Todavía nadie capturó un Pokémon.');
    const lines = list.map((t, i) => `› *${i + 1}.* ${t.nickname || t.jid.split('@')[0]} — ${t.caught} capturas`).join('\n');
    await msg.reply(`🦈 *Top entrenadores*\n${lines}`);
  },
};

export default [card, encounter, capture, team, box, pokedex, info, release, center, balls, daily, top];
