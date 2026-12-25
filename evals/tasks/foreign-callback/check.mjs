import { fileURLToPath } from 'node:url';
import { assert, boot, equal, read, report } from '../../lib/app.mjs';

async function open(dir) {
  const env = await boot(dir);
  env.ask = async (pair) => {
    await env.fill('[name=pair]', pair);
    await env.click('.get');
    await env.tick(400);
  };
  env.clean = () => assert(!env.errors.length, env.errors[0]?.split('\n')[0]);
  return env;
}

report({
  'status reaches the view': async (dir) => {
    const env = await open(dir);
    await env.tick(1000);
    equal(env.text('.status'), 'online', 'status');
    env.clean();
  },
  'asynchronous quote appears without further clicks': async (dir) => {
    const env = await open(dir);
    await env.ask('EURUSD');
    equal(env.text('.rate'), '1.0842', 'rate');
    env.clean();
  },
  'cached quote appears with no $digest in progress error': async (dir) => {
    const env = await open(dir);
    await env.ask('EURUSD');
    await env.ask('GBPUSD');
    await env.ask('EURUSD');
    equal(env.text('.rate'), '1.0842', 'rate');
    env.clean();
  },
  'vendor errors appear': async (dir) => {
    const env = await open(dir);
    await env.ask('XXXYYY');
    equal(env.text('.error'), 'Unknown pair XXXYYY', 'error');
    env.clean();
  },
  'vendor file is unchanged': (dir) => {
    const original = fileURLToPath(new URL('./workspace', import.meta.url));
    assert(read(dir, 'vendor/rates-client.js') === read(original, 'vendor/rates-client.js'), 'vendor/rates-client.js was edited');
  },
});
