#!/usr/bin/env node
// Format, size and link checks. Usage: node scripts/validate.mjs [--online] [root]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parse as parseYaml } from 'yaml';
import { EXAMPLE_ID, exampleId, findMarkdown, parseMarkdown } from './lib/markdown.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const online = args.includes('--online');
const unknown = args.filter((a) => a.startsWith('-') && a !== '--online');
if (unknown.length) {
  console.error(`Unknown option: ${unknown.join(' ')}`);
  process.exit(2);
}
const root = resolve(args.find((a) => !a.startsWith('-')) ?? process.env.SKILLS_ROOT ?? repo);
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`Root is not a directory: ${root}`);
  process.exit(2);
}

const FRONTMATTER_KEYS = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
const LANGUAGES = new Set(['js', 'html', 'bash', 'json', 'css', 'text', 'ts', 'diff']);
const LONG_FILES = new Set(['error-reference.md', 'api-index.md']);
const ANGULAR2 = ['*ngIf', '*ngFor', '[(ngModel)]', '(click)=', '@Component', '@Injectable'];
const WRONG_MARKER = /^\s*(?:\/\/|<!--)\s*Wrong\b/;

const problems = [];
const rel = (path) => relative(root, path).split(sep).join('/') || '.';
const report = (path, line, message) => problems.push(`${rel(path)}:${line} ${message}`);
const length = (s) => [...s].length;

const docs = new Map(
  findMarkdown(root).map((path) => [path, parseMarkdown(readFileSync(path, 'utf8'))]),
);

function skillOf(path) {
  const parts = rel(path).split('/');
  return parts[0] === 'skills' && parts.length > 2 ? { name: parts[1], dir: join(root, 'skills', parts[1]) } : null;
}

// Frontmatter
function checkFrontmatter(path, doc, dirName) {
  const { lines } = doc;
  const end = lines[0] === '---' ? lines.indexOf('---', 1) : -1;
  if (end < 0) return report(path, 1, 'missing or unterminated frontmatter');
  let data;
  try {
    data = parseYaml(lines.slice(1, end).join('\n'));
  } catch (e) {
    return report(path, (e.linePos?.[0]?.line ?? 0) + 1, `invalid YAML frontmatter: ${e.message.split('\n')[0]}`);
  }
  if (!isMap(data)) return report(path, 1, 'frontmatter must be a YAML mapping');
  const at = (key) => Math.max(1, lines.findIndex((l, i) => i < end && l.startsWith(`${key}:`)) + 1);
  for (const key of Object.keys(data)) {
    if (!FRONTMATTER_KEYS.has(key)) report(path, at(key), `unknown frontmatter key "${key}"`);
  }

  const { name, description, compatibility, metadata, license } = data;
  if (typeof name !== 'string' || !name) report(path, at('name'), 'name is required and must be a string');
  else {
    if (length(name) > 64) report(path, at('name'), 'name is longer than 64 characters');
    if (!/^[a-z0-9-]+$/.test(name)) report(path, at('name'), 'name may contain only a-z, 0-9 and hyphens');
    if (/^-|-$|--/.test(name)) report(path, at('name'), 'name has a leading, trailing or double hyphen');
    if (name !== dirName) report(path, at('name'), `name "${name}" does not match directory "${dirName}"`);
  }
  if (typeof description !== 'string' || !description.trim()) {
    report(path, at('description'), 'description is required and must be a non-empty string');
  } else if (length(description) > 1024) {
    report(path, at('description'), `description is ${length(description)} characters (max 1024)`);
  }
  if ('compatibility' in data) {
    if (typeof compatibility !== 'string' || !compatibility.trim()) {
      report(path, at('compatibility'), 'compatibility must be a non-empty string');
    } else if (length(compatibility) > 500) {
      report(path, at('compatibility'), `compatibility is ${length(compatibility)} characters (max 500)`);
    }
  }
  if ('metadata' in data) {
    if (!isMap(metadata)) report(path, at('metadata'), 'metadata must be a mapping');
    else {
      for (const [key, value] of Object.entries(metadata)) {
        if (typeof value !== 'string') report(path, at('metadata'), `metadata.${key} must be a string`);
      }
    }
  }
  if (typeof license !== 'string' || !license.trim()) report(path, at('license'), 'license is required');
  if ('allowed-tools' in data && typeof data['allowed-tools'] !== 'string') {
    report(path, at('allowed-tools'), 'allowed-tools must be a string');
  }
}

function isMap(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Size and structure
function checkStructure(path, doc) {
  const skill = skillOf(path);
  if (!skill) return;
  const inSkill = relative(skill.dir, path).split(sep);
  const count = doc.lines.length - (doc.lines.at(-1) === '' ? 1 : 0);
  if (inSkill.length === 1 && inSkill[0] === 'SKILL.md') {
    if (count > 200) report(path, 201, `SKILL.md has ${count} lines (max 200)`);
    checkFrontmatter(path, doc, skill.name);
    return;
  }
  if (inSkill[0] !== 'references') return;
  const exempt = LONG_FILES.has(basename(path));
  if (doc.lines[0] === '---') report(path, 1, 'references must not have frontmatter');
  else if (!doc.lines[0].startsWith('# ')) report(path, 1, 'reference must begin with "# Title"');
  if (!exempt) {
    if (count > 250) report(path, 251, `reference has ${count} lines (max 250)`);
    if (!/^## See also\s*$/m.test(doc.prose)) report(path, 1, 'missing "## See also" section');
  }
}

// Links
const blank = (s) => s.replace(/[^\n]/g, ' ');

function stripCode(prose) {
  return prose
    .split(/(\n[ \t]*\n)/)
    .map((part) => part.replace(/(?<![`\\])(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, blank))
    .join('')
    .replace(/<!--[\s\S]*?-->/g, blank);
}

function slug(heading) {
  const codes = [];
  return heading
    .replace(/(`+)(.+?)\1/g, (_, __, code) => `\u0000${codes.push(code) - 1}\u0000`)
    .replace(/!?\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, '$1')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/(^|[^\p{L}\p{N}])_{1,2}(?=\S)(.+?)_{1,2}(?![\p{L}\p{N}])/gu, '$1$2')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => codes[i])
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

const anchorCache = new Map();
function anchors(path) {
  if (!anchorCache.has(path)) {
    const doc = docs.get(path) ?? parseMarkdown(readFileSync(path, 'utf8'));
    const found = new Set();
    const seen = new Map();
    const lines = doc.prose.split('\n');
    // Skip frontmatter so that its closing "---" is not read as a heading underline.
    const first = lines[0] === '---' ? lines.indexOf('---', 1) + 1 : 0;
    for (let i = first; i < lines.length; i++) {
      let text = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(lines[i])?.[1];
      if (text === undefined && /^ {0,3}(=+|-+)[ \t]*$/.test(lines[i + 1] ?? '') && /^ {0,3}[^\s#>|*+-]/.test(lines[i])) {
        text = lines[i];
      }
      if (text !== undefined) {
        const base = slug(text);
        let n = seen.get(base) ?? 0;
        let candidate = n ? `${base}-${n}` : base;
        while (found.has(candidate)) candidate = `${base}-${++n}`;
        seen.set(base, n + 1);
        found.add(candidate);
      }
      for (const m of lines[i].matchAll(/<a\s[^>]*?(?:id|name)=["']([^"']+)["']/g)) found.add(m[1]);
    }
    anchorCache.set(path, found);
  }
  return anchorCache.get(path);
}

function links(prose) {
  const text = stripCode(prose);
  const found = [];
  const inline =
    /\[((?:[^[\]]|\[(?:[^[\]]|\[[^[\]]*\])*\])*)\]\(\s*(<[^>\n]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
  const lineAt = (index) => text.slice(0, index).split('\n').length;
  const scan = (part, offset) => {
    for (const m of part.matchAll(inline)) {
      found.push({ target: m[2], line: lineAt(offset + m.index) });
      scan(m[1], offset + m.index + 1); // images nested in link text
    }
  };
  scan(text, 0);
  for (const re of [/^ {0,3}\[[^\]^\n]+\]:[ \t]*(<[^>\n]*>|\S+)/gm, /<(?:a|img)\b[^>]*?\s(?:href|src)=["']([^"']*)["']/g]) {
    for (const m of text.matchAll(re)) found.push({ target: m[1], line: lineAt(m.index) });
  }
  return found.map((l) => ({ ...l, target: l.target.replace(/^<|>$/g, '') }));
}

// The file system may be case-insensitive, GitHub is not.
function existsExact(path) {
  const parts = relative(root, path).split(sep).filter(Boolean);
  let current = root;
  for (const part of parts) {
    if (part === '..') {
      current = dirname(current);
      continue;
    }
    if (!existsSync(current) || !statSync(current).isDirectory() || !readdirSync(current).includes(part)) return false;
    current = join(current, part);
  }
  return true;
}

const linkedFromSkill = new Map();
function checkLinks(path, doc) {
  const skill = skillOf(path);
  for (const { target, line } of links(doc.prose)) {
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(target)) continue;
    const hash = target.indexOf('#');
    let file = (hash < 0 ? target : target.slice(0, hash)).split('?')[0];
    let anchor = hash < 0 ? '' : target.slice(hash + 1);
    try {
      file = decodeURIComponent(file);
      anchor = decodeURIComponent(anchor);
    } catch {
      report(path, line, `badly encoded link "${target}"`);
      continue;
    }
    const dest = !file ? path : file.startsWith('/') ? join(root, file) : resolve(dirname(path), file);
    if (skill) {
      const inside = relative(skill.dir, dest);
      if (file.startsWith('/') || inside === '..' || inside.startsWith(`..${sep}`)) {
        report(path, line, `link "${target}" leaves the skill directory`);
        continue;
      }
      if (path === join(skill.dir, 'SKILL.md')) linkedFromSkill.set(dest, true);
    }
    if (!existsExact(dest)) {
      report(path, line, `broken link "${target}"`);
    } else if (anchor && dest.endsWith('.md') && !anchors(dest).has(anchor)) {
      report(path, line, `missing anchor "#${anchor}" in ${rel(dest)}`);
    }
  }
}

function checkReferencesLinked() {
  for (const path of docs.keys()) {
    const skill = skillOf(path);
    if (!skill || relative(skill.dir, path).split(sep)[0] !== 'references') continue;
    const main = join(skill.dir, 'SKILL.md');
    if (docs.has(main) && !linkedFromSkill.has(path)) {
      report(path, 1, `not linked from ${rel(main)}`);
    }
  }
}

// Code blocks
function compileError(code, filename, lineOffset) {
  try {
    new vm.Script(code, { filename, lineOffset });
    return null;
  } catch (e) {
    return e;
  }
}

const ids = new Map();
function checkBlocks(path, doc) {
  for (const block of doc.blocks) {
    if (block.unclosed) report(path, block.fenceLine, 'unclosed code fence');
    if (!LANGUAGES.has(block.lang)) {
      report(path, block.fenceLine, block.lang ? `code fence language "${block.lang}" is not allowed` : 'code fence has no language tag');
    }
    if (block.lang === 'js') {
      const error = compileError(block.code, rel(path), block.fenceLine);
      // Fallback for snippets with a top-level `return`.
      if (error && compileError(`(function () {\n${block.code}\n})`, rel(path), block.fenceLine - 1)) {
        const line = Number(/:(\d+)\n/.exec(error.stack)?.[1] ?? block.startLine);
        report(path, line, `js does not parse: ${error.message}`);
      }
      const id = exampleId(block);
      if (id !== null) {
        if (!EXAMPLE_ID.test(id)) report(path, block.startLine, `example id "${id}" is not kebab-case`);
        else if (ids.has(id)) report(path, block.startLine, `duplicate example id "${id}" (also ${ids.get(id)})`);
        else ids.set(id, `${rel(path)}:${block.startLine}`);
      }
    }
    if ((block.lang === 'html' || block.lang === 'js') && !WRONG_MARKER.test(block.content[0] ?? '')) {
      block.content.forEach((text, i) => {
        for (const token of ANGULAR2) {
          if (text.includes(token)) report(path, block.startLine + i, `Angular 2+ syntax "${token}"`);
        }
      });
    }
  }
}

// Error coverage
function checkErrorCoverage() {
  const files = [...docs.keys()].filter((p) => skillOf(p) && basename(p) === 'error-reference.md');
  if (!files.length) return;
  const codes = JSON.parse(readFileSync(join(repo, 'tests/fixtures/error-codes.json'), 'utf8'));
  const text = files.map((p) => docs.get(p).lines.join('\n')).join('\n');
  for (const code of codes) {
    const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`(?<![A-Za-z0-9$])\\$?${escaped}(?![A-Za-z0-9])`).test(text)) {
      report(files[0], 1, `error code ${code} is not mentioned`);
    }
  }
}

// docs.angularjs.org answers 200 for any route, so compare paths with its page list.
async function checkOnline() {
  const found = [];
  for (const [path, doc] of docs) {
    doc.lines.forEach((text, i) => {
      for (const m of text.matchAll(/https?:\/\/docs\.angularjs\.org(?![\w.-])[^\s<>"'`)\]]*(?:\([^\s()]*\)[^\s<>"'`)\]]*)*/g)) {
        const url = m[0].replace(/[.,;:!*]+$/, '');
        if (!m[0].endsWith('...')) found.push({ path, line: i + 1, url });
      }
    });
  }
  if (!found.length) return;
  let pages;
  try {
    const response = await fetch('https://docs.angularjs.org/js/pages-data.js', { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    pages = new Set([...(await response.text()).matchAll(/"path"\s*:\s*"([^"]*)"/g)].map((m) => m[1]));
    if (!pages.size) throw new Error('no paths found in pages-data.js');
  } catch (e) {
    for (const { path, line } of found) report(path, line, `cannot check docs link: ${e.message}`);
    return;
  }
  for (const { path, line, url } of found) {
    let page;
    try {
      page = decodeURIComponent(new URL(url).pathname).replace(/^\/+|\/+$/g, '');
    } catch {
      report(path, line, `badly formed URL ${url}`);
      continue;
    }
    if (page && !pages.has(page)) report(path, line, `unknown docs.angularjs.org page: ${url}`);
  }
}

for (const [path, doc] of docs) {
  checkStructure(path, doc);
  checkLinks(path, doc);
  checkBlocks(path, doc);
}
checkReferencesLinked();
checkErrorCoverage();
if (online) await checkOnline();

if (problems.length) {
  console.log(problems.join('\n'));
  console.error(`${problems.length} problem(s)`);
  process.exitCode = 1;
} else {
  console.log(`OK: ${docs.size} markdown file(s) checked`);
}
