import { assert, boot, equal, files, read, report } from '../../lib/app.mjs';

async function open(dir) {
  const saved = [];
  let book = { id: 12, title: 'Dune', rating: 4, tags: ['scifi', 'classic'] };
  const env = await boot(dir, {
    server: ({ method, url, body }) => {
      if (url !== '/api/books/12') return null;
      if (method === 'PUT') {
        book = JSON.parse(body);
        saved.push(book);
      }
      return { data: book };
    },
  });
  env.saved = saved;
  env.clean = () => assert(!env.errors.length, env.errors[0]?.split('\n')[0]);
  return env;
}

// A host page that records emitted lists and does not feed them back by itself.
async function host(env) {
  const $injector = env.$injector;
  const scope = $injector.get('$rootScope').$new();
  scope.list = ['a', 'b'];
  scope.emitted = [];
  scope.changed = (tags) => scope.emitted.push(tags);
  const element = $injector.get('$compile')('<book-tags tags="list" on-change="changed(tags)"></book-tags>')(scope);
  env.window.document.body.appendChild(element[0]);
  scope.$apply();
  await env.tick(100);
  return { scope, root: element[0] };
}

const label = (node) => (node.value && node.tagName === 'INPUT' ? node.value : node.textContent).trim();
const buttons = (root) => [...root.querySelectorAll('button, input[type=button], input[type=submit], a[ng-click]')];
const isAdd = (node) => /add/i.test(label(node));
const removers = (root) => buttons(root).filter((b) => !isAdd(b));
const shows = (root, tag) => new RegExp(`(^|[^\\w-])${tag}($|[^\\w-])`).test(root.textContent.replace(/remove|add/gi, ' '));

async function type(env, root, value) {
  const input = root.querySelector('input:not([type=button]):not([type=submit])');
  assert(input, 'no text box in book-tags');
  await env.fill(input, value);
  const add = buttons(root).find(isAdd);
  assert(add, 'no Add button in book-tags');
  await env.click(add);
}

report({
  'renders the tags it is given': async (dir) => {
    const env = await open(dir);
    const { root } = await host(env);
    assert(shows(root, 'a') && shows(root, 'b'), `tags not listed: ${root.textContent}`);
    equal(removers(root).length, 2, 'remove buttons');
    env.clean();
  },
  'add emits a new array and leaves the input untouched': async (dir) => {
    const env = await open(dir);
    const { scope, root } = await host(env);
    const original = scope.list;
    await type(env, root, '  c ');
    equal(scope.emitted.at(-1), ['a', 'b', 'c'], 'emitted');
    assert(scope.list === original && scope.emitted.at(-1) !== original, 'emitted the input array');
    equal([...original], ['a', 'b'], 'input array');
    env.clean();
  },
  'remove emits a new array and leaves the input untouched': async (dir) => {
    const env = await open(dir);
    const { scope, root } = await host(env);
    await env.click(removers(root)[0]);
    equal(scope.emitted.at(-1), ['b'], 'emitted');
    equal([...scope.list], ['a', 'b'], 'input array');
    env.clean();
  },
  'ignores blank and duplicate tags': async (dir) => {
    const env = await open(dir);
    const { scope, root } = await host(env);
    for (const value of ['   ', 'a', ' b ']) await type(env, root, value);
    assert(scope.emitted.every((tags) => tags.join() === 'a,b'), `emitted ${JSON.stringify(scope.emitted)}`);
    env.clean();
  },
  'follows a new list from the parent': async (dir) => {
    const env = await open(dir);
    const { scope, root } = await host(env);
    scope.$apply(() => { scope.list = ['z']; });
    await env.tick(50);
    assert(shows(root, 'z') && !shows(root, 'b'), `view shows: ${root.textContent}`);
    env.clean();
  },
  'book page shows tags and saves changes': async (dir) => {
    const env = await open(dir);
    const root = env.$('book-page book-tags');
    assert(root, 'book-page does not use book-tags');
    await type(env, root, 'desert');
    equal(env.saved.at(-1)?.tags, ['scifi', 'classic', 'desert'], 'saved tags');
    equal(env.saved.at(-1)?.title, 'Dune', 'saved title');
    await env.click(removers(env.$('book-page book-tags'))[0]);
    equal(env.saved.at(-1)?.tags, ['classic', 'desert'], 'saved tags after remove');
    env.clean();
  },
  'ES5 and no API newer than 1.5.8 or Angular 2+ syntax': (dir) => {
    const banned = [
      [/=>|^\s*(const|let|class|import|export)\s|`/m, 'ES2015+ syntax'],
      [/\*ng[A-Z]|\(click\)=|\[\(?ng[A-Z]\w*\)?\]=|@(Component|Input|Output)\b/, 'Angular 2+ syntax'],
      [/\bng-ref\b|\bng-on-|\$suspend\b|preAssignBindingsEnabled|\$inherit\b/, 'API newer than 1.5.8'],
    ];
    for (const file of files(dir, /\.(js|html)$/).filter((f) => !/^(vendor|test)\/|spec\.js$/.test(f))) {
      const source = read(dir, file).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      for (const [pattern, what] of banned) assert(!pattern.test(source), `${what} in ${file}`);
    }
  },
});
