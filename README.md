# Memory Steward (v1)

Draft-first memory management: **recall** + **capture** + **flush**.

This skill is designed to:
- provide **semantic recall** over `MEMORY.md` + `memory/*.md`
- propose **draft** durable memories (never auto-write)
- support **flush/pre-compaction** extraction (P0/P1 + P2/maybe)

Status: v0.1 implemented (index/recall/capture/flush/drafts/apply)

## Canonical sources
- `MEMORY.md` (curated)
- `memory/YYYY-MM-DD.md` (daily notes)

Memory Steward indexes these files and produces citations as `path:lineStart-lineEnd`.

## Data location (default)
- LanceDB directory: `skills/memory-steward/data/lancedb/`
- Drafts / watch state (if any): stored alongside LanceDB tables

Do **not** commit `data/`.

## How you talk to it (plain language)
You can ignore the CLI and just ask Circuit things like:
- “What’s in drafts?”
- “Remember this: …”
- “Flush before compaction.”
- “Commit/apply drafts.”

Circuit will use the CLI internally.

**Draft indicator:** When Circuit creates a memory draft during normal conversation, it should include a brief marker: **🧠**.

## Commands (internal)

### Implemented
- `index`
- `recall`
- `capture`
- `flush`
- `drafts`
- `apply`

### 1) index
Build or update the vector index over canonical markdown files.

Inputs:
- `MEMORY.md`
- `memory/*.md`

Behavior:
- markdown-aware chunking
- incremental updates via chunk hash

Output:
- LanceDB table `chunks`

### 2) recall
Semantic search with citations.

Pipeline:
1) embed query (local in-process embedder)
2) LanceDB top-k search
3) cross-check with OpenClaw `memory_search` and merge/dedupe

Output:
- top hits with citations
- short rationale/confidence

### 3) capture (draft-only)
Generate draft memory objects + proposed patches.

Modes:
- explicit: always
- implicit: conservative, throttled (2/day)

Outputs:
- `draftMemoryObjects[]`
- `proposedPatches[]`

No writes are applied automatically.

### 4) flush (compaction override)
Extract durable memories from a recent context window.

Behavior:
- ignores implicit budget
- outputs two sections:
  - P0/P1 (primary)
  - P2/maybe (secondary)

## Configuration (v0.1)
- Data dir: `skills/memory-steward/data/lancedb/`
- Local embedding model: derived from `~/.openclaw/openclaw.json` → `agents.defaults.memorySearch.local.modelPath`
- Implicit capture budget/day: 2 (override during flush)

## Embeddings (v1)
OpenClaw docs indicate `openclaw memory` provides status/index/search but not an arbitrary "embed this text" CLI.

So v1 will embed **in-process** (Node) using the same local embedding model configured for OpenClaw memorySearch (EmbeddingGemma GGUF). If embedding fails, `recall` degrades to OpenClaw `memory_search` results.

## Implementation notes
- Keep modules pure and testable:
  - chunker
  - embedder
  - lancedb store
  - indexer
  - recall
  - capture/flush

See: `SPEC.md`
