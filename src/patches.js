import fs from 'fs';
import path from 'path';
import { isoDateLocal } from './util.js';
import { workspaceRoot } from './config.js';

export function todayDailyPath() {
  return path.join(workspaceRoot(), 'memory', `${isoDateLocal()}.md`);
}

function ensureCapturedSectionAppendOps(filePath) {
  // We return a structured patch proposal rather than applying it.
  const heading = '## Captured (Memory Steward drafts)';
  let exists = false;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    exists = raw.includes(heading);
  } catch {
    exists = false;
  }

  return {
    kind: 'appendToSection',
    path: filePath,
    sectionHeading: heading,
    ensureSection: !exists,
  };
}

export function proposeDailyAppend({ drafts }) {
  const filePath = todayDailyPath();
  const op = ensureCapturedSectionAppendOps(filePath);

  const lines = (drafts || []).map((d) => {
    const pri = d.priority ? d.priority.toUpperCase() : 'P?';
    const typ = d.type || 'note';
    return `- [${pri}][${typ}] ${d.summary}`;
  });

  return {
    target: 'daily',
    description: 'Append draft memories to today\'s daily memory file under a Captured section.',
    op,
    appendLines: lines,
  };
}

export function proposeStickyErrorsAppend({ drafts }) {
  const filePath = todayDailyPath();
  const heading = '## Sticky Errors';

  const op = {
    kind: 'appendToSection',
    path: filePath,
    sectionHeading: heading,
    ensureSection: true,
  };

  const errs = (drafts || []).filter((d) => d.type === 'error');
  const lines = errs.map((d) => {
    const s = String(d.summary || '');
    // Accept these bucket encodings:
    // - Error(exec): ...
    // - Error(exec) ...
    // - Error: ...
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

  return {
    target: 'daily',
    description: 'Append sticky error notes to today\'s daily memory file under a Sticky Errors section.',
    op,
    appendLines: lines,
  };
}

export function proposeCuratedSuggestions({ drafts }) {
  // v1: do not attempt automatic section placement in MEMORY.md.
  // Provide suggestions only.
  const p0p1 = (drafts || []).filter((d) => d.priority === 'p0' || d.priority === 'p1');
  return {
    target: 'curated',
    description: 'Suggested curated updates (manual placement) for MEMORY.md.',
    suggestions: p0p1.map((d) => ({
      type: d.type,
      priority: d.priority,
      summary: d.summary,
      details: d.details || null,
    })),
  };
}
