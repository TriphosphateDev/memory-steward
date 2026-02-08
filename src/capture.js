import { uuid, isoDateLocal, clampStr } from './util.js';
import { openDb, openOrCreateDraftsTable } from './lancedb_store.js';

const IMPLICIT_BUDGET_PER_DAY = 2;

function detectTypePriority(text) {
  const t = String(text || '');
  const low = t.toLowerCase();

  // Explicit typed prefixes
  if (low.startsWith('error(') || low.startsWith('error:')) return { type: 'error', priority: 'p1' };
  if (low.startsWith('person:') || low.startsWith('entity:')) return { type: 'person', priority: 'p1' };
  if (low.startsWith('project:')) return { type: 'project', priority: 'p1' };
  if (low.startsWith('safety:')) return { type: 'safety', priority: 'p0' };
  if (low.startsWith('preference:')) return { type: 'preference', priority: 'p1' };
  if (low.startsWith('decision:')) return { type: 'decision', priority: 'p1' };

  // Sticky errors (heuristic)
  if (/(access is denied|permission denied|timed out|rate limit|\b429\b|port .* in use|already in use|exited immediately|schema error|cannot find the path specified)/.test(low)) {
    return { type: 'error', priority: 'p1' };
  }

  // Safety rails
  if (/(never do|do not|don't)\b.*\bwithout\b/.test(low)) return { type: 'safety', priority: 'p0' };

  // Decisions / policies
  if (/(we decided|decision:|from now on|policy:|rule:)/.test(low)) return { type: 'decision', priority: 'p1' };

  // Preferences
  if (/(i prefer|prefer that|no-fluff|builder-to-builder)/.test(low)) return { type: 'preference', priority: 'p1' };

  // Setup facts
  if (/(repo|github|branch|port|gateway|openclaw|discord)/.test(low)) return { type: 'setup', priority: 'p1' };

  // TODO-ish
  if (/(todo|next step|we should|let's|need to)/.test(low)) return { type: 'todo', priority: 'p2' };

  return { type: 'project', priority: 'p2' };
}

function summarize(text) {
  // v1: just clamp. (Later: better summarizer.)
  return clampStr(text.trim().replace(/\s+/g, ' '), 220);
}

function extractEntities(text) {
  const t = String(text || '');
  const ents = new Set();
  // crude but effective for v1: filenames, repo-ish, @mentions, paths
  const patterns = [
    /\b[A-Z0-9_-]+\.md\b/g,
    /\b[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\b/g,
    /<@\d+>/g,
    /\b\d{2,5}\b/g,
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) m.forEach((x) => ents.add(x));
  }
  return Array.from(ents).slice(0, 20);
}

async function countImplicitDraftsToday(draftsTable, dateKey) {
  // LanceDB where() quoting can be finicky; do a bounded fetch and filter in JS.
  const rows = await draftsTable.query().limit(2000).toArray();
  return (rows || []).filter((d) => String(d.dateKey || '') === String(dateKey) && d.implicit === true && String(d.status || '') === 'draft').length;
}

export async function captureDrafts({ text, mode = 'explicit', implicitBudget = IMPLICIT_BUDGET_PER_DAY, overrideBudget = false, evidence = [] } = {}) {
  const input = String(text || '').trim();
  if (!input) return { ok: false, error: 'No text provided.' };

  const dateKey = isoDateLocal();
  const { type, priority } = detectTypePriority(input);
  const summary = summarize(input);
  const entities = extractEntities(input);

  const db = await openDb();
  const draftsTable = await openOrCreateDraftsTable(db);

  const implicit = mode === 'implicit';
  if (implicit && !overrideBudget) {
    const used = await countImplicitDraftsToday(draftsTable, dateKey);
    if (used >= implicitBudget) {
      return {
        ok: true,
        throttled: true,
        reason: `Implicit capture budget reached (${implicitBudget}/day).`,
        drafts: [],
      };
    }
  }

  const draft = {
    id: uuid(),
    ts: Date.now(),
    dateKey,
    implicit,
    type,
    priority,
    summary,
    details: '',
    tags: JSON.stringify([]),
    entities: JSON.stringify(entities),
    evidence: JSON.stringify(evidence || []),
    sensitive: false,
    status: 'draft',
  };

  await draftsTable.add([draft]);

  return { ok: true, throttled: false, drafts: [draft] };
}
