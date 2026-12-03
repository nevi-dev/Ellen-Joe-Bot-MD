import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '#config';

const LOG_DIR = path.join(DATA_DIR, 'logs');
const FILE = path.join(LOG_DIR, 'feedback.ndjson');

export function logFeedback(type, ctx = {}) {
  const entry = {
    ts: new Date().toISOString(),
    type,
    command: ctx.command || null,
    sender: ctx.sender || null,
    senderNum: ctx.senderNum || null,
    pushName: ctx.pushName || null,
    chat: ctx.chat || null,
    isGroup: !!ctx.isGroup,
    text: String(ctx.text || '').slice(0, 2000),
  };
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(FILE, `${JSON.stringify(entry)}\n`);
  } catch {}
  return entry;
}

export function feedbackPath() {
  return FILE;
}
