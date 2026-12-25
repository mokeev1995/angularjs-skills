import { assert, boot, equal, report } from '../../lib/app.mjs';

async function open(dir) {
  let loads = 0;
  const env = await boot(dir, {
    server: ({ url }) => {
      if (url !== '/api/appointments') return null;
      loads++;
      const data = [
        { id: 2, patient: 'Berta', day: '2026-03-02' },
        { id: 1, patient: 'Anna', day: '2026-03-01' },
        { id: 3, patient: 'Carl', day: '2026-03-01' },
      ];
      if (loads > 1) data.push({ id: 4, patient: 'Dora', day: '2026-03-05' });
      return { data };
    },
  });
  env.agenda = () =>
    env.$$('.day-group').map((g) => [
      g.querySelector('.day-title').textContent.trim(),
      [...g.querySelectorAll('.patient')].map((p) => p.textContent.trim()).sort(),
    ]);
  env.clean = () => assert(!env.errors.length, env.errors[0]?.split('\n')[0]);
  return env;
}

const INITIAL = [['2026-03-01', ['Anna', 'Carl']], ['2026-03-02', ['Berta']]];

report({
  'groups render in day order without digest errors': async (dir) => {
    const env = await open(dir);
    equal(env.agenda(), INITIAL, 'agenda');
    env.clean();
  },
  'repeated digests keep the same DOM nodes': async (dir) => {
    const env = await open(dir);
    const nodes = env.$$('.day-group, .appointment');
    for (let i = 0; i < 3; i++) env.$injector.get('$rootScope').$apply();
    await env.tick(100);
    assert(env.$$('.day-group, .appointment').every((n, i) => n === nodes[i]), 'list was rebuilt');
    env.clean();
  },
  'adding through the form updates groups': async (dir) => {
    const env = await open(dir);
    await env.fill('form.add [name=patient]', 'Emil');
    await env.fill('form.add [name=day]', '2026-03-02');
    await env.submit('form.add');
    equal(env.agenda()[1], ['2026-03-02', ['Berta', 'Emil']], 'second day');
    env.clean();
  },
  'postponing moves an appointment to another group': async (dir) => {
    const env = await open(dir);
    const row = env.$$('.appointment').find((n) => n.textContent.includes('Berta'));
    await env.click(row.querySelector('.postpone'));
    equal(env.agenda(), [INITIAL[0], ['2026-03-03', ['Berta']]], 'agenda');
    env.clean();
  },
  'reload replaces the list': async (dir) => {
    const env = await open(dir);
    await env.click('.reload');
    equal(env.agenda(), [...INITIAL, ['2026-03-05', ['Dora']]], 'agenda');
    env.clean();
  },
});
