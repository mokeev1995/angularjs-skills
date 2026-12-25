// Runs one example block in a fresh jsdom window with AngularJS 1.8.3 and ngMock.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { inspect } from 'node:util';
import vm from 'node:vm';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createJasmine } from './jasmine-lite.mjs';

const require = createRequire(import.meta.url);
const OFFICIAL = ['animate', 'aria', 'cookies', 'message-format', 'messages', 'resource', 'route', 'sanitize', 'touch'];
const load = (name) => {
  const filename = require.resolve(`${name}/${name}.js`);
  return new vm.Script(readFileSync(filename, 'utf8'), { filename });
};
const angularScript = load('angular');
const moduleScripts = OFFICIAL.map((m) => load(`angular-${m}`));
const mocksScript = load('angular-mocks');
const PROVIDED = new Set([
  'ng', 'ngAnimate', 'ngAria', 'ngCookies', 'ngMessageFormat', 'ngMessages', 'ngResource', 'ngRoute',
  'ngSanitize', 'ngTouch', 'ngMock', 'ngMockE2E', 'ngAnimateMock',
]);

const describeError = (e) => {
  if (typeof e === 'string') return e;
  return e && e.stack ? String(e.stack).split('\n').slice(0, 6).join('\n') : inspect(e);
};

/** Returns a list of failure messages; empty means the block passed. */
export async function runExample(code, { filename = 'example.js', lineOffset = 0, settle = 50, timeout = 2000 } = {}) {
  const failures = [];
  const fail = (where, error) => failures.push(`${where}: ${describeError(error)}`);

  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => {
    if (e.type === 'unhandled-exception') fail('uncaught error', e.cause ?? e);
  });
  virtualConsole.on('error', (...args) => fail('console.error', args.map(String).join(' ')));
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', {
    url: 'http://localhost/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole,
  });
  const { window } = dom;
  const context = dom.getInternalVMContext();

  // Rejected native promises surface on the Node process, not on the window.
  const previous = process.listeners('unhandledRejection');
  process.removeAllListeners('unhandledRejection');
  process.on('unhandledRejection', (reason) => fail('unhandled rejection', reason));

  try {
    angularScript.runInContext(context);
    for (const script of moduleScripts) script.runInContext(context);
    // angular-mocks publishes `module` and `inject` only if jasmine or mocha exists.
    const jasmine = createJasmine(window, fail);
    mocksScript.runInContext(context);

    const { angular } = window;
    const registered = new Map();
    const angularModule = angular.module;
    angular.module = function (name, requires) {
      const instance = angularModule.apply(this, arguments);
      if (requires) registered.set(name, instance);
      return instance;
    };

    try {
      new vm.Script(code, { filename, lineOffset }).runInContext(context, { timeout: 10000 });
    } catch (e) {
      fail('load', e);
      return failures;
    }
    await jasmine.run(timeout);
    for (const [name, instance] of registered) {
      try {
        checkModule(window, name, instance, registered);
      } catch (e) {
        fail(`module "${name}"`, e);
      }
    }
    // Let document ready handlers, timers and rejections run.
    await new Promise((done) => setTimeout(done, settle));
  } finally {
    window.close();
    process.removeAllListeners('unhandledRejection');
    for (const listener of previous) process.on('unhandledRejection', listener);
  }
  return failures;
}

function checkModule(window, name, instance, registered) {
  const { angular } = window;
  const modules = new Map();
  (function visit(current) {
    if (modules.has(current.name)) return;
    modules.set(current.name, current);
    for (const dep of current.requires) {
      if (registered.has(dep)) visit(registered.get(dep));
      else if (!PROVIDED.has(dep)) {
        throw new Error(
          `module "${current.name}" depends on "${dep}", which is neither registered in this block nor an official AngularJS module. ` +
            'Examples must be self-contained.',
        );
      }
    }
  })(instance);

  const annotated = (fn, label) => {
    if (typeof fn === 'function' || Array.isArray(fn)) angular.injector.$$annotate(fn, true, label);
  };
  const providers = [];
  const directives = [];
  for (const module of modules.values()) {
    for (const [provider, method, args] of [...module._invokeQueue, ...module._configBlocks]) {
      if (provider === '$injector') {
        annotated(args[0], 'config block');
        continue;
      }
      if (method === 'value' || method === 'constant') continue;
      const entries = typeof args[0] === 'string' ? [[args[0], args[1]]] : Object.entries(args[0]);
      for (const [key, value] of entries) {
        const label = `${method} ${key}`;
        if (method === 'component') {
          directives.push(key);
          annotated(value.controller, `${label} controller`);
          annotated(value.template, `${label} template`);
          annotated(value.templateUrl, `${label} templateUrl`);
        } else if (method === 'provider') {
          providers.push(key);
          annotated(value, label);
          annotated(value.$get, `${label} $get`);
        } else {
          if (method === 'directive') directives.push(key);
          annotated(value, label);
        }
      }
    }
    for (const block of module._runBlocks) annotated(block, 'run block');
  }

  const probe = [
    '$injector',
    function ($injector) {
      for (const key of providers) annotated($injector.get(`${key}Provider`).$get, `provider ${key} $get`);
    },
  ];
  const injector = angular.injector(['ng', 'ngMock', name, probe], true);
  // Directive factories are lazy, and their controllers are known only afterwards.
  for (const key of new Set(directives)) {
    for (const definition of injector.get(`${key}Directive`)) {
      annotated(definition.controller, `directive ${key} controller`);
    }
  }
}
