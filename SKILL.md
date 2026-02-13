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

## Operating policy (Operator ↔ Approver)
- The assistant may add high-signal items to drafts with minimal fuss.
- **Committing/applying drafts to real memory requires human approval** (for now).
- When the assistant creates a draft during normal conversation, it should include a **🧠** marker.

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

## Usage

### Plain-language interface (preferred)
You can talk to the assistant normally:
- "What’s in drafts?"
- "Remember this: …"
- "Flush before compaction."
- "Apply/commit drafts." (approval-gated)

When the assistant creates a draft during conversation, it should include a brief marker: **🧠**.

### Internal commands (for debugging)
Run from the skill directory:
- `node src/cli.js index`
- `node src/cli.js recall --query "..." --k 8`
- `node src/cli.js capture --mode explicit --text "..."`
- `node src/cli.js flush [--text "..."]`
- `node src/cli.js drafts`
- `node src/cli.js apply [--write]`

## Notes
- Drafts live in LanceDB (`data/lancedb/`) and are staged until applied.
- Committed-state is tracked in `data/drafts-state.json` (robust on Windows).
- Runtime data under `data/` is not meant for git.
