// Boots a workspace in jsdom with the repository's AngularJS 1.8.3, a virtual clock and a fake server.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve, sep } from 'node:path';
import vm from 'node:vm';
import { JSDOM, VirtualConsole } from 'jsdom';

const require = createRequire(import.meta.url);
const VENDOR = /(?:^|\/)(angular(?:-(?:animate|aria|cookies|message-format|messages|mocks|resource|route|sanitize|touch))?)(?:\.min)?\.js(?:\?.*)?$/;

export function files(dir, pattern) {
  const found = [];
  (function walk(current) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (pattern.test(entry.name)) found.push(relative(dir, path).split(sep).join('/'));
    }
  })(dir);
  return found.sort();
}

export const read = (dir, file) => readFileSync(join(dir, file), 'utf8');

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function equal(actual, expected, label) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  assert(a === b, `${label}: expected ${b}, got ${a}`);
}

function virtualClock(window) {
  let now = 0;
  let next = 1;
  const timers = new Map();
  const add = (every) => (fn, delay = 0, ...args) => {
    const id = next++;
    const ms = Math.max(Number(delay) || 0, every ? 1 : 0);
    timers.set(id, { at: now + ms, every: every ? ms : 0, fn, args });
    return id;
  };
  window.setTimeout = add(false);
  window.setInterval = add(true);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  const breathe = () => new Promise((done) => setTimeout(done, 1));
  return async function tick(ms = 100) {
    const end = now + ms;
    for (let guard = 0; guard < 5000; guard++) {
      await breathe();
      const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!due) break;
      const [id, timer] = due;
      now = Math.max(now, timer.at);
      if (timer.every) timer.at += timer.every;
      else timers.delete(id);
      try {
        timer.fn.apply(window, timer.args);
      } catch (e) {
        window.console.error(e);
      }
    }
    now = end;
  };
}

/** A jsdom window with a virtual clock. `errors` collects console errors and uncaught exceptions. */
export function createWindow(body = '') {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  const text = (v) => (v && v.stack ? `${v.message}\n${v.stack}` : String(v));
  virtualConsole.on('error', (...args) => errors.push(args.map(text).join(' ')));
  virtualConsole.on('jsdomError', (e) => {
    if (e.type === 'unhandled-exception') errors.push(text(e.cause ?? e));
  });
  const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>${body}</body></html>`, {
    url: 'http://localhost/index.html',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole,
  });
  const { window } = dom;
  const tick = virtualClock(window);
  const context = dom.getInternalVMContext();
  const runFile = (filename) => new vm.Script(readFileSync(filename, 'utf8'), { filename }).runInContext(context);
  const vendor = (name) => runFile(require.resolve(`${name}/${name}.js`));
  return { window, errors, tick, runFile, vendor };
}

/** The script sources of index.html, in order. */
export function scripts(dir) {
  const html = read(dir, 'index.html').replace(/<!--[\s\S]*?-->/g, '');
  return [...html.matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
}

export function loadScripts(env, dir, { override = {} } = {}) {
  for (const src of scripts(dir)) {
    const vendorName = VENDOR.exec(src)?.[1];
    if (vendorName) {
      env.vendor(vendorName);
      continue;
    }
    assert(!/^(https?:)?\/\//.test(src), `cannot load external script ${src}`);
    const file = src.replace(/^\.?\//, '').split('?')[0];
    const path = override[file] ?? resolve(dir, file);
    assert(existsSync(path), `index.html references a missing script: ${src}`);
    env.runFile(path);
  }
}

/**
 * options.server(request) returns { status, data, headers, delay }.
 * Returns the environment with $injector, requests, and DOM helpers.
 */
export async function boot(dir, { server, strictDi = false, hash = '', before } = {}) {
  const parsed = new JSDOM(read(dir, 'index.html')).window.document;
  const appElement = parsed.querySelector('[ng-app], [data-ng-app]');
  const appName = appElement && (appElement.getAttribute('ng-app') ?? appElement.getAttribute('data-ng-app'));
  for (const node of parsed.querySelectorAll('script')) node.remove();
  for (const node of parsed.querySelectorAll('[ng-app], [data-ng-app]')) {
    node.removeAttribute('ng-app');
    node.removeAttribute('data-ng-app');
  }
  const rootAttributes = appElement && appElement !== parsed.body && appElement !== parsed.documentElement;
  const env = createWindow(rootAttributes ? appElement.outerHTML : parsed.body.innerHTML);
  const { window } = env;
  if (!rootAttributes) {
    for (const { name, value } of parsed.body.attributes) window.document.body.setAttribute(name, value);
  }
  if (hash) window.location.hash = hash;
  before?.(window);
  env.requests = [];
  loadScripts(env, dir);

  const { angular } = window;
  assert(angular, 'index.html did not load angular');
  const templates = files(dir, /\.html$/).filter((f) => f !== 'index.html');
  angular.module('evalHarness', []).run([
    '$templateCache',
    ($templateCache) => {
      for (const file of templates) $templateCache.put(file, read(dir, file));
    },
  ]).config([
    '$provide',
    ($provide) => {
      $provide.decorator('$httpBackend', [
        '$delegate',
        () => (method, url, body, callback, headers) => {
          const request = { method, url, body, headers };
          env.requests.push(request);
          const reply = (server && server(request)) || { status: 404, data: 'not found' };
          window.setTimeout(() => {
            const data = typeof reply.data === 'string' ? reply.data : JSON.stringify(reply.data ?? '');
            const all = { 'content-type': typeof reply.data === 'string' ? 'text/plain' : 'application/json', ...reply.headers };
            const lines = Object.entries(all).map(([k, v]) => `${k}: ${v}`).join('\r\n');
            const response = method === 'JSONP' ? reply.data : data;
            callback(reply.status ?? 200, response, lines, '', 'complete');
          }, reply.delay ?? 5);
        },
      ]);
    },
  ]);

  if (appName) {
    const element = rootAttributes ? window.document.body.firstElementChild : window.document.body;
    try {
      angular.bootstrap(element, ['evalHarness', appName], { strictDi });
    } catch (e) {
      window.close();
      throw new Error(`bootstrap failed: ${e.message.split('\n')[0]}`);
    }
    env.element = element;
    env.$injector = angular.element(element).injector();
  }
  assert(env.$injector, 'no ng-app element found in index.html');
  await env.tick(100);

  const { document } = window;
  env.$ = (selector) => document.querySelector(selector);
  env.$$ = (selector) => [...document.querySelectorAll(selector)];
  env.text = (selector = 'body') => (env.$(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  env.go = async (path) => {
    const $location = env.$injector.get('$location');
    env.$injector.get('$rootScope').$apply(() => $location.url(path));
    await env.tick(200);
  };
  env.click = async (target) => {
    const node = typeof target === 'string' ? env.$(target) : target;
    assert(node, `nothing to click: ${target}`);
    node.click();
    await env.tick(100);
  };
  env.fill = async (target, value) => {
    const node = typeof target === 'string' ? env.$(target) : target;
    assert(node, `no field: ${target}`);
    node.value = value;
    for (const type of ['input', 'change']) node.dispatchEvent(new window.Event(type, { bubbles: true }));
    await env.tick(50);
  };
  env.submit = async (form) => {
    const node = typeof form === 'string' ? env.$(form) : form;
    assert(node, `no form: ${form}`);
    node.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await env.tick(100);
  };
  return env;
}

/** Runs the checks in order and prints { checks: [{ name, pass, detail }] }. */
export async function report(checks) {
  const dir = process.argv[2];
  if (!dir || !existsSync(dir)) {
    console.error('Usage: node check.mjs <finished-workspace>');
    process.exit(2);
  }
  const results = [];
  for (const [name, check] of Object.entries(checks)) {
    let timer;
    try {
      const limit = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timed out')), 20000);
      });
      const detail = await Promise.race([check(resolve(dir)), limit]);
      results.push({ name, pass: true, detail: detail ?? '' });
    } catch (e) {
      results.push({ name, pass: false, detail: String(e?.message ?? e).slice(0, 400) });
    } finally {
      clearTimeout(timer);
    }
  }
  process.stdout.write(`${JSON.stringify({ checks: results })}\n`, () => process.exit(0));
}
