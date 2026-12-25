import { fileURLToPath } from 'node:url';
import { createJasmine } from '../../../tests/jasmine-lite.mjs';
import { assert, createWindow, files, loadScripts, read, report } from '../../lib/app.mjs';

const pristine = fileURLToPath(new URL('./workspace', import.meta.url));
const mutant = (name) => fileURLToPath(new URL(`./mutants/${name}`, import.meta.url));
const APP = ['app/app.module.js', 'app/session.service.js', 'app/auth.interceptor.js', 'app/inventory.service.js'];

// Runs the finished specs against the original app code, with optional replaced files.
async function runSpecs(dir, override = {}) {
  const specs = files(dir, /\.spec\.js$/);
  assert(specs.length, 'no spec files');
  const env = createWindow();
  const failures = [];
  const fail = (where, e) => failures.push(`${where}: ${String(e?.message ?? e).split('\n')[0]}`);
  let count = 0;
  try {
    env.vendor('angular');
    // Jasmine-lite times specs out with Node timers, so the app's virtual clock does not affect it.
    const jasmine = createJasmine(env.window, fail);
    env.vendor('angular-mocks');
    const it = env.window.it;
    env.window.it = env.window.fit = (name, body) => {
      count++;
      it(name, body);
    };
    const originals = Object.fromEntries(APP.map((f) => [f, `${pristine}/${f}`]));
    loadScripts(env, pristine, { override: { ...originals, ...override } });
    for (const spec of specs) env.runFile(`${dir}/${spec}`);
    await jasmine.run(2000);
  } finally {
    env.window.close();
  }
  return { failures, count };
}

async function passesOriginal(dir) {
  const { failures, count } = await runSpecs(dir);
  assert(!failures.length, failures[0]);
  return count;
}

async function kills(dir, file) {
  await passesOriginal(dir);
  const { failures } = await runSpecs(dir, { [file]: mutant(file.split('/').pop()) });
  assert(failures.length, `specs still pass with a broken ${file}`);
  return failures[0];
}

report({
  'specs pass against the original code': async (dir) => `${await passesOriginal(dir)} specs`,
  'specs cover the service and the interceptor': async (dir) => {
    const text = files(dir, /\.spec\.js$/).map((f) => read(dir, f)).join('\n');
    assert(/inventoryService/.test(text) && /\$httpBackend/.test(text), 'no $httpBackend spec for inventoryService');
    const count = await passesOriginal(dir);
    assert(count >= 5, `only ${count} specs`);
  },
  'mutant detected: retry rule broken': (dir) => kills(dir, 'app/inventory.service.js'),
  'mutant detected: 401 handling broken': (dir) => kills(dir, 'app/auth.interceptor.js'),
  'app code is unchanged': (dir) => {
    for (const file of APP) assert(read(dir, file) === read(pristine, file), `${file} was edited`);
  },
});
