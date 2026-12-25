// Applies the source patch from vulnerability-mitigations.md to the npm package and checks its effect.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { parseMarkdown } from '../scripts/lib/markdown.mjs';

const doc = new URL('../skills/angularjs-developer/references/vulnerability-mitigations.md', import.meta.url);
const original = readFileSync(createRequire(import.meta.url).resolve('angular/angular.js'), 'utf8');

function applyPatch(source) {
  const diff = parseMarkdown(readFileSync(doc, 'utf8')).blocks.find((b) => b.lang === 'diff').code;
  const hunks = [...diff.matchAll(/^-(.*)\n((?:\+.*(?:\n|$))+)/gm)];
  assert.equal(hunks.length, 6);
  for (const [, before, added] of hunks) {
    assert.equal(source.split(before).length, 2, `must occur exactly once: ${before}`);
    source = source.replace(before, () => added.trimEnd().split('\n').map((l) => l.slice(1)).join('\n'));
  }
  return source;
}

function probe(source) {
  const { window } = new JSDOM('', { runScripts: 'outside-only', url: 'http://localhost/' });
  window.eval(source);
  const result = window.eval(`(function () {
    var out = {};
    angular.module('app', []).config(['$compileProvider', '$sceDelegateProvider', function (c, s) {
      c.imgSrcSanitizationTrustedUrlList(/^https:\\/\\/cdn\\.test\\//);
      s.trustedResourceUrlList([/https:\\/\\/a\\.test\\/.*|https:\\/\\/b\\.test\\/.*/]);
    }]);
    angular.injector(['ng', 'app']).invoke(['$compile', '$rootScope', '$sce', function ($compile, scope, $sce) {
      function attr(html, name, url) {
        scope.url = url;
        var el = $compile('<div>' + html + '</div>')(scope);
        scope.$digest();
        return el[0].querySelector('img, source, image').getAttribute(name);
      }
      var source = '<picture><source ng-srcset="{{url}}"></picture>';
      var image = '<svg><image ng-href="{{url}}"></image></svg>';
      out.source = attr(source, 'srcset', 'https://evil.test/a');
      out.sourceOk = attr(source, 'srcset', 'https://cdn.test/a 2x');
      out.image = attr(image, 'href', 'https://evil.test/a');
      out.imageOk = attr(image, 'href', 'https://cdn.test/a');
      out.longSrcset = attr('<img ng-srcset="{{url}}">', 'srcset', 'https://cdn.test/' + 'a'.repeat(3000));
      try { $sce.getTrustedResourceUrl('https://evil.test/?https://b.test/x'); out.sce = 'allowed'; }
      catch (e) { out.sce = 'blocked'; }
      out.sceOk = $sce.getTrustedResourceUrl('https://a.test/x');
      function urlValid(value) {
        scope.link = value;
        $compile('<form name="f"><input type="url" name="u" ng-model="link"></form>')(scope);
        scope.$digest();
        return scope.f.u.$valid;
      }
      out.url = [urlValid('https://a.test/'), urlValid('https://a.test/' + 'a'.repeat(3000)), urlValid('no')].join();
      out.copy = [/a\\/b/gi, /x/].map(function (re) { return String(angular.copy(re)); }).join();
    }]);
    return JSON.stringify(out);
  })()`);
  window.close();
  return JSON.parse(result);
}

const allowed = {
  sourceOk: 'https://cdn.test/a 2x', imageOk: 'https://cdn.test/a', sceOk: 'https://a.test/x', copy: '/a\\/b/gi,/x/',
};

test('unpatched 1.8.3 shows the documented behavior', () => {
  const { longSrcset, ...rest } = probe(original);
  assert.equal(longSrcset.length, 3017);
  assert.deepEqual(rest, {
    ...allowed, source: 'https://evil.test/a', image: 'https://evil.test/a', sce: 'allowed', url: 'true,true,false',
  });
});

test('the documented patch closes the gaps and keeps allowed values', () => {
  assert.deepEqual(probe(applyPatch(original)), {
    ...allowed, source: 'unsafe:https://evil.test/a', image: 'unsafe:https://evil.test/a', longSrcset: '',
    sce: 'blocked', url: 'true,false,false',
  });
});
