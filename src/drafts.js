import { openDb, openOrCreateDraftsTable } from './lancedb_store.js';
import { isoDateLocal } from './util.js';

export async function listDrafts({ dateKey = isoDateLocal(), limit = 200 } = {}) {
  const db = await openDb();
  const table = await openOrCreateDraftsTable(db);

  // LanceDB where() identifier quoting can be finicky across versions.
  // v0.1: fetch a bounded set and filter in JS for correctness.
  const rows = await table
    .query()
    .limit(Math.max(1, Math.min(2000, Number(limit) || 200)))
    .toArray();

  const { readDraftsState } = await import('./drafts_state.js');
  const committed = readDraftsState().committed || {};

  const filtered = (rows || [])
    .filter((d) => String(d.dateKey || '') === String(dateKey) && String(d.status || '') === 'draft')
    .filter((d) => !committed[String(d.id)]);

  const drafts = filtered.map((d) => ({
    id: d.id,
    ts: d.ts,
    dateKey: d.dateKey,
    implicit: !!d.implicit,
    type: d.type,
    priority: d.priority,
    summary: d.summary,
    details: d.details || '',
    entities: d.entities || '[]',
    evidence: d.evidence || '[]',
    status: d.status,
  }));

  const p0p1 = drafts.filter((d) => d.priority === 'p0' || d.priority === 'p1');
  const p2 = drafts.filter((d) => d.priority !== 'p0' && d.priority !== 'p1');

  // newest first
  drafts.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
  p0p1.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
  p2.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));

  return { ok: true, dateKey, counts: { total: drafts.length, p0p1: p0p1.length, p2: p2.length }, drafts, p0p1, p2 };
}
