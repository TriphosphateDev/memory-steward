# Memory Steward — v1 Implementation Plan (Node + LanceDB + local embeddings)

Last updated: 2026-02-08

## Goals (v1)
- Build a semantic recall index over `MEMORY.md` + `memory/*.md`.
- Provide `recall(query)` with citations (file + line ranges).
- Provide `capture(...)` and `flush(...)` that output **drafts + patch proposals** only.
- Integrate with existing OpenClaw memorySearch via **cross-check** (merge results).

## Non-goals (v1)
- No auto-write/apply.
- No long-running daemon.
- No deep integration with OpenClaw internal sqlite store.

## Storage
- LanceDB directory (default): `skills/memory-steward/data/lancedb/`
- Tables:
  - `chunks` (vector index)
  - `drafts` (structured memory objects)

## Table schemas
### chunks
- id: string (uuid)
- path: string
- startLine: int
- endLine: int
- section: string|null
- content: string
- contentHash: string (sha256)
- tsIndexed: int (ms)
- embedding: vector<float32>

### drafts
- id: string
- ts: int
- type: string
- priority: string
- summary: string
- details: string (short markdown) | null
- tags: string[] | json-string
- entities: string[] | json-string
- evidence: json-string
- sensitive: bool
- status: string (draft/rejected/merged/committed)

## Chunking
- Markdown-aware, heading-context preserving.
- Output chunk = {path, startLine, endLine, section, content, hash}.
- Max chunk length: set by chars (e.g. 6000) with soft splits at paragraph breaks.

## Incremental indexing
- Identify chunk by (path,startLine,endLine).
- Skip embedding when stored contentHash matches.
- On change: recompute embedding + update row.
- Cleanup of stale chunks: optional v1.1 (track seen set per run).

## Embeddings interface (local, in-process)
Local docs confirm `openclaw memory` exposes **status/index/search** but not a stable "embed this text" CLI. OpenClaw’s builtin memory backend computes local embeddings in-process using `node-llama-cpp` when `memorySearch.provider = "local"`.

### Contract
- Input: string[]
- Output: Float32Array[]

### Implementation (v1)
- Use the same embedding model as OpenClaw memorySearch (default: EmbeddingGemma GGUF; configured in `openclaw.json`).
- Implement embedder in Node (in-process) using a stable local embedding runtime (the same approach OpenClaw uses).

### Constraints
- Deterministic vector length
- Cache embeddings by contentHash (in LanceDB metadata or a side cache table)
- If embedding fails, recall degrades to OpenClaw `memory_search` only.

## Recall
- Embed query
- LanceDB topK
- Cross-check with OpenClaw `memory_search`
- Merge/dedupe by citation key (path:start-end)
- Return hits + rationale + confidence

## Capture (draft-only)
- explicit capture: always
- implicit capture: conservative templates + 2/day throttle
- flush: compaction override ignores budget; outputs P0/P1 + P2/maybe
- dedupe-first: propose merge candidates

## Gating spike checklist (must pass before broad build)
1) CLI embedder produces vectors locally on this machine.
2) LanceDB can create a table with vector column and run topK search.
3) One known query retrieves the expected chunk from `MEMORY.md` with correct citations.

## Repo layout (planned)
skills/memory-steward/
  SPEC.md
  README.md
  V1_IMPLEMENTATION_PLAN.md
  package.json
  src/
    types.ts
    config.ts
    chunker.ts
    embedder.ts
    lancedb.ts
    indexer.ts
    recall.ts
    capture.ts
    flush.ts
    patches.ts
  data/
    lancedb/

## Next planning task
- Decide embedder command candidate(s) and JSON format.
- Decide whether we store arrays (tags/entities) as JSON strings or as native LanceDB list types (depending on JS bindings).
