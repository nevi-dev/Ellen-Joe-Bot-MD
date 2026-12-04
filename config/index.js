import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND } from './brand.js';
import { ROWNER, OWNERS, OWNER_NUMBERS } from './owners.js';
import { LINKS } from './links.js';
import { ELLEN_API, CDN, EXT_APIS, installGlobalApis } from './apis.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const PREFIXES = ['.', '/', '#', '!'];
export const COMMANDS_DIR = path.join(ROOT, 'commands');
export const DATA_DIR = path.join(ROOT, 'data');
export const TMP_DIR = path.join(ROOT, 'tmp');
export const SESSIONS = {
  principal: path.join(ROOT, 'sessions', 'principal'),
  subs: path.join(ROOT, 'sessions', 'subs'),
};
export const DB_PATH = path.join(ROOT, 'data', 'ellen.db');
export const CHARACTERS_PATH = path.join(DATA_DIR, 'characters.json');
export const MEDIA_PATH = path.join(DATA_DIR, 'media.json');
export const AUDIOS_PATH = path.join(DATA_DIR, 'audios.json');

installGlobalApis();

const VERSION = '04.12.26-Relase-Free';

export { BRAND, ROWNER, OWNERS, OWNER_NUMBERS, LINKS, ELLEN_API, CDN, EXT_APIS, installGlobalApis, VERSION };
export const BOT_NAME = BRAND.namebot;
export const BOT_TAGLINE = BRAND.tagline;
