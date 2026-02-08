# Embeddings decision (v1)

Date: 2026-02-08

## Question
Is there a stable OpenClaw-provided CLI command or gateway endpoint to embed arbitrary text for use by Memory Steward?

## Local docs findings
- `openclaw memory` CLI provides: `status`, `index`, `search`.
- Docs do not describe an "embed" subcommand or an HTTP endpoint for embeddings.
- OpenClaw’s builtin memory backend computes local embeddings in-process (when `memorySearch.provider = "local"`) using `node-llama-cpp` and the configured GGUF model.

Sources:
- `openclaw/docs/cli/memory.md`
- `openclaw/docs/concepts/memory.md`

## Decision
For v1, Memory Steward will generate embeddings **in-process** (Node) using the same local embedding model configured for OpenClaw memorySearch (EmbeddingGemma GGUF). This avoids depending on a non-existent or undocumented embedding CLI.

## Fallback
If embedding fails, `recall` degrades to OpenClaw `memory_search` cross-check only.

## Future options
- If OpenClaw later exposes a stable embedding CLI/endpoint, switch embedder implementation behind the same interface.
- If Windows support for QMD improves (or WSL2 becomes standard), consider QMD as an optional backend.
