// Small markdown helpers shared by the validator and the example tests.
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SKIP = new Set(['node_modules', '.git']);

export function findMarkdown(root, dir = root) {
  const out = [];
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    if (e.code === 'ENOENT') return out;
    throw e;
  }
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP.has(entry.name) || relative(root, path).split(sep).join('/') === 'evals/runs') continue;
      out.push(...findMarkdown(root, path));
    } else if (entry.name.endsWith('.md')) {
      out.push(path);
    }
  }
  return out;
}

/**
 * Returns { lines, blocks, prose }. `prose` is the text with fenced blocks
 * blanked out, so that line numbers are preserved. Lines are 1-based.
 */
export function parseMarkdown(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const blocks = [];
  const prose = [];
  let open = null;
  lines.forEach((line, i) => {
    const quote = /^(?:\s*>)+ ?/.exec(line)?.[0] ?? '';
    const body = line.slice(quote.length);
    if (open) {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(body);
      if (close && close[1][0] === open.fence[0] && close[1].length >= open.fence.length) {
        blocks.push(open);
        open = null;
      } else {
        open.content.push(body.replace(new RegExp(`^ {0,${open.indent}}`), ''));
      }
      prose.push('');
      return;
    }
    const start = /^(\s*)(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}(?=[^`]*$)|~{3,})\s*(.*)$/.exec(body);
    if (start) {
      open = {
        indent: start[1].length,
        fence: start[2],
        lang: start[3].trim().split(/\s+/)[0] ?? '',
        fenceLine: i + 1,
        content: [],
      };
      prose.push('');
      return;
    }
    prose.push(line);
  });
  if (open) blocks.push({ ...open, unclosed: true });
  for (const block of blocks) {
    block.code = block.content.join('\n');
    block.startLine = block.fenceLine + 1;
  }
  return { lines, blocks, prose: prose.join('\n') };
}

export const EXAMPLE_MARKER = /^\/\/ @example(?:\s+(.*?))?\s*$/;
export const EXAMPLE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function exampleId(block) {
  if (block.lang !== 'js') return null;
  const match = EXAMPLE_MARKER.exec(block.content[0] ?? '');
  return match ? (match[1] ?? '') : null;
}
