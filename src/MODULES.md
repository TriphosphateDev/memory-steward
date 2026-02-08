# Memory Steward modules (v1)

## src/types.ts
- Shared type definitions:
  - Chunk
  - RecallHit
  - DraftMemory
  - PatchProposal

## src/config.ts
- Resolve workspace paths
- Default globs:
  - MEMORY.md
  - memory/*.md
- DB dir: skills/memory-steward/data/lancedb
- Embedder command + timeout

## src/chunker.ts
- Markdown-aware chunking
- Returns Chunk[] with line ranges + section context

## src/embedder.ts
- Local embedding runtime wrapper (in-process).
- Uses the same model configured for OpenClaw memorySearch (EmbeddingGemma GGUF).
- Validates vector dimension; exposes embed(texts) → Float32Array[].

## src/lancedb.ts
- Open LanceDB connection
- Ensure tables exist
- Provide helpers:
  - upsertChunks
  - searchChunks
  - insertDrafts

## src/indexer.ts
- Walk files
- Build chunks
- Incremental update by contentHash

## src/recall.ts
- query → embed → vector search → cross-check memory_search → merge

## src/capture.ts
- explicit/implicit capture from input
- template detection + throttle
- returns drafts + patch proposals (no writes)

## src/flush.ts
- run extraction pass over a window
- output P0/P1 + P2/maybe drafts + patches

## src/patches.ts
- Render patch proposals for:
  - memory/YYYY-MM-DD.md (append)
  - MEMORY.md (suggested edits)
- Keep patches human-reviewable
