import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '#config';

export const STORE_PATH = path.join(DATA_DIR, 'pokemon.json');

const DEX = [
  { id: 1, name: 'Bulbasaur', types: ['planta', 'veneno'], hp: 45, atk: 49, def: 49, spd: 45, tier: 1 },
  { id: 4, name: 'Charmander', types: ['fuego'], hp: 39, atk: 52, def: 43, spd: 65, tier: 1 },
  { id: 7, name: 'Squirtle', types: ['agua'], hp: 44, atk: 48, def: 65, spd: 43, tier: 1 },
  { id: 10, name: 'Caterpie', types: ['bicho'], hp: 45, atk: 30, def: 35, spd: 45, tier: 1 },
  { id: 16, name: 'Pidgey', types: ['normal', 'volador'], hp: 40, atk: 45, def: 40, spd: 56, tier: 1 },
  { id: 19, name: 'Rattata', types: ['normal'], hp: 30, atk: 56, def: 35, spd: 72, tier: 1 },
  { id: 21, name: 'Spearow', types: ['normal', 'volador'], hp: 40, atk: 60, def: 30, spd: 70, tier: 1 },
  { id: 23, name: 'Ekans', types: ['veneno'], hp: 35, atk: 60, def: 44, spd: 55, tier: 1 },
  { id: 25, name: 'Pikachu', types: ['eléctrico'], hp: 35, atk: 55, def: 40, spd: 90, tier: 2 },
  { id: 27, name: 'Sandshrew', types: ['tierra'], hp: 50, atk: 75, def: 85, spd: 40, tier: 1 },
  { id: 35, name: 'Clefairy', types: ['hada'], hp: 70, atk: 45, def: 48, spd: 35, tier: 2 },
  { id: 37, name: 'Vulpix', types: ['fuego'], hp: 38, atk: 41, def: 40, spd: 65, tier: 1 },
  { id: 39, name: 'Jigglypuff', types: ['normal', 'hada'], hp: 115, atk: 45, def: 20, spd: 20, tier: 1 },
  { id: 41, name: 'Zubat', types: ['veneno', 'volador'], hp: 40, atk: 45, def: 35, spd: 55, tier: 1 },
  { id: 43, name: 'Oddish', types: ['planta', 'veneno'], hp: 45, atk: 50, def: 55, spd: 30, tier: 1 },
  { id: 50, name: 'Diglett', types: ['tierra'], hp: 10, atk: 55, def: 25, spd: 95, tier: 1 },
  { id: 52, name: 'Meowth', types: ['normal'], hp: 40, atk: 45, def: 35, spd: 90, tier: 1 },
  { id: 54, name: 'Psyduck', types: ['agua'], hp: 50, atk: 52, def: 48, spd: 55, tier: 1 },
  { id: 58, name: 'Growlithe', types: ['fuego'], hp: 55, atk: 70, def: 45, spd: 60, tier: 1 },
  { id: 63, name: 'Abra', types: ['psíquico'], hp: 25, atk: 20, def: 15, spd: 90, tier: 2 },
  { id: 66, name: 'Machop', types: ['lucha'], hp: 70, atk: 80, def: 50, spd: 35, tier: 1 },
  { id: 74, name: 'Geodude', types: ['roca', 'tierra'], hp: 40, atk: 80, def: 100, spd: 20, tier: 1 },
  { id: 77, name: 'Ponyta', types: ['fuego'], hp: 50, atk: 85, def: 55, spd: 90, tier: 1 },
  { id: 79, name: 'Slowpoke', types: ['agua', 'psíquico'], hp: 90, atk: 65, def: 65, spd: 15, tier: 1 },
  { id: 81, name: 'Magnemite', types: ['eléctrico', 'acero'], hp: 25, atk: 35, def: 70, spd: 45, tier: 1 },
  { id: 92, name: 'Gastly', types: ['fantasma', 'veneno'], hp: 30, atk: 35, def: 30, spd: 80, tier: 2 },
  { id: 95, name: 'Onix', types: ['roca', 'tierra'], hp: 35, atk: 45, def: 160, spd: 70, tier: 2 },
  { id: 104, name: 'Cubone', types: ['tierra'], hp: 50, atk: 50, def: 95, spd: 35, tier: 1 },
  { id: 109, name: 'Koffing', types: ['veneno'], hp: 40, atk: 65, def: 95, spd: 35, tier: 1 },
  { id: 111, name: 'Rhyhorn', types: ['tierra', 'roca'], hp: 80, atk: 85, def: 95, spd: 25, tier: 2 },
  { id: 113, name: 'Chansey', types: ['normal'], hp: 250, atk: 5, def: 5, spd: 50, tier: 3 },
  { id: 116, name: 'Horsea', types: ['agua'], hp: 30, atk: 40, def: 70, spd: 60, tier: 1 },
  { id: 118, name: 'Goldeen', types: ['agua'], hp: 45, atk: 67, def: 60, spd: 63, tier: 1 },
  { id: 123, name: 'Scyther', types: ['bicho', 'volador'], hp: 70, atk: 110, def: 80, spd: 105, tier: 3 },
  { id: 127, name: 'Pinsir', types: ['bicho'], hp: 65, atk: 125, def: 100, spd: 85, tier: 2 },
  { id: 129, name: 'Magikarp', types: ['agua'], hp: 20, atk: 10, def: 55, spd: 80, tier: 1 },
  { id: 131, name: 'Lapras', types: ['agua', 'hielo'], hp: 130, atk: 85, def: 80, spd: 60, tier: 4 },
  { id: 133, name: 'Eevee', types: ['normal'], hp: 55, atk: 55, def: 50, spd: 55, tier: 3 },
  { id: 137, name: 'Porygon', types: ['normal'], hp: 65, atk: 60, def: 70, spd: 40, tier: 3 },
  { id: 142, name: 'Aerodactyl', types: ['roca', 'volador'], hp: 80, atk: 105, def: 65, spd: 130, tier: 3 },
  { id: 143, name: 'Snorlax', types: ['normal'], hp: 160, atk: 110, def: 65, spd: 30, tier: 4 },
  { id: 147, name: 'Dratini', types: ['dragón'], hp: 41, atk: 64, def: 45, spd: 50, tier: 2 },
  { id: 149, name: 'Dragonite', types: ['dragón', 'volador'], hp: 91, atk: 134, def: 95, spd: 80, tier: 4 },
  { id: 150, name: 'Mewtwo', types: ['psíquico'], hp: 106, atk: 110, def: 90, spd: 130, tier: 4 },
  { id: 151, name: 'Mew', types: ['psíquico'], hp: 100, atk: 100, def: 100, spd: 100, tier: 4 },
];

const DEX_BY_ID = new Map(DEX.map((p) => [p.id, p]));
const TIER_WEIGHT = { 1: 50, 2: 28, 3: 16, 4: 6 };
const TIER_LEVEL = {
  1: [1, 25],
  2: [12, 42],
  3: [22, 62],
  4: [35, 80],
};
const CATCH_BASE = { 1: 0.82, 2: 0.62, 3: 0.45, 4: 0.28 };

export const BALL_PRICE = 1200;
export const TEAM_SIZE = 6;

export function spriteUrl(id, shiny = false) {
  return `https:
    shiny ? 'shiny/' : ''
  }${id}.png`;
}

export function dexById(id) {
  return DEX_BY_ID.get(Number(id)) || null;
}

export function searchDex(term) {
  const raw = String(term || '').trim().toLowerCase();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return dexById(raw);
  return (
    DEX.find((p) => p.name.toLowerCase() === raw) ||
    DEX.find((p) => p.name.toLowerCase().startsWith(raw)) ||
    DEX.find((p) => p.name.toLowerCase().includes(raw)) ||
    null
  );
}

export function dexList() {
  return [...DEX];
}

export function rarityLabel(tier) {
  return ['Común', 'Común', 'Raro', 'Épico', 'Legendario'][tier] || 'Común';
}

export function makePokemon(entry, level, shiny = false) {
  const lvl = Math.max(1, Math.min(100, Math.round(Number(level) || 1)));
  const scale = 1 + lvl * 0.11;
  const hp = Math.max(10, Math.round(entry.hp * scale * 0.45) + 12);
  return {
    id: entry.id,
    name: entry.name,
    types: [...entry.types],
    tier: entry.tier,
    level: lvl,
    shiny: !!shiny,
    hp,
    maxHp: hp,
    atk: Math.round(entry.atk * scale * 0.5) + 5,
    def: Math.round(entry.def * scale * 0.5) + 5,
    spd: Math.round(entry.spd * scale * 0.4) + 5,
  };
}

export function rollWild() {
  const entries = DEX.filter((p) => TIER_WEIGHT[p.tier]);
  const total = entries.reduce((sum, p) => sum + TIER_WEIGHT[p.tier], 0);
  let roll = Math.random() * total;
  let chosen = entries[0];
  for (const p of entries) {
    roll -= TIER_WEIGHT[p.tier];
    if (roll <= 0) {
      chosen = p;
      break;
    }
  }
  const [min, max] = TIER_LEVEL[chosen.tier] || [1, 25];
  const level = min + Math.floor(Math.random() * (max - min + 1));
  return makePokemon(chosen, level, Math.random() < 1 / 400);
}

export function catchChance(pokemon) {
  if (!pokemon) return 0;
  const base = CATCH_BASE[pokemon.tier] ?? 0.5;
  const levelPenalty = (pokemon.level / 100) * 0.25;
  const shinyPenalty = pokemon.shiny ? 0.08 : 0;
  return Math.min(0.92, Math.max(0.05, base - levelPenalty - shinyPenalty));
}

function emptyTrainer() {
  return {
    balls: 3,
    team: [],
    box: [],
    lastDaily: 0,
    lastWild: null,
    lastWildAt: 0,
    lastHeal: 0,
  };
}

function emptyStore() {
  return { users: {} };
}

export function readStore() {
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.users) return emptyStore();
    return parsed;
  } catch {
    return emptyStore();
  }
}

export function writeStore(store) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
    fs.renameSync(tmp, STORE_PATH);
    return true;
  } catch {
    return false;
  }
}

export function getTrainer(jid) {
  const store = readStore();
  const saved = store.users?.[jid] || {};
  return { ...emptyTrainer(), ...saved, team: saved.team || [], box: saved.box || [] };
}

export function saveTrainer(jid, trainer) {
  const store = readStore();
  store.users = store.users || {};
  store.users[jid] = { ...emptyTrainer(), ...trainer };
  return writeStore(store);
}

export function allTrainers() {
  const store = readStore();
  return Object.entries(store.users || {}).map(([jid, data]) => ({
    jid,
    nickname: data.nickname || '',
    caught: (data.team?.length || 0) + (data.box?.length || 0),
  }));
}
