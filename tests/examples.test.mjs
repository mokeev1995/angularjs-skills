// Runs every `// @example <id>` block under skills/. Root: argv[2] or SKILLS_ROOT.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { exampleId, findMarkdown, parseMarkdown } from '../scripts/lib/markdown.mjs';
import { runExample } from './harness.mjs';

const root = resolve(process.argv[2] ?? process.env.SKILLS_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..'));

let count = 0;
for (const path of findMarkdown(join(root, 'skills'))) {
  const file = relative(root, path);
  for (const block of parseMarkdown(readFileSync(path, 'utf8')).blocks) {
    const id = exampleId(block);
    if (id === null) continue;
    count++;
    test(`${id} (${file}:${block.startLine})`, async () => {
      const failures = await runExample(block.code, { filename: file, lineOffset: block.fenceLine });
      assert.equal(failures.length, 0, failures.join('\n\n'));
    });
  }
}
if (!count) test(`no examples found under ${join(root, 'skills')}`, () => {});
