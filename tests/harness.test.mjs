// Proves that the example harness accepts good blocks and detects bad ones.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runExample } from './harness.mjs';

const good = {
  'module, component and passing spec': `
    angular.module('app', ['ngRoute'])
      .factory('greeter', ['$q', function ($q) { return { hi: function (n) { return $q.resolve('hi ' + n); } }; }])
      .component('hello', { template: '<b>{{$ctrl.text}}</b>', controller: ['greeter', function (greeter) {
        var ctrl = this;
        greeter.hi('a').then(function (text) { ctrl.text = text; });
      }] });
    describe('hello', function () {
      var el;
      beforeEach(module('app'));
      beforeEach(inject(function ($compile, $rootScope) {
        el = $compile('<hello></hello>')($rootScope);
        $rootScope.$digest();
      }));
      it('renders', function () {
        expect(el.text()).toBe('hi a');
      });
      it('spies', inject(function (greeter) {
        spyOn(greeter, 'hi').and.callThrough();
        greeter.hi('b');
        expect(greeter.hi).toHaveBeenCalledWith(jasmine.any(String));
        var api = jasmine.createSpyObj('api', ['get']);
        api.get.and.returnValue({ a: 1, b: 2 });
        expect(api.get()).toEqual(jasmine.objectContaining({ a: 1 }));
        expect(api.get).not.toHaveBeenCalledTimes(2);
      }));
    });`,
  'async spec with done': `
    it('waits', function (done) { setTimeout(function () { expect(1).toBe(1); done(); }, 5); });`,
};

const bad = [
  ['syntax error', 'var = ;', /load:[\s\S]*SyntaxError/],
  ['throwing block', "throw new Error('boom');", /load:[\s\S]*boom/],
  ['unannotated factory', "angular.module('a', []).factory('f', function ($q) { return $q; });", /strictdi/],
  ['unannotated unused controller', "angular.module('a', []).controller('C', function ($scope) {});", /strictdi/],
  ['unannotated component controller', "angular.module('a', []).component('x', { controller: function ($element) {} });", /strictdi/],
  [
    'unannotated directive controller',
    "angular.module('a', []).directive('x', function () { return { controller: function ($scope) {} }; });",
    /strictdi/,
  ],
  [
    'unannotated provider $get',
    "angular.module('a', []).provider('p', function () { this.$get = function ($q) { return {}; }; });",
    /strictdi/,
  ],
  ['unannotated run block', "angular.module('a', []).run(function ($rootScope) {});", /strictdi/],
  ['unknown dependency', "angular.module('a', ['ui.router']);", /depends on "ui\.router"/],
  ['undefined module', "angular.module('nope').value('a', 1);", /nomod/],
  ['failing spec', "describe('s', function () { it('fails', function () { expect(1).toBe(2); }); });", /spec "s > fails"/],
  ['unmet spy expectation', "it('x', function () { expect(jasmine.createSpy('s')).toHaveBeenCalled(); });", /toHaveBeenCalled/],
  ['failing inject', "it('x', inject(function (missingService) {}));", /unpr/],
  ['unflushed rejection in digest', "it('x', inject(function ($q, $rootScope) { $q.reject('no'); $rootScope.$digest(); }));", /Possibly unhandled/],
  ['timer error', "setTimeout(function () { throw new Error('later'); }, 5);", /uncaught error:[\s\S]*later/],
  ['native rejection', "Promise.reject(new Error('rejected later'));", /unhandled rejection:[\s\S]*rejected later/],
  ['event listener error', "document.addEventListener('x', function () { throw new Error('listener'); }); document.dispatchEvent(new Event('x'));", /listener/],
  ['console.error', "console.error('logged');", /console\.error: logged/],
  ['spec that never calls done', "it('x', function (done) {});", /timed out/],
];

for (const [name, code] of Object.entries(good)) {
  test(`accepts: ${name}`, async () => {
    assert.deepEqual(await runExample(code), []);
  });
}

for (const [name, code, expected] of bad) {
  test(`detects: ${name}`, async () => {
    const failures = await runExample(code, { timeout: 100 });
    assert.match(failures.join('\n'), expected);
  });
}
