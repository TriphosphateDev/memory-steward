import { resolveLocalEmbeddingModelPath } from './config.js';

let _providerPromise = null;

async function importNodeLlamaCpp() {
  return import('node-llama-cpp');
}

function sanitizeAndNormalize(vec) {
  const sanitized = vec.map((v) => (Number.isFinite(v) ? v : 0));
  const mag = Math.sqrt(sanitized.reduce((s, v) => s + v * v, 0));
  if (mag < 1e-10) return sanitized;
  return sanitized.map((v) => v / mag);
}

export async function getLocalEmbedder() {
  if (_providerPromise) return _providerPromise;
  _providerPromise = (async () => {
    const { modelPath, modelCacheDir } = resolveLocalEmbeddingModelPath();
    const { getLlama, resolveModelFile, LlamaLogLevel } = await importNodeLlamaCpp();

    let llama = null;
    let embeddingModel = null;
    let embeddingContext = null;

    async function ensureCtx() {
      if (!llama) llama = await getLlama({ logLevel: LlamaLogLevel.error });
      if (!embeddingModel) {
        const resolved = await resolveModelFile(modelPath, modelCacheDir || undefined);
        embeddingModel = await llama.loadModel({ modelPath: resolved });
      }
      if (!embeddingContext) embeddingContext = await embeddingModel.createEmbeddingContext();
      return embeddingContext;
    }

    return {
      modelPath,
      async embedQuery(text) {
        const ctx = await ensureCtx();
        const emb = await ctx.getEmbeddingFor(text);
        return sanitizeAndNormalize(Array.from(emb.vector));
      },
      async embedBatch(texts) {
        const ctx = await ensureCtx();
        const out = [];
        for (const t of texts) {
          const emb = await ctx.getEmbeddingFor(t);
          out.push(sanitizeAndNormalize(Array.from(emb.vector)));
        }
        return out;
      }
    };
  })();
  return _providerPromise;
}
