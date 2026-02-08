import fs from 'fs';
import { connect } from '@lancedb/lancedb';
import { lancedbDir } from './config.js';

export async function openDb() {
  fs.mkdirSync(lancedbDir(), { recursive: true });
  return await connect(lancedbDir());
}

const CHUNKS_TABLE = 'ms_chunks';
const DRAFTS_TABLE = 'ms_drafts';

export async function openOrCreateChunksTable(db, sampleRows) {
  // LanceDB auto-detects vector column when named "vector".
  try {
    return await db.openTable(CHUNKS_TABLE);
  } catch {
    if (!sampleRows || sampleRows.length === 0) {
      // create with minimal schema
      const seed = [{ id: 'seed', path: '', startLine: 0, endLine: 0, section: null, content: '', contentHash: '', vector: new Array(768).fill(0) }];
      const t = await db.createTable(CHUNKS_TABLE, seed);
      // remove seed row
      await t.delete("id = 'seed'");
      return t;
    }
    return await db.createTable(CHUNKS_TABLE, sampleRows);
  }
}

export async function openOrCreateDraftsTable(db) {
  try {
    return await db.openTable(DRAFTS_TABLE);
  } catch {
    // create with a single seed and delete it; LanceDB infers schema from first insert
    const seed = [{ id: 'seed', ts: Date.now(), dateKey: '1970-01-01', implicit: false, type: 'setup', priority: 'p2', summary: '', details: '', tags: '[]', entities: '[]', evidence: '[]', sensitive: false, status: 'draft' }];
    const t = await db.createTable(DRAFTS_TABLE, seed);
    await t.delete("id = 'seed'");
    return t;
  }
}
