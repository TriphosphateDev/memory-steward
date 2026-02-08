import { openDb, openOrCreateChunksTable } from './lancedb_store.js';
import { getLocalEmbedder } from './embedder.js';

export async function recall({ query, k = 8 }) {
  const embedder = await getLocalEmbedder();
  const qv = await embedder.embedQuery(query);

  const db = await openDb();
  // Ensure table exists (if empty, create minimal then return no hits)
  const table = await openOrCreateChunksTable(db, null);

  const hits = await table
    .search(qv)
    .limit(Math.max(1, Number(k) || 8))
    .toArray();

  return (hits || []).map((h) => ({
    path: h.path,
    startLine: h.startLine,
    endLine: h.endLine,
    section: (h.section === '' ? null : (h.section ?? null)),
    content: h.content,
    citation: `${h.path}:${h.startLine}-${h.endLine}`,
    // LanceDB may include _distance depending on version; keep optional.
    score: h._distance ?? h._score ?? null,
  }));
}
