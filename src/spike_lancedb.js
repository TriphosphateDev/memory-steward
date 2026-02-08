import fs from 'fs';
import path from 'path';
import { connect } from '@lancedb/lancedb';
import { lancedbDir } from './config.js';
import { getLocalEmbedder } from './embedder.js';

fs.mkdirSync(lancedbDir(), { recursive: true });
const db = await connect(lancedbDir());

const embedder = await getLocalEmbedder();
const rows = [
  { id: 'a', text: 'Trip prefers no-fluff builder-to-builder communication.' },
  { id: 'b', text: 'Discord requireMention guardrails need real mentions like <@id>.' },
  { id: 'c', text: 'Ethercrash investigation was abandoned due to token burn.' }
];

const embs = await embedder.embedBatch(rows.map(r => r.text));
const data = rows.map((r, i) => ({ ...r, vector: embs[i] }));

let table;
let created = false;
try {
  table = await db.openTable('chunks');
} catch {
  table = await db.createTable('chunks', data);
  created = true;
}

if (!created) {
  await table.add(data);
}

const q = 'How do we avoid fluff in communication?';
const qv = await embedder.embedQuery(q);

const results = await table.search(qv).limit(3).toArray();
console.log('Query:', q);
console.log('Top hits:', results.map(r => ({ id: r.id, text: r.text })));
