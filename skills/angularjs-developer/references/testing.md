# Testing with `ngMock`

Use this to write or fix unit tests for AngularJS code. Follow the project's runner and style.

## Setup

Keep `angular-mocks` at the exact version of `angular`. Load order: jQuery (only if the app uses it), `angular.js`, other modules, `angular-mocks.js`, application sources (module declarations first), specs.

```js
// karma.conf.js (fragment)
files: [
  'node_modules/angular/angular.js',
  'node_modules/angular-route/angular-route.js',
  'node_modules/angular-mocks/angular-mocks.js',
  'src/**/*.module.js',
  'src/**/*.js'
]
```

`angular-mocks` publishes `module` and `inject` only when `window.jasmine` or `window.mocha` exists **at load time**.

- Jest with its default runner defines neither, so even `angular.mock.module` is missing. Use `testEnvironment: 'jsdom'` (package `jest-environment-jsdom`) and this file in `setupFilesAfterEnv`. In `setupFiles` it fails, because `beforeEach` does not exist yet.

```js
// jest.setup.js
window.jasmine = window.jasmine || {};
require('angular');
require('angular-mocks');
```

- The empty `jasmine` object provides no spies: use `jest.fn()` in Jest specs.
- In CommonJS specs `module` is Node's variable: use `angular.mock.module` and `angular.mock.inject`.

## `module` and `inject`

```js
beforeEach(module('app', function ($provide) {
  $provide.value('Users', { get: jasmine.createSpy('get') }); // overrides the real one
}));
var users, $q;
beforeEach(inject(function (_Users_, _$q_) { users = _Users_; $q = _$q_; }));
```

- `module()` registers; the injector is created at the first `inject()`. Calling `module()` afterwards throws `Injector already created`.
- `_name_` injects `name`, so the outer variable can keep the real name.
- To mock a dependency, register it after the app module, as above. A provider is configured in a `module` function that asks for `FooProvider`.
- `module({ name: value })` is shorthand for `$provide.value`.
- `inject.strictDi()` before the first injection finds missing annotations.

## Controllers and services

```js
var scope = $rootScope.$new();
var ctrl = $controller('UserController', { $scope: scope, Users: usersMock });
```

A third object argument adds properties **after** the constructor has run (1.6+ by default; before it in 1.5 and earlier). Test a service by injecting it.

## Components

`$componentController(name, locals, bindings)` (1.5+) builds the controller without a template. Bindings are assigned after the constructor (1.6+ by default; before it in 1.5), so the constructor cannot read them. The official API page says the opposite; it is outdated. No lifecycle hook runs. Call `$onInit`, `$onChanges` and `$onDestroy` yourself.

```js
// @example testing-component-controller
angular.module('testingCmp', [])
  .component('userCard', {
    bindings: { user: '<', onPick: '&' },
    controller: function () {
      var vm = this;
      var seenInConstructor = vm.user;
      vm.$onInit = function () { vm.label = vm.user.name; vm.early = seenInConstructor; };
      vm.pick = function () { vm.onPick({ user: vm.user }); };
    },
    template: '<button ng-click="$ctrl.pick()">{{ $ctrl.label }}</button>'
  });
describe('userCard', function () {
  var user = { name: 'Ann' };
  beforeEach(module('testingCmp'));

  it('works as a class', inject(function ($componentController) {
    var onPick = jasmine.createSpy('onPick');
    var ctrl = $componentController('userCard', null, { user: user, onPick: onPick });
    expect(ctrl.label).toBeUndefined();
    ctrl.$onInit();
    expect(ctrl.label).toBe('Ann');
    expect(ctrl.early).toBeUndefined();
    ctrl.pick();
    expect(onPick).toHaveBeenCalledWith({ user: user });
  }));

  it('works through the DOM', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.user = user;
    scope.picked = jasmine.createSpy('picked');
    var element = $compile('<user-card user="user" on-pick="picked(user)"></user-card>')(scope);
    scope.$digest();
    element.find('button').triggerHandler('click');
    expect(element.text()).toBe('Ann');
    expect(scope.picked).toHaveBeenCalledWith(user);
  }));
});
```

## Directives and DOM

`$compile(html)(scope)`, then `scope.$digest()`. Query with `element.find` (tag names only without jQuery) or `element[0].querySelector`.

- `element.controller('myDirective')`, `element.isolateScope()` and `element.children().scope()` reach internals.
- Trigger input with `input.val('x').triggerHandler('change')`, or `ngModelController.$setViewValue`.
- Events that need the document, such as focus or bubbling to `window`, need the element appended to `document.body`. Remove it in `afterEach`.
- External `templateUrl`: preload templates into `$templateCache` (Karma: `karma-ng-html2js-preprocessor`), or answer the request with `$httpBackend`.
- A root element with `ng-if` or another transclude directive compiles to a comment: wrap it in a `<div>`.

## `$httpBackend`

| Call | Meaning |
| --- | --- |
| `whenGET(url).respond(...)` | stub; any number of times, any order |
| `expectPOST(url, data).respond(...)` | assertion; in order, once |
| `respond(data)` or `respond(status, data, headers)` | response |
| `flush(count)` | digests, delivers pending responses (all, or `count`), then fails if any `expect` is still unmet |
| `verifyNoOutstandingExpectation()` | every `expect` was called |
| `verifyNoOutstandingRequest()` | nothing is left unflushed |

```js
afterEach(inject(function ($httpBackend) {
  $httpBackend.verifyNoOutstandingExpectation();
  $httpBackend.verifyNoOutstandingRequest();
}));
```

Register each `expect` just before the request it belongs to. Two expectations queued before `flush(1)` throw "Unsatisfied requests", because every `flush` ends with `verifyNoOutstandingExpectation()`:

```js
// @example testing-sequential-requests
describe('sequential requests', function () {
  it('expects the second request after the first flush', inject(function ($http, $httpBackend, $timeout, $verifyNoPendingTasks) {
    var result;
    $httpBackend.expectGET('/items').respond(503);
    $http.get('/items').catch(function () {
      return $timeout(function () { return $http.get('/items'); }, 500);
    }).then(function (r) { result = r.data; });
    $httpBackend.flush(1);

    $httpBackend.expectGET('/items').respond([1]);   // only now
    $timeout.flush(500);
    $httpBackend.flush(1);
    expect(result).toEqual([1]);
    $verifyNoPendingTasks('$timeout');               // 1.7.3+
  }));
});
```

- "No pending request to flush": no request was made. Check that the code ran, the URL is not cached, and no unresolved promise precedes the call.
- "Unexpected request": add a `when`, including for templates.
- The URL must match including the query string; a RegExp or function also works.
- A headers **object** must equal all headers, defaults included. Use a function to check one.

## Time and promises

| Need | Call |
| --- | --- |
| deliver `$q` results, run watchers | `$rootScope.$digest()` |
| run timeouts and other deferred tasks | `$timeout.flush(ms)`; 1.7.3+ `$flushPendingTasks(ms)` (the old one is deprecated) |
| run intervals | `$interval.flush(ms)` |
| assert nothing is pending | `$verifyNoPendingTasks(type)` (1.7.3+), older `$timeout.verifyNoPendingTasks()` |

Flushing pending tasks does not run intervals. Task types include `$timeout`, `$http`, `$evalAsync`, `$applyAsync`. Pass a type: without one, the check also fails on leftover `$evalAsync` tasks after a normal `$httpBackend.flush()`. In a spec that uses `$http`, call `$verifyNoPendingTasks('$timeout')`. Native promises need an `async` spec or `done`.

## Exceptions and logs

The mock `$exceptionHandler` rethrows, so an exception in a digest or an unhandled rejection fails the spec. To assert on errors:

```js
beforeEach(module(function ($exceptionHandlerProvider) { $exceptionHandlerProvider.mode('log'); }));
// then inspect $exceptionHandler.errors and $log.error.logs
```

## Memory and isolation

`ngMock` discards the injector after each spec and destroys `$rootScope` (1.5.1+). It does not remove nodes you appended to the document, listeners on `window`, real timers, or changes to globals. Variables declared in `describe` keep references to scopes and elements; set large ones to `null` in `afterEach`.

## Legacy code without tests

Write characterization tests before changing anything:

1. Load the real module; mock only the boundaries (`$httpBackend`, `$window`, third-party globals).
2. Drive the public surface: compiled template, controller methods, service calls.
3. Assert what the code does **now**, including odd behavior, and note it rather than fixing it.
4. Run the tests green, then make the change and update only the assertions the task intends to change.

## End-to-end tests

The AngularJS docs describe Protractor, whose repository was archived in July 2024. Keep an existing suite running for small changes and do not add it to a project that lacks it. Report the risk; migrate only when asked. When migrating, `by.model`, `by.binding`, `by.repeater` and automatic waiting for AngularJS have no direct equivalents elsewhere: use stable test attributes and explicit waits.

## Pitfalls

- Asserting before `$digest` or `flush`.
- Expecting `ngRoute` not to load: `$route` starts eagerly and may request a template. Use `$routeProvider.eagerInstantiationEnabled(false)` in a `module` function (1.6+; earlier versions are not eager).
- A `$provide` override placed before the module that registers the same name is overwritten.
- Testing private `$$` properties.

## See also

- [Promises and async](promises-and-async.md)
- [HTTP](http.md)
- [Components](components.md)
- [Unit testing guide](https://docs.angularjs.org/guide/unit-testing)
- [`$httpBackend` mock](https://docs.angularjs.org/api/ngMock/service/$httpBackend)
- [`$componentController`](https://docs.angularjs.org/api/ngMock/service/$componentController)
