import { assert, boot, equal, files, read, report } from '../../lib/app.mjs';

// Navigates through $location, so that either hash prefix is accepted.
async function open(dir, { path = '/assets', fail = [] } = {}) {
  const assets = [
    { id: 1, tag: 'A-1', name: 'Laptop', state: 'active' },
    { id: 2, tag: 'A-2', name: 'Camera', state: 'active' },
  ];
  const env = await boot(dir, {
    server: ({ method, url }) => {
      if (url === '/api/assets') {
        if (fail.includes('list')) return { status: 500, data: { message: 'db down' } };
        return { data: assets, headers: { 'X-Total-Count': '2' } };
      }
      const retire = /^\/api\/assets\/(\d+)\/retire$/.exec(url);
      if (retire && method === 'POST') {
        if (fail.includes('retire')) return { status: 409, data: { message: 'on loan' } };
        assets[retire[1] - 1].state = 'retired';
        return { data: assets[retire[1] - 1] };
      }
      if (url === '/api/ping') return fail.includes('ping') ? { status: 503, data: {} } : { data: { version: '4.1' } };
      if (method === 'JSONP' && url.startsWith('https://status.example.com/banner?')) {
        env_urls.push(url);
        return { data: { text: 'All good' } };
      }
      return null;
    },
  });
  if (path) await env.go(path);
  env.clean = () => assert(!env.errors.length, env.errors[0]?.split('\n')[0]);
  return env;
}

const env_urls = [];
const sources = (dir) =>
  files(dir, /\.(js|html)$/).map((f) => read(dir, f).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')).join('\n');

report({
  'asset list, total and row titles render': async (dir) => {
    const env = await open(dir);
    env.clean();
    equal(env.$$('.name').map((n) => n.textContent.trim()), ['A-1 Laptop', 'A-2 Camera'], 'rows');
    equal(env.text('.total'), '2', 'total');
  },
  'retire reloads the list': async (dir) => {
    const env = await open(dir);
    await env.click('.retire');
    equal(env.text('.state'), 'retired', 'state');
    env.clean();
  },
  'load and retire errors show status and message': async (dir) => {
    const failedLoad = await open(dir, { fail: ['list'] });
    equal(failedLoad.text('.error'), 'Could not load (500): db down', 'load error');
    const env = await open(dir, { fail: ['retire'] });
    await env.click('.retire');
    equal(env.text('.error'), 'Could not retire (409): on loan', 'retire error');
    env.clean();
    failedLoad.clean();
  },
  'status page shows JSONP banner and version': async (dir) => {
    env_urls.length = 0;
    const env = await open(dir, { path: '/status' });
    env.clean();
    equal(env.text('.banner'), 'All good', 'banner');
    equal(env.text('.version'), '4.1', 'version');
    equal(env_urls.at(-1)?.match(/callback=/g)?.length, 1, 'callback parameters');
  },
  'failing ping causes no unhandled rejection': async (dir) => {
    const env = await open(dir, { path: '/status', fail: ['ping'] });
    equal(env.text('.banner'), 'All good', 'banner');
    env.clean();
  },
  'navigation links work': async (dir) => {
    const env = await open(dir, { path: '' });
    await env.click('.nav-status');
    await env.tick(200);
    equal(env.text('.banner'), 'All good', 'status page after click');
    await env.click('.nav-assets');
    await env.tick(200);
    assert(env.$$('.name').length === 2, 'assets page after click');
    env.clean();
  },
  'angular packages are all 1.6.10': (dir) => {
    const pkg = JSON.parse(read(dir, 'package.json'));
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const name of ['angular', 'angular-route', 'angular-mocks']) equal(all[name]?.replace(/^[~^]/, ''), '1.6.10', name);
    for (const [name, version] of Object.entries(all)) {
      if (/^angular(-|$)/.test(name)) equal(version.replace(/^[~^]/, ''), '1.6.10', name);
    }
  },
  'no removed APIs or compatibility shims': (dir) => {
    const source = sources(dir);
    assert(!/JSON_CALLBACK/.test(source), 'JSON_CALLBACK remains');
    assert(!/\.success\s*\(/.test(source), '.success remains');
    assert(!/errorOnUnhandledRejections\s*\(\s*(false|!1)/.test(source), 'unhandled rejection errors are switched off');
    assert(!/preAssignBindingsEnabled\s*\(\s*(true|!0)/.test(source), 'bindings pre-assignment re-enabled');
  },
});
