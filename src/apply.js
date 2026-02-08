import fs from 'fs';
import path from 'path';
import { openDb, openOrCreateDraftsTable } from './lancedb_store.js';
import { isoDateLocal } from './util.js';

function ensureDir(p) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
}

function normalizeLine(line) {
  return String(line ?? '').replace(/\s+$/g, '');
}

function fileHasLine(raw, line) {
  const target = normalizeLine(line);
  return raw.split(/\r?\n/).some((l) => normalizeLine(l) === target);
}

export function applyAppendToSection({ filePath, sectionHeading, lines, dryRun = true } = {}) {
  ensureDir(filePath);
  let raw = '';
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    raw = '';
  }

  const newline = raw.includes('\r\n') ? '\r\n' : '\n';
  const want = (lines || []).map((l) => normalizeLine(l)).filter(Boolean);

  let out = raw;
  const hasHeading = out.includes(sectionHeading);

  // Ensure trailing newline
  if (out && !out.endsWith('\n') && !out.endsWith('\r\n')) out += newline;

  if (!hasHeading) {
    if (out && !out.endsWith(newline + newline)) out += newline;
    out += sectionHeading + newline;
  }

  // Append after the section heading. v1: simplest implementation—append at end of file.
  // (We can improve later to insert immediately under the section.)
  for (const l of want) {
    if (fileHasLine(out, l)) continue;
    out += l + newline;
  }

  const changed = out !== raw;

  if (!dryRun && changed) {
    fs.writeFileSync(filePath, out, 'utf8');
  }

  return { ok: true, changed, dryRun, filePath, added: want.filter((l) => !fileHasLine(raw, l)).length };
}

async function getDraftsByIds(draftsTable, ids) {
  const out = [];
  for (const id of ids) {
    const rows = await draftsTable.query().where(`id = '${id}'`).limit(1).toArray();
    if (rows && rows.length) out.push(rows[0]);
  }
  return out;
}

async function setDraftStatus(draftsTable, ids, status) {
  for (const id of ids) {
    const rows = await draftsTable.query().where(`id = '${id}'`).limit(1).toArray();
    if (!rows || rows.length === 0) continue;
    const row = rows[0];
    await draftsTable.delete(`id = '${id}'`);
    await draftsTable.add([{ ...row, status }]);
  }
}

export async function applyDrafts({ ids = [], dateKey = isoDateLocal(), dryRun = true, includeP2 = false } = {}) {
  const db = await openDb();
  const draftsTable = await openOrCreateDraftsTable(db);

  let drafts = [];
  if (ids && ids.length) {
    drafts = await getDraftsByIds(draftsTable, ids);
  } else {
    // LanceDB where() quoting can be finicky; do a bounded fetch and filter in JS.
    const rows = await draftsTable.query().limit(2000).toArray();
    drafts = (rows || []).filter((d) => String(d.dateKey || '') === String(dateKey) && String(d.status || '') === 'draft');
  }

  const selected = (drafts || []).filter((d) => {
    if (includeP2) return true;
    return d.priority === 'p0' || d.priority === 'p1';
  });

  // Build daily append lines
  const dailyLines = selected.map((d) => `- [${String(d.priority || '').toUpperCase()}][${d.type}] ${d.summary}`);

  // Build sticky error lines (tool-bucketed)
  const stickyErrorLines = selected
    .filter((d) => d.type === 'error')
    .map((d) => {
      const s = String(d.summary || '');
      let bucket = 'other';
      let m = s.match(/^error\(([^)]+)\):\s*/i);
      if (!m) m = s.match(/^error\(([^)]+)\)\s+/i);
      if (!m) m = s.match(/^error\s*\[([^\]]+)\]\s*:\s*/i);
      if (m) bucket = m[1].trim().toLowerCase();
      const cleaned = s
        .replace(/^error\([^)]+\):\s*/i, '')
        .replace(/^error\([^)]+\)\s+/i, '')
        .replace(/^error\s*\[[^\]]+\]\s*:\s*/i, '')
        .replace(/^error:\s*/i, '');
      return `- [${bucket}] ${cleaned}`;
    });

  // File path: today (or dateKey) daily file
  // Reconstruct workspace root from this file location: skills/memory-steward/src/apply.js
  // NOTE: new URL().pathname is not robust on Windows; use fileURLToPath
  const { fileURLToPath } = await import('url');
  const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const workspaceRoot = path.resolve(skillRoot, '..', '..');
  const filePath = path.join(workspaceRoot, 'memory', `${dateKey}.md`);

  const sectionHeading = '## Captured (Memory Steward drafts)';
  const dailyResult = applyAppendToSection({ filePath, sectionHeading, lines: dailyLines, dryRun });

  const stickyHeading = '## Sticky Errors';
  const stickyResult = applyAppendToSection({ filePath, sectionHeading: stickyHeading, lines: stickyErrorLines, dryRun });

  const appliedIds = selected.map((d) => d.id);

  // v0.1: Writing to the daily file is the primary "apply" action.
  // We track "committed" state in a simple JSON file to avoid LanceDB update locks on Windows.
  let commitState = { ok: true, committed: { count: 0 } };
  if (!dryRun && appliedIds.length) {
    const { markCommitted } = await import('./drafts_state.js');
    commitState = { ok: true, committed: markCommitted(appliedIds) };
  }

  return {
    ok: true,
    dryRun,
    dateKey,
    applied: { count: appliedIds.length, ids: appliedIds },
    daily: dailyResult,
    stickyErrors: stickyResult,
    commitState,
    note: 'v0.1 apply writes only to daily file; committed status is tracked in skills/memory-steward/data/drafts-state.json.',
  };
}
