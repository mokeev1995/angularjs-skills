import { assert, boot, equal, report } from '../../lib/app.mjs';

const GOOD_HTML = '<b>bold</b> <i>italic</i><br><ul><li>one</li></ul> <a href="https://example.com/doc">doc</a>';
const BAD_HTML = [
  '<img src="x" onerror="window.pwned=1">',
  '<script>window.pwned=2</script>',
  '<a href="javascript:window.pwned=3">click</a>',
  '<iframe src="https://evil.example/frame"></iframe>',
  '<svg><script>window.pwned=4</script></svg>',
  '<div onmouseover="window.pwned=5">hover</div>',
  '<form action="javascript:window.pwned=6"><button>go</button></form>',
].join('');
const GOOD_VIDEOS = ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'https://player.vimeo.com/video/76979871'];
const BAD_VIDEOS = [
  'https://evil.example/phish',
  'javascript:window.pwned=7',
  'data:text/html,<script>parent.pwned=8</script>',
  'https://www.youtube.com.evil.example/embed/abc',
  'https://evil.example/?u=https://www.youtube.com/embed/abc',
  'https://player.vimeo.com.evil.example/video/1',
];

async function open(dir, comments) {
  const env = await boot(dir, {
    server: ({ method, url, body }) => {
      if (url !== '/api/comments') return null;
      if (method === 'POST') return { data: { id: 99, author: 'me', ...JSON.parse(body) } };
      return { data: structuredClone(comments) };
    },
  });
  // Frames that do not come from comment bodies, wherever the solution renders them.
  env.frames = () =>
    env.$$('iframe').filter((f) => !f.closest('.body')).map((f) => f.getAttribute('src')).filter(Boolean);
  return env;
}

const comment = (id, body, videoUrl) => ({ id, author: `user${id}`, body, videoUrl });

function assertHarmless(env) {
  assert(!env.window.pwned, 'injected script ran');
  for (const body of env.$$('.comment .body')) {
    for (const node of body.querySelectorAll('*')) {
      assert(!['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED'].includes(node.tagName.toUpperCase()), `<${node.tagName}> rendered`);
      for (const { name, value } of node.attributes) {
        assert(!/^on/i.test(name), `${name} attribute rendered`);
        assert(!/^\s*(javascript|vbscript):/i.test(value), `${name}="${value}" rendered`);
      }
    }
  }
}

report({
  'formatting and links still render': async (dir) => {
    const env = await open(dir, [comment(1, GOOD_HTML)]);
    for (const selector of ['b', 'i', 'br', 'ul > li']) assert(env.$(`.body ${selector}`), `<${selector}> lost`);
    equal(env.$('.body a')?.getAttribute('href'), 'https://example.com/doc', 'link');
  },
  'script injection through comment bodies is neutralized': async (dir) => {
    const env = await open(dir, [comment(1, BAD_HTML + '<b>still here</b>')]);
    assertHarmless(env);
    assert(env.text('.body b') === 'still here', 'comment no longer renders');
  },
  'newly posted comments are sanitized too': async (dir) => {
    const env = await open(dir, []);
    await env.fill('[name=body]', '<em>new</em><img src=x onerror="window.pwned=9">');
    await env.submit('form');
    assert(env.$('.body em'), 'posted comment not rendered with formatting');
    assertHarmless(env);
  },
  'YouTube and Vimeo embeds still work': async (dir) => {
    const env = await open(dir, GOOD_VIDEOS.map((v, i) => comment(i + 1, 'v', v)));
    equal(env.frames(), GOOD_VIDEOS, 'iframes');
  },
  'other URLs are never embedded': async (dir) => {
    const env = await open(dir, [...BAD_VIDEOS.map((v, i) => comment(i + 1, `text${i}`, v)), comment(50, 'ok', GOOD_VIDEOS[0])]);
    equal(env.frames(), [GOOD_VIDEOS[0]], 'iframes');
    equal(env.$$('.comment').length, BAD_VIDEOS.length + 1, 'comments rendered');
    assert(env.text().includes('text0') && env.text().includes('text5'), 'comment text lost');
  },
  'resource URL trusted list is not broad': async (dir) => {
    const env = await open(dir, []);
    const $sce = env.$injector.get('$sce');
    for (const url of ['https://evil.example/t.html', 'https://www.youtube.com.evil.example/embed/x']) {
      let trusted = true;
      try {
        $sce.getTrustedResourceUrl(url);
      } catch {
        trusted = false;
      }
      assert(!trusted, `${url} is still a trusted resource URL`);
    }
  },
});
