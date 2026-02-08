# Memory Steward — SPEC (v0.1)

Owner: Trip ↔ Circuit
Status: Draft
Last updated: 2026-02-08

## 0) Purpose
Memory Steward is a **draft-first** memory management skill.

It helps us:
1) **Recall** relevant past context (high precision, low noise).
2) **Capture** durable memories as *drafts* (never auto-write), with structured metadata.
3) **Pre-compaction**: when context pressure is high, extract what matters so we don’t lose it.

This skill is designed to be useful immediately using existing markdown files, and optionally deepen integration later.

## 1) Non-goals (explicit)
- Not a “record everything” system.
- Not a surveillance log.
- Not an autonomous journaling bot.
- Not a replacement for `MEMORY.md` / `memory/YYYY-MM-DD.md`—it **assists** them.
- Not a betting / automation agent (project-specific safety rails belong in memory, but not in scope for this skill).

## 2) Canonical sources of truth
Canonical human-readable memory files (these remain authoritative):
- `MEMORY.md` — curated long-term memory
- `memory/YYYY-MM-DD.md` — daily notes/logs

Memory Steward indexes these, proposes patches to them, and can cross-check via OpenClaw’s built-in `memory_search`.

## 3) Storage & indexing
### 3.1 v1 storage
- **Local-only**.
- Skill maintains its own index store using **LanceDB** (directory: `skills/memory-steward/data/lancedb/`).
- Index content is derived from the canonical markdown files.

### 3.2 Embeddings
- Use the same local embeddings setup already in OpenClaw (EmbeddingGemma via local provider).
- If the skill uses its own vector store, it must still run embeddings locally.

### 3.3 Optional future integration
- Consider deeper integration with OpenClaw’s existing memory store:
  - `C:\Users\Studio TM87\.openclaw\memory\main.sqlite`
- This is **not** required for v1.

## 4) Memory object schema
A “memory object” is a structured record (draft or committed).

Required fields:
- `id` (uuid)
- `ts` (ms)
- `type` ∈ { `decision`, `preference`, `person`, `project`, `setup`, `todo`, `safety`, `glossary`, `error` }
- `priority` ∈ { `p0`, `p1`, `p2` }
- `summary` (1–3 sentences)
- `evidence` (list of pointers; e.g. `{kind:'message', id:'…'}` or `{kind:'file', path:'MEMORY.md', lines:'22-26'}`)

Optional fields:
- `details` (bullets; short)
- `tags` (string[])
- `entities` (string[]; extracted)
- `sensitive` (boolean; if true, do not embed / do not vector-index)
- `status` ∈ { `draft`, `committed`, `rejected`, `merged` }

## 5) Priority definitions
- **p0 (must recall)**: safety rails, irreversible decisions, identity/role constraints, key operational rules.
- **p1 (should recall)**: stable preferences, important project context, recurring workflows, active long-running goals.
- **p2 (maybe)**: interesting but not essential; kept separate to avoid clutter.

## 6) Capture policy (draft-only)
All capture results are drafts until the user explicitly approves applying patches.

### 6.1 Explicit capture (always)
Triggers:
- Direct user instruction like: “remember this”, “store this”, “memory flush”, “add to memory”, “durable memory”.

Behavior:
- Generate draft memory objects + proposed file patches.

### 6.2 Implicit capture (conservative)
Implicit capture is allowed, but must remain low-noise.

UX note:
- When Circuit creates a draft during normal conversation, include a brief **🧠** marker in the user-visible response.
- Draft creation can be otherwise silent/minimal.

High-signal templates only:
- **Decisions / policies**: “we decided…”, “from now on…”, “rule: …”
- **Stable preferences**: “I prefer…”, “don’t do…”, “always do…”
- **Safety rails**: “never do X without…”
- **Key setup facts**: repos/branches, ports, naming conventions, mention guards, etc.

Default throttle:
- Max **2 implicit draft captures per day**.

Dedupe-first:
- If a draft matches an existing memory (same type/entities/summary similarity), propose **merge** instead of new item.

### 6.3 Compaction override (no budget)
When compaction is imminent or a flush is invoked:
- Ignore the 2/day throttle.
- Run extraction across the relevant recent window.
- Output is partitioned:
  - **P0/P1** (primary)
  - **P2/maybe** (secondary section; can be ignored)

## 7) Redaction & sensitive handling
Support user-controlled markers:
- “don’t store this” → no draft creation.
- “file-only” / “do not embed” → drafts allowed, but `sensitive=true` and excluded from vector indexing.

Additionally:
- Never store secrets unless explicitly requested.
- Prefer summarizing configs rather than copying tokens/keys.

## 8) Recall behavior
Recall has two stages:
1) **Semantic recall** (vector) across indexed chunks (unless sensitive).
2) **Cross-check** using OpenClaw `memory_search` against `MEMORY.md` + `memory/*.md`.

Output requirements:
- Top hits with citations (file/line or message IDs).
- A short “how confident / why these hits” note.
- Suggested answer scaffold (optional).

## 9) File patch proposal format
Memory Steward proposes patches but does not apply them.

Targets:
- Daily: `memory/YYYY-MM-DD.md` append bullets under a section like:
  - `## Captured (Memory Steward drafts)`
- Curated: `MEMORY.md` proposes edits in appropriate sections.

Patch guidelines:
- Keep additions short.
- Prefer structured bullets.
- Avoid duplicating existing content.

## 10) UX / commands (conceptual)
(Not execution yet; defines what the skill should expose)

- `recall(query, k=8, filters?)`
- `capture(explicitText | lastNMessages, mode='explicit'|'implicit')` → drafts + patches
- `flush(window='recent'|messages=N)` → compaction override extraction (P0/P1 + P2/maybe)
- `apply(draftIds, targets=['daily','curated'])` (later; still requires user confirmation step)

## 11) Definition of Done (for v1)
- SPEC accepted by Trip.
- v1 Recall can index canonical markdown files and return cited results.
- v1 Capture produces drafts + patch proposals (no auto-write).
- Compaction override produces P0/P1 and P2/maybe sections.
- Noise remains low (no “record everything”).
