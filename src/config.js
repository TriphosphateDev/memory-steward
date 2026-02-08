import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

function hereDir() {
  // Robust on Windows (avoids leading /C:/ issues)
  return path.dirname(fileURLToPath(import.meta.url));
}

export function workspaceRoot() {
  // skills/memory-steward/src -> workspaceRoot
  return path.resolve(hereDir(), '..', '..', '..');
}

export function skillRoot() {
  return path.resolve(hereDir(), '..');
}

export function lancedbDir() {
  return path.join(skillRoot(), 'data', 'lancedb');
}

export function openclawConfigPath() {
  return path.join(os.homedir(), '.openclaw', 'openclaw.json');
}

export function readOpenClawMemorySearchConfig() {
  const p = openclawConfigPath();
  const raw = fs.readFileSync(p, 'utf8');
  const json = JSON.parse(raw);
  const ms = json?.agents?.defaults?.memorySearch || {};
  return ms;
}

export function resolveLocalEmbeddingModelPath() {
  const ms = readOpenClawMemorySearchConfig();
  const modelPath = ms?.local?.modelPath || 'hf:ggml-org/embeddinggemma-300M-GGUF/embeddinggemma-300M-Q8_0.gguf';
  const modelCacheDir = ms?.local?.modelCacheDir || null;
  return { modelPath, modelCacheDir };
}
