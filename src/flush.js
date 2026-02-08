import fs from 'fs';
import { captureDrafts } from './capture.js';
import { todayDailyPath } from './patches.js';

function readRecentTextFromDaily({ maxChars = 8000 } = {}) {
  const p = todayDailyPath();
  try {
    const raw = fs.readFileSync(p, 'utf8');
    if (raw.length <= maxChars) return { ok: true, path: p, text: raw };
    return { ok: true, path: p, text: raw.slice(-maxChars) };
  } catch (e) {
    return { ok: false, path: p, error: e.message };
  }
}

function extractCandidates(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // v1 heuristic: pick lines that look like durable facts / rules.
  const candidates = [];
  for (const l of lines) {
    const low = l.toLowerCase();
    if (/(we decided|from now on|policy:|rule:|remember|never do|do not|don't|prefer|requires real mentions|no-fluff)/.test(low)) {
      candidates.push(l.replace(/^[-*]\s+/, ''));
    }
  }

  // cap to keep reviewable
  return candidates.slice(-20);
}

export async function flushDrafts({ text = null } = {}) {
  // v1: flush from provided text, else from today's daily file tail.
  let source = { kind: 'provided', path: null };
  let body = text;

  if (!body) {
    const r = readRecentTextFromDaily({ maxChars: 12000 });
    if (!r.ok) {
      return { ok: false, error: `No flush input and couldn't read daily file: ${r.error}` };
    }
    source = { kind: 'dailyTail', path: r.path };
    body = r.text;
  }

  const candidates = extractCandidates(body);

  const drafts = [];
  const p0p1 = [];
  const p2 = [];

  for (const c of candidates) {
    // compaction override: ignore implicit budget
    const res = await captureDrafts({
      text: c,
      mode: 'implicit',
      overrideBudget: true,
      evidence: [{ kind: source.kind, path: source.path }],
    });
    for (const d of res.drafts || []) {
      drafts.push(d);
      if (d.priority === 'p0' || d.priority === 'p1') p0p1.push(d);
      else p2.push(d);
    }
  }

  return {
    ok: true,
    source,
    counts: { total: drafts.length, p0p1: p0p1.length, p2: p2.length },
    p0p1,
    p2,
    drafts,
  };
}
