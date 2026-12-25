// The subset of Jasmine that the examples use, installed as globals on a jsdom window.
import { inspect } from 'node:util';

const ASYMMETRIC = Symbol('asymmetric');
const tag = (v) => Object.prototype.toString.call(v).slice(8, -1);
const show = (v) => inspect(v, { depth: 3, breakLength: Infinity });

function equals(a, b) {
  if (b?.[ASYMMETRIC]) return b.matches(a);
  if (a?.[ASYMMETRIC]) return a.matches(b);
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (tag(a) !== tag(b)) return false;
  if (a.nodeType && b.nodeType) return a.isEqualNode(b);
  if (tag(a) === 'Date') return Object.is(a.getTime(), b.getTime());
  if (tag(a) === 'RegExp' || tag(a) === 'Error') return String(a) === String(b);
  if (tag(a) === 'Map' || tag(a) === 'Set') return a.size === b.size && equals([...a], [...b]);
  if (Array.isArray(a) && a.length !== b.length) return false;
  // Like Jasmine, a missing property equals an undefined one.
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => equals(a[k], b[k]));
}

const asymmetric = (description, matches) => ({
  [ASYMMETRIC]: true,
  matches,
  [inspect.custom]: () => description,
});

const contains = (actual, item) =>
  typeof actual === 'string' ? actual.includes(item) : Array.from(actual ?? []).some((x) => equals(x, item));

const messageMatches = (error, expected) => {
  if (expected === undefined) return true;
  const message = error?.message ?? String(error);
  return tag(expected) === 'RegExp' ? expected.test(message) : message === expected;
};

function thrown(fn) {
  try {
    fn();
  } catch (error) {
    return { error };
  }
  return null;
}

const calls = (spy) => {
  if (!spy?.calls) throw new Error(`expected a spy, got ${show(spy)}`);
  return spy.calls.allArgs();
};

const MATCHERS = {
  toBe: (a, b) => a === b || Object.is(a, b),
  toEqual: (a, b) => equals(a, b),
  toBeDefined: (a) => a !== undefined,
  toBeUndefined: (a) => a === undefined,
  toBeNull: (a) => a === null,
  toBeNaN: (a) => Number.isNaN(a),
  toBeTrue: (a) => a === true,
  toBeFalse: (a) => a === false,
  toBeTruthy: (a) => !!a,
  toBeFalsy: (a) => !a,
  toContain: (a, item) => contains(a, item),
  toMatch: (a, re) => new RegExp(re).test(a),
  toBeGreaterThan: (a, b) => a > b,
  toBeLessThan: (a, b) => a < b,
  toBeGreaterThanOrEqual: (a, b) => a >= b,
  toBeLessThanOrEqual: (a, b) => a <= b,
  toBeCloseTo: (a, b, precision = 2) => Math.abs(a - b) < 10 ** -precision / 2,
  toBeInstanceOf: (a, ctor) => a instanceof ctor,
  toHaveSize: (a, n) => (a?.length ?? a?.size ?? Object.keys(a).length) === n,
  toThrow(fn, ...expected) {
    const result = thrown(fn);
    return !!result && (!expected.length || equals(result.error, expected[0]));
  },
  toThrowError(fn, type, message) {
    const result = thrown(fn);
    if (!result || tag(result.error) !== 'Error') return false;
    if (typeof type !== 'function') return messageMatches(result.error, type);
    return result.error instanceof type && messageMatches(result.error, message);
  },
  toHaveBeenCalled: (spy) => calls(spy).length > 0,
  toHaveBeenCalledTimes: (spy, n) => calls(spy).length === n,
  toHaveBeenCalledWith: (spy, ...args) => calls(spy).some((c) => equals(c, args)),
  toHaveBeenCalledOnceWith: (spy, ...args) => calls(spy).length === 1 && equals(calls(spy)[0], args),
};

function createSpy(name = 'spy', original) {
  let behavior = () => undefined;
  const records = [];
  const spy = function (...args) {
    records.push({ object: this, args });
    return behavior.apply(this, args);
  };
  const set = (fn) => {
    behavior = fn;
    return spy;
  };
  spy.and = {
    returnValue: (value) => set(() => value),
    returnValues: (...values) => set(() => values.shift()),
    callFake: (fn) => set(fn),
    callThrough: () =>
      set(function (...args) {
        return original?.apply(this, args);
      }),
    throwError: (error) =>
      set(() => {
        throw typeof error === 'string' ? new Error(error) : error;
      }),
    stub: () => set(() => undefined),
  };
  spy.calls = {
    any: () => records.length > 0,
    count: () => records.length,
    argsFor: (i) => records[i]?.args ?? [],
    allArgs: () => records.map((r) => r.args),
    all: () => records.slice(),
    first: () => records[0],
    mostRecent: () => records.at(-1),
    reset: () => records.splice(0),
  };
  Object.defineProperty(spy, inspect.custom, { value: () => `spy ${name}` });
  return spy;
}

export function createJasmine(window, fail) {
  const suite = (name, skip) => ({ name, skip, before: [], after: [], children: [] });
  const root = suite('', false);
  let current = root;
  let spec = null; // the running spec
  const restores = [];

  const describe = (skip) => (name, body) => {
    const parent = current;
    current = suite(name, skip || parent.skip);
    parent.children.push(current);
    try {
      body.call({});
    } finally {
      current = parent;
    }
  };
  const it = (skip) => (name, body) => {
    current.children.push({ name, skip: skip || current.skip || !body, body });
  };

  const report = (message) => {
    const error = new window.Error(message);
    if (spec) spec.errors.push(error);
    else fail('expectation outside a spec', error);
  };
  const expectation = (actual, negate) => {
    const result = {};
    for (const [name, matcher] of Object.entries(MATCHERS)) {
      result[name] = (...args) => {
        if (matcher(actual, ...args) === negate) {
          const subject = actual?.calls ? `${show(actual)} with calls ${show(actual.calls.allArgs())}` : show(actual);
          report(`Expected ${subject}${negate ? ' not' : ''} ${name} ${args.map(show).join(', ')}`);
        }
      };
    }
    return result;
  };

  const spyOn = (object, method) => {
    const original = object?.[method];
    if (typeof original !== 'function') throw new Error(`spyOn: ${String(method)} is not a function`);
    const spy = createSpy(method, original);
    const own = Object.hasOwn(object, method);
    object[method] = spy;
    restores.push(() => {
      if (own) object[method] = original;
      else delete object[method];
    });
    return spy;
  };

  const jasmine = {
    createSpy,
    createSpyObj(name, methods, properties) {
      if (typeof name !== 'string') [methods, properties, name] = [name, methods, 'spyObj'];
      const object = {};
      if (Array.isArray(methods)) {
        for (const m of methods) object[m] = createSpy(`${name}.${m}`);
      } else {
        for (const [m, value] of Object.entries(methods)) object[m] = createSpy(`${name}.${m}`).and.returnValue(value);
      }
      if (Array.isArray(properties)) for (const p of properties) object[p] = undefined;
      else Object.assign(object, properties);
      return object;
    },
    any: (ctor) => {
      const primitive = { Number: 'number', String: 'string', Boolean: 'boolean', Function: 'function' }[ctor.name];
      return asymmetric(`any(${ctor.name})`, (v) =>
        primitive ? typeof v === primitive : ctor.name === 'Object' ? v !== null && typeof v === 'object' : tag(v) === ctor.name || v instanceof ctor,
      );
    },
    anything: () => asymmetric('anything()', (v) => v !== null && v !== undefined),
    objectContaining: (expected) =>
      asymmetric(`objectContaining(${show(expected)})`, (v) =>
        Object.keys(expected).every((k) => v != null && equals(v[k], expected[k])),
      ),
    arrayContaining: (expected) =>
      asymmetric(`arrayContaining(${show(expected)})`, (v) => expected.every((e) => contains(v, e))),
    stringMatching: (re) => asymmetric(`stringMatching(${re})`, (v) => new RegExp(re).test(v)),
  };

  Object.assign(window, {
    jasmine,
    describe: describe(false),
    fdescribe: describe(false),
    xdescribe: describe(true),
    it: it(false),
    fit: it(false),
    xit: it(true),
    beforeEach: (fn) => current.before.push(fn),
    afterEach: (fn) => current.after.push(fn),
    expect: (actual) => Object.assign(expectation(actual, false), { not: expectation(actual, true) }),
    spyOn,
    fail: (reason) => report(`Failed: ${reason}`),
  });

  // Calls a hook or spec body, supporting `done` callbacks and returned promises.
  function call(fn, self, timeout) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timed out after ${timeout} ms`)), timeout);
      const finish = (error) => {
        clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      };
      try {
        if (fn.length) {
          const done = (error) => finish(error instanceof Error || error instanceof window.Error ? error : null);
          done.fail = (reason) => finish(new Error(`done.fail: ${reason}`));
          fn.call(self, done);
        } else {
          const result = fn.call(self);
          if (typeof result?.then === 'function') result.then(() => finish(), (e) => finish(e ?? new Error('rejected')));
          else finish();
        }
      } catch (error) {
        finish(error);
      }
    });
  }

  async function runSpec(test, chain, timeout) {
    const self = {};
    spec = { errors: [] };
    const attempt = async (fn) => {
      try {
        await call(fn, self, timeout);
        return true;
      } catch (error) {
        spec.errors.push(error);
        return false;
      }
    };
    let ready = true;
    for (const fn of chain.flatMap((s) => s.before)) {
      ready = await attempt(fn);
      if (!ready) break;
    }
    if (ready) await attempt(test.body);
    // Reverse order, so that the ngMock cleanup registered first runs last.
    for (const fn of chain.flatMap((s) => s.after).reverse()) await attempt(fn);
    while (restores.length) restores.pop()();
    const name = [...chain.map((s) => s.name), test.name].filter(Boolean).join(' > ');
    for (const error of spec.errors) fail(`spec "${name}"`, error);
    spec = null;
  }

  async function runSuite(node, chain, timeout) {
    for (const child of node.children) {
      if (child.children) await runSuite(child, [...chain, child], timeout);
      else if (!child.skip) await runSpec(child, chain, timeout);
    }
  }

  return { run: (timeout) => runSuite(root, [root], timeout) };
}
