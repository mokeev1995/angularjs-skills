import { assert, boot, equal, report } from '../../lib/app.mjs';

async function open(dir) {
  const state = { title: 'Printer on fire' };
  const env = await boot(dir, {
    hash: '#!/tickets',
    server: ({ method, url }) => {
      if (url === '/api/tickets') return { data: [{ id: 1, title: state.title }] };
      if (url === '/api/layout' && method === 'POST') return { status: 204 };
      return null;
    },
  });
  env.state = state;
  env.count = async (url, action) => {
    const before = env.requests.filter((r) => r.url === url).length;
    await action();
    await env.tick(200);
    return env.requests.filter((r) => r.url === url).length - before;
  };
  env.roundTrips = async () => {
    for (let i = 0; i < 4; i++) {
      await env.go('/about');
      await env.go('/tickets');
    }
  };
  env.push = () => env.$injector.get('$rootScope').$apply((scope) => scope.$broadcast('ticket:updated'));
  env.resize = (width) => {
    env.window.innerWidth = width;
    env.window.dispatchEvent(new env.window.Event('resize'));
  };
  env.clean = () => assert(!env.errors.length, env.errors[0]?.split('\n')[0]);
  return env;
}

report({
  'push causes one request after navigating, and updates the view': async (dir) => {
    const env = await open(dir);
    await env.roundTrips();
    env.state.title = 'Fire extinguished';
    equal(await env.count('/api/tickets', env.push), 1, 'requests per push');
    equal(env.text('.tickets'), 'Fire extinguished', 'view');
    env.clean();
  },
  'auto refresh runs once per period after navigating': async (dir) => {
    const env = await open(dir);
    await env.roundTrips();
    equal(await env.count('/api/tickets', () => env.tick(60000)), 2, 'requests per two periods');
  },
  'resize is handled once and still updates the view': async (dir) => {
    const env = await open(dir);
    await env.roundTrips();
    equal(await env.count('/api/layout', () => env.resize(500)), 1, 'layout requests per resize');
    assert(env.$('.tickets.compact'), 'compact class not applied');
    env.clean();
  },
  'nothing keeps running after leaving the tickets page': async (dir) => {
    const env = await open(dir);
    await env.go('/about');
    equal(await env.count('/api/tickets', async () => { env.push(); await env.tick(90000); }), 0, 'ticket requests');
    equal(await env.count('/api/layout', () => env.resize(500)), 0, 'layout requests');
    env.clean();
  },
  'unrelated resize listener in the header survives': async (dir) => {
    const env = await open(dir);
    await env.roundTrips();
    await env.go('/about');
    env.resize(640);
    await env.tick(100);
    equal(env.text('.screen'), '640', 'header width');
    env.clean();
  },
});
