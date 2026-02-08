import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function isHeading(line) {
  return /^#{1,6}\s+/.test(line);
}

function headingText(line) {
  return line.replace(/^#{1,6}\s+/, '').trim();
}

/**
 * Chunk markdown with stable line ranges.
 *
 * Strategy (v1):
 * - Track current heading context (nearest preceding heading)
 * - Build blocks separated by blank lines
 * - Aggregate blocks into chunks up to maxChars
 */
export function chunkMarkdownFile({ filePath, maxChars = 6000 }) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);

  /** @type {{startLine:number,endLine:number,section:string|null,textLines:string[]}[]} */
  const blocks = [];

  let currentSection = null;
  let cur = { startLine: 1, endLine: 0, section: null, textLines: [] };

  function pushCur() {
    const text = cur.textLines.join('\n').trimEnd();
    if (!text.trim()) return;
    blocks.push({ ...cur, section: currentSection, endLine: cur.endLine || cur.startLine });
  }

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const line = lines[i];

    if (isHeading(line)) {
      // finalize current block before heading
      pushCur();
      // start a new block at heading
      currentSection = headingText(line) || currentSection;
      cur = { startLine: lineNo, endLine: lineNo, section: currentSection, textLines: [line] };
      continue;
    }

    // blank line splits blocks
    if (!line.trim()) {
      cur.endLine = lineNo;
      pushCur();
      cur = { startLine: lineNo + 1, endLine: lineNo + 1, section: currentSection, textLines: [] };
      continue;
    }

    if (cur.textLines.length === 0) {
      cur.startLine = lineNo;
    }
    cur.textLines.push(line);
    cur.endLine = lineNo;
  }

  pushCur();

  /** @type {{id:string,path:string,startLine:number,endLine:number,section:string|null,content:string,contentHash:string}[]} */
  const chunks = [];

  let buf = [];
  let bufStart = null;
  let bufEnd = null;
  let bufSection = null;

  function flush() {
    const content = buf.join('\n\n').trim();
    if (!content) return;
    const startLine = bufStart ?? 1;
    const endLine = bufEnd ?? startLine;
    const section = bufSection;
    const id = sha256(`${filePath}:${startLine}-${endLine}`);
    const contentHash = sha256(content);
    chunks.push({ id, path: filePath, startLine, endLine, section, content, contentHash });
    buf = [];
    bufStart = null;
    bufEnd = null;
    // keep section sticky for next chunk unless overwritten by new block
  }

  for (const b of blocks) {
    const blockText = b.textLines.join('\n').trimEnd();
    if (!blockText.trim()) continue;

    // decide if we should start a new buffer
    if (buf.length === 0) {
      bufStart = b.startLine;
      bufSection = b.section ?? bufSection;
    }

    const next = buf.concat([blockText]).join('\n\n');
    if (next.length > maxChars && buf.length > 0) {
      flush();
      bufStart = b.startLine;
      bufSection = b.section ?? bufSection;
    }

    buf.push(blockText);
    bufEnd = b.endLine;
    if (b.section) bufSection = b.section;

    if (buf.join('\n\n').length >= maxChars) {
      flush();
    }
  }

  flush();
  return chunks;
}

export function listDefaultMemoryFiles(workspaceRoot) {
  const out = [];
  const mem = path.join(workspaceRoot, 'MEMORY.md');
  if (fs.existsSync(mem)) out.push(mem);

  const memoryDir = path.join(workspaceRoot, 'memory');
  if (fs.existsSync(memoryDir)) {
    for (const name of fs.readdirSync(memoryDir)) {
      if (!name.toLowerCase().endsWith('.md')) continue;
      out.push(path.join(memoryDir, name));
    }
  }

  // stable order
  return out.sort((a, b) => a.localeCompare(b));
}
