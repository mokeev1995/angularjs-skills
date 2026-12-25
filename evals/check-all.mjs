#!/usr/bin/env node
// Usage: node evals/check-all.mjs <dir>   (finished workspaces at <dir>/<task-id>/)
import { execFile } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const tasks = join(dirname(fileURLToPath(import.meta.url)), 'tasks');
const root = process.argv[2] && resolve(process.argv[2]);
if (!root || !existsSync(root)) {
  console.error('Usage: node evals/check-all.mjs <dir>');
  process.exit(2);
}

async function run(id) {
  const workspace = join(root, id);
  if (!existsSync(workspace)) return { id, checks: null, note: 'missing' };
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [join(tasks, id, 'check.mjs'), workspace], {
      timeout: 120000,
      maxBuffer: 1 << 22,
    });
    return { id, checks: JSON.parse(stdout.trim().split('\n').at(-1)).checks };
  } catch (e) {
    return { id, checks: null, note: `checker error: ${String(e.message).split('\n')[0]}` };
  }
}

const results = await Promise.all(readdirSync(tasks).sort().map(run));
const width = Math.max(...results.map((r) => r.id.length));
let passed = 0;
for (const { id, checks, note } of results) {
  const failed = checks?.filter((c) => !c.pass) ?? [];
  const ok = checks && checks.length > 0 && !failed.length;
  if (ok) passed++;
  const score = checks ? `${checks.length - failed.length}/${checks.length}` : '-';
  const detail = note ?? failed.map((c) => c.name).join('; ');
  console.log(`${id.padEnd(width)}  ${ok ? 'PASS' : 'FAIL'}  ${score.padStart(5)}  ${detail}`);
}
console.log(`${passed}/${results.length} tasks passed`);
process.exitCode = passed === results.length ? 0 : 1;
