import { workspaceRoot } from './config.js';
import { listDefaultMemoryFiles, chunkMarkdownFile } from './chunker.js';
import { openDb, openOrCreateChunksTable } from './lancedb_store.js';
import { getLocalEmbedder } from './embedder.js';

async function getExistingRowById(table, id) {
  // LanceDB JS: query builder supports .where(sql)
  const rows = await table.query().where(`id = '${id}'`).limit(1).toArray();
  return rows && rows.length ? rows[0] : null;
}

export async function indexDefaultMemory({ maxChars = 6000, limitFiles = null } = {}) {
  const root = workspaceRoot();
  const files = listDefaultMemoryFiles(root);
  const targetFiles = (typeof limitFiles === 'number' && limitFiles > 0) ? files.slice(0, limitFiles) : files;

  const embedder = await getLocalEmbedder();
  const db = await openDb();
  let chunksTable = null;

  let stats = { files: 0, chunks: 0, embedded: 0, skipped: 0, updated: 0 };

  for (const filePath of targetFiles) {
    stats.files++;
    const chunks = chunkMarkdownFile({ filePath, maxChars });
    stats.chunks += chunks.length;

    // lazily create table once we know vector dims
    if (!chunksTable) {
      const vec0 = await embedder.embedQuery('dimension probe');
      const seedRow = {
        ...chunks[0],
        vector: vec0,
      };
      chunksTable = await openOrCreateChunksTable(db, [seedRow]);
    }

    for (const c of chunks) {
      const existing = await getExistingRowById(chunksTable, c.id);
      if (existing && existing.contentHash === c.contentHash) {
        stats.skipped++;
        continue;
      }

      const vec = await embedder.embedQuery(c.content);
      const row = {
        ...c,
        // LanceDB JS schema inference is happier when strings are strings (not null/undefined)
        section: c.section ?? '',
        path: String(c.path || ''),
        content: String(c.content || ''),
        contentHash: String(c.contentHash || ''),
        vector: vec,
        tsIndexed: Date.now(),
      };

      if (existing) {
        await chunksTable.delete(`id = '${c.id}'`);
        stats.updated++;
      } else {
        stats.embedded++;
      }
      await chunksTable.add([row]);
    }
  }

  return stats;
}
