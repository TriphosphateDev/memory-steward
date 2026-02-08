import fs from 'fs';
import path from 'path';
import { skillRoot } from './config.js';

function statePath() {
  return path.join(skillRoot(), 'data', 'drafts-state.json');
}

function ensureDir(p) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
}

export function readDraftsState() {
  const p = statePath();
  try {
    if (!fs.existsSync(p)) return { committed: {} };
    const raw = fs.readFileSync(p, 'utf8');
    const json = JSON.parse(raw);
    if (!json || typeof json !== 'object') return { committed: {} };
    if (!json.committed || typeof json.committed !== 'object') json.committed = {};
    return json;
  } catch {
    return { committed: {} };
  }
}

export function writeDraftsState(next) {
  const p = statePath();
  ensureDir(p);
  fs.writeFileSync(p, JSON.stringify(next, null, 2), 'utf8');
  return { ok: true, path: p };
}

export function markCommitted(ids = []) {
  const state = readDraftsState();
  const now = Date.now();
  for (const id of ids) {
    if (!id) continue;
    state.committed[String(id)] = now;
  }
  writeDraftsState(state);
  return { ok: true, count: ids.length };
}

export function isCommitted(id) {
  const state = readDraftsState();
  return !!state.committed[String(id)];
}
