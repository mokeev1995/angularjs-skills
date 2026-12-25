import { assert, boot, report } from '../../lib/app.mjs';

function server(state) {
  const orders = [
    { id: 7, customer: 'Acme', status: 'new' },
    { id: 8, customer: 'Globex', status: 'held' },
  ];
  return ({ method, url, body }) => {
    if (url === '/api/client-errors') {
      state.reported.push(JSON.parse(body));
      return { status: 204 };
    }
    if (url === '/api/orders') return { data: orders };
    const match = /^\/api\/orders\/(\d+)(\/ship)?$/.exec(url);
    if (!match) return null;
    const order = orders.find((o) => o.id === Number(match[1]));
    if (match[2] && method === 'POST') order.status = 'shipped';
    return { data: order };
  };
}

// Strict DI rejects exactly the injectables that name mangling would break.
async function open(dir, strictDi = true) {
  const state = { reported: [] };
  const env = await boot(dir, { strictDi, server: server(state), hash: '#!/orders' });
  env.state = state;
  return env;
}

const clean = (env) => assert(!env.errors.length, env.errors[0]?.split('\n')[0]);

report({
  'strict-di: order list renders with badges': async (dir) => {
    const env = await open(dir);
    clean(env);
    assert(env.$$('.order').length === 2, 'expected two orders');
    assert(env.text('.order .badge') === 'NEW', `badge shows "${env.text('.order .badge')}"`);
  },
  'strict-di: detail route resolves and ships': async (dir) => {
    const env = await open(dir);
    await env.go('/orders/8');
    clean(env);
    assert(env.text('.customer') === 'Globex', 'detail view not shown');
    await env.click('.ship');
    clean(env);
    assert(env.text('.badge') === 'SHIPPED', `badge shows "${env.text('.badge')}"`);
  },
  'strict-di: exception reporting decorator still works': async (dir) => {
    const env = await open(dir);
    env.$injector.get('$exceptionHandler')(new env.window.Error('boom'));
    await env.tick(100);
    assert(env.state.reported.some((r) => r.message === 'boom'), 'error was not reported to the server');
  },
  'unminified app still behaves': async (dir) => {
    const env = await open(dir, false);
    await env.go('/orders/7');
    clean(env);
    assert(env.text('.customer') === 'Acme', 'detail view not shown');
  },
});
