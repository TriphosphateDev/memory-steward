import { getLocalEmbedder } from './embedder.js';

const embedder = await getLocalEmbedder();
const texts = [
  'Circuit is a practical studio-and-systems AI copilot.',
  'Trip prefers no-fluff builder-to-builder communication.'
];

console.log('Using embedding model:', embedder.modelPath);
const vecs = await embedder.embedBatch(texts);
console.log('Vectors:', vecs.map((v) => ({ dims: v.length, head: v.slice(0, 5) })));
