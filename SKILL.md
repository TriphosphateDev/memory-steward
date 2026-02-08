---
name: memory-steward
description: Draft-first memory management for OpenClaw workspaces: semantic recall over MEMORY.md + memory/*.md (LanceDB + local embeddings), plus capture/flush into drafts and approval-gated apply to commit durable memories. Includes sticky-error capture conventions.
---

# Memory Steward

Draft-first memory management: **recall** + **capture** + **flush** + **apply**.

## What it does
- Indexes `MEMORY.md` and `memory/*.md` into a local LanceDB vector store.
- Recalls relevant past context with citations (`path:lineStart-lineEnd`).
- Captures durable memories into **drafts** (no auto-write).
- Flush mode can extract candidates when compaction is near.
- Apply commits approved drafts into `memory/YYYY-MM-DD.md`.

## Operating policy (Trip ↔ Circuit)
- Circuit may add high-signal items to drafts with minimal fuss.
- **Committing/applying drafts to real memory requires Trip approval** (for now).
- When Circuit creates a draft during normal conversation, it should include a **🧠** marker.

## Sticky errors
- Use `type=error` drafts for persistent/tool-related issues.
- Prefix format for tool buckets:
  - `Error(exec): ...`
  - `Error(browser): ...`
  - `Error(gateway): ...`
  - `Error(cron): ...`
  - `Error(other): ...`
- Apply will also append tool-bucketed lines under `## Sticky Errors` in the daily file.

## Implementation notes
- Local embeddings are generated in-process via `node-llama-cpp` using the same embedding model configured in `~/.openclaw/openclaw.json` (`agents.defaults.memorySearch.local.modelPath`).
- Runtime data is stored under `data/` and should not be committed.

## Files
- See `README.md` for concrete CLI usage and repository details.
