import { indexDefaultMemory } from './indexer.js';
import { recall } from './recall.js';

function usage() {
  console.log(`Memory Steward (v0.1)\n\nCommands:\n  index [--maxChars N] [--limitFiles N]\n  recall --query "..." [--k N]\n  capture --mode explicit|implicit --text "..."\n  flush [--text "..."]\n  drafts [--date YYYY-MM-DD] [--limit N]\n  apply [--date YYYY-MM-DD] [--ids id1,id2] [--write] [--includeP2]\n`);
}

function getArg(flag, def = null) {
  const i = process.argv.indexOf(flag);
  if (i >= 0 && i + 1 < process.argv.length) return process.argv[i + 1];
  return def;
}

const cmd = process.argv[2];
if (!cmd || cmd === '--help' || cmd === '-h') {
  usage();
  process.exit(0);
}

if (cmd === 'index') {
  const maxChars = Number(getArg('--maxChars', '6000'));
  const limitFilesRaw = getArg('--limitFiles', null);
  const limitFiles = limitFilesRaw == null ? null : Number(limitFilesRaw);
  const stats = await indexDefaultMemory({ maxChars, limitFiles });
  console.log(JSON.stringify({ ok: true, stats }, null, 2));
  process.exit(0);
}

if (cmd === 'recall') {
  const query = getArg('--query', '');
  if (!query.trim()) {
    console.error('Missing --query');
    process.exit(2);
  }
  const k = Number(getArg('--k', '8'));
  const hits = await recall({ query, k });
  console.log(JSON.stringify({ ok: true, query, k, hits }, null, 2));
  process.exit(0);
}

if (cmd === 'capture') {
  const mode = (getArg('--mode', 'explicit') || 'explicit').toLowerCase();
  const text = getArg('--text', '');
  const { captureDrafts } = await import('./capture.js');
  const { proposeDailyAppend, proposeStickyErrorsAppend, proposeCuratedSuggestions } = await import('./patches.js');

  const res = await captureDrafts({ text, mode });
  const patches = res.ok ? [proposeDailyAppend({ drafts: res.drafts }), proposeStickyErrorsAppend({ drafts: res.drafts }), proposeCuratedSuggestions({ drafts: res.drafts })] : [];
  console.log(JSON.stringify({ ...res, patches }, null, 2));
  process.exit(0);
}

if (cmd === 'flush') {
  const text = getArg('--text', null);
  const { flushDrafts } = await import('./flush.js');
  const { proposeDailyAppend, proposeStickyErrorsAppend, proposeCuratedSuggestions } = await import('./patches.js');

  const res = await flushDrafts({ text });
  const patches = res.ok ? [proposeDailyAppend({ drafts: res.p0p1 }), proposeStickyErrorsAppend({ drafts: res.p0p1 }), proposeCuratedSuggestions({ drafts: res.p0p1 })] : [];
  console.log(JSON.stringify({ ...res, patches }, null, 2));
  process.exit(0);
}

if (cmd === 'drafts') {
  const dateKey = getArg('--date', null);
  const limit = Number(getArg('--limit', '200'));
  const { listDrafts } = await import('./drafts.js');
  const res = await listDrafts({ dateKey: dateKey || undefined, limit });
  console.log(JSON.stringify(res, null, 2));
  process.exit(0);
}

if (cmd === 'apply') {
  const dateKey = getArg('--date', null);
  const idsRaw = getArg('--ids', null);
  const write = process.argv.includes('--write');
  const includeP2 = process.argv.includes('--includeP2');
  const ids = idsRaw ? idsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const { applyDrafts } = await import('./apply.js');
  const res = await applyDrafts({ ids, dateKey: dateKey || undefined, dryRun: !write, includeP2 });
  console.log(JSON.stringify(res, null, 2));
  process.exit(0);
}

console.error('Unknown command:', cmd);
usage();
process.exit(2);
