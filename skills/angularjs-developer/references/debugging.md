# Debugging a running AngularJS app

Use this file to inspect live state in the browser console, find where a name is registered, trace digest problems, and explain a view that does not update. For a specific `[ns:code]` see the [error reference](error-reference.md).

## Inspect from the console

Select an element in the Elements panel, then use `$0`:

```js
var el = angular.element($0);
el.scope();               // scope that applies to this element
el.isolateScope();        // isolate scope, only on the component/directive host element
el.controller();          // nearest ng-controller instance only
el.controller('userCard'); // controller of a component or directive, camelCase name
el.inheritedData('$formController'); // data from the element or an ancestor
var injector = el.injector(); // available anywhere inside the bootstrapped element
injector.get('$rootScope').$apply(); // render changes you made from the console
angular.version.full;
```

- On a component host, `.scope()` returns the outer scope and `.isolateScope()` returns the component's scope. Inside its template, `.scope()` returns the component scope or a child of it.
- With `controllerAs`, state is at `scope.$ctrl` (components) or `scope.<alias>`.
- After changing anything, call `scope.$apply()`.
- To find who writes a value, trap the assignment: `Object.defineProperty(vm, 'total', {set: function (v) { debugger; this._total = v; }, get: function () { return this._total; }, configurable: true})`. A `$watch` callback cannot show the writer, its stack is only the digest.

```js
// @example debug-element-apis
angular.module('dbgElements', []).component('userCard', {
  bindings: {name: '@'},
  template: '<span>{{$ctrl.name}}</span>'
});

describe('console helpers', function () {
  beforeEach(module('dbgElements'));
  it('separates outer and isolate scope', inject(function ($compile, $rootScope) {
    var el = $compile('<div><user-card name="Ann"></user-card></div>')($rootScope);
    $rootScope.$digest();
    var host = el.find('user-card');

    expect(host.scope()).toBe($rootScope);
    expect(host.isolateScope().$ctrl).toBe(host.controller('userCard'));
    expect(el.find('span').scope()).toBe(host.isolateScope());
    expect(host.controller()).toBeUndefined();
  }));
});
```

## Production builds

`$compileProvider.debugInfoEnabled(false)` removes the data that `.scope()` and `.isolateScope()` read, and the `ng-scope`, `ng-isolate-scope`, `ng-binding` classes. They return `undefined`. `.controller(name)` and `.injector()` still work. To get the data back, run in the console (it reloads the page):

```js
angular.reloadWithDebugInfo();
```

For minified bundles:

- Use source maps, or serve unminified `angular.js` in place of `angular.min.js` to get full error text.
- Decode `modulerr` and other URLs as shown in the [error reference](error-reference.md#read-an-error).
- `unpr` with a one-letter name (`eProvider <- e`) means missing annotation. Run the unminified app with `ng-strict-di` to get the function's name.

## Find where a name is registered

Public checks: `injector.has('userService')`, `injector.has('userCardDirective')` (directives and components), `injector.has('moneyFilter')`, and `Object.keys(injector.modules)` for loaded modules (1.6.3+). Controllers are not in the injector: search the source for `.controller('Name'`.

To ask which module registered a name, read the module queues. `_invokeQueue` and `_configBlocks` are private, use them only for debugging.

```js
// @example debug-find-registrar
function findRegistrar(rootName, wanted) {
  var seen = {};
  var found = [];
  (function visit(name) {
    if (seen[name]) { return; }
    seen[name] = true;
    var mod = angular.module(name);
    mod._invokeQueue.concat(mod._configBlocks).forEach(function (item) {
      var key = item[2][0];
      var match = typeof key === 'string' ? key === wanted : Boolean(key) && Object.prototype.hasOwnProperty.call(key, wanted);
      if (match) { found.push(name + ' (' + item[1] + ')'); }
    });
    mod.requires.forEach(visit);
  })(rootName);
  return found;
}

angular.module('dbgData', []).factory('users', [function () { return {}; }]);
angular.module('dbgRoot', ['dbgData']);

describe('findRegistrar', function () {
  it('reports the module and recipe', function () {
    expect(findRegistrar('dbgRoot', 'users')).toEqual(['dbgData (factory)']);
  });
});
```

Two entries for one service mean the last loaded one wins. Two entries for one directive mean both apply.

## Read a provider chain

`Unknown provider: repoProvider <- repo <- userService` reads right to left: `userService` asked for `repo`, which nobody registered. The controller or `run` block that started the chain appears only when it asks for the missing name directly. A directive appears as `nameDirective`. Use the stack trace, or search for who injects the last name.

## Bisect a module configuration failure

`$injector:modulerr` stops bootstrap. Load modules one by one in the console on the broken page (scripts are already loaded):

```js
function tryModule(name) {
  try {
    angular.injector(['ng', ['$provide', function ($provide) {
      $provide.value('$rootElement', angular.element(document.createElement('div')));
    }], name]);
    console.log('ok', name);
  } catch (e) {
    console.log(name, e.message);
  }
}
angular.module('app').requires.forEach(tryModule);
```

Recurse into `angular.module(failingName).requires`. A new injector runs `run` blocks again, so they can send requests. A module that relies on config from a sibling can fail alone. Pass `true` as the second argument of `angular.injector` to check annotations.

## Trace `$rootScope:infdig`

1. Read the last array in `Watchers fired in the last 5 iterations`. Each entry has `msg`, `newVal`, `oldVal`.
2. `msg` is the expression string: search the templates for it. `fn: ...` is a function watch or an interpolation: search for that source.
3. `newVal` looking equal to `oldVal` means a new object each time.
4. If values are cut off, set `angular.errorHandlingConfig({objectMaxDepth: 10})` before reproducing.
5. If nothing helps, put a breakpoint in `$digest` at the `infdig` throw in unminified `angular.js`.

## Exceptions that seem to disappear

AngularJS catches errors in digests, `$apply`, event directives and link functions and passes them to `$exceptionHandler`, which calls `$log.error`. Enable "Pause on caught exceptions" to stop at the throw. Check for:

- A custom `$exceptionHandler` (search for it) that reports to a server and does not log.
- `.catch(angular.noop)` or a `catch` that returns a value, which turns failure into success.
- A promise chain that does not `return` the inner promise.
- `ng-include` load failures (only `$includeContentError`) and failed route `resolve` (only `$routeChangeError`). Add `$rootScope.$on` listeners while debugging.
- `$qProvider.errorOnUnhandledRejections(false)` (1.6+).

`Possibly unhandled rejection: ...` (1.6+) means a rejected `$q` promise had no `catch`. A `throw` inside `then` also lands here. Add `.catch` where the promise is consumed. Do not disable the check globally.

To break on every handled error, add this temporarily:

```js
angular.module('app').config(['$provide', function ($provide) {
  $provide.decorator('$exceptionHandler', ['$delegate', function ($delegate) {
    return function (exception, cause) {
      debugger;
      $delegate(exception, cause);
    };
  }]);
}]);
```

`$log.debug` output is controlled by `$logProvider.debugEnabled(false)` in a `config` block (default `true`). The browser console also hides `debug` messages unless the Verbose level is on.

## The UI does not update

Check in this order:

1. Console errors. A throwing watch or listener leaves the view stale.
2. Run `angular.element($0).scope().$apply()`. If the view updates, the change happens outside a digest: `setTimeout`, DOM `addEventListener`, jQuery callback, WebSocket, native `Promise` or `async`. Use `$timeout`, `$q.when(promise)`, or `$scope.$applyAsync`.
3. Binding starts with `::`. One-time bindings stop updating after the first defined value.
4. A child scope (`ng-if`, `ng-repeat`, `ng-include`, transclusion) wrote a primitive: `ng-model="name"` creates a local copy. Bind `vm.name`.
5. A component with `<` input mutates an object or array: `$onChanges` does not fire. Replace the reference, or compare in `$doCheck`.
6. Template and controller disagree: `this.x` with a template using `{{x}}` instead of `{{$ctrl.x}}`, or `this` lost in a callback.
7. `ng-model` is `undefined` while the input shows text: validation failed. Or `ng-model-options` delays it (`updateOn`, `debounce`).
8. The controller read a binding in its constructor. From 1.6 bindings are available in `$onInit`.
9. Only `scope.$digest()` was called, which misses parent scopes, or the scope is suspended with `$suspend` (1.6.10+) or destroyed.
10. The template is stale: an old `$templateCache` entry or browser cache.

## Count watchers and find leaks

Run before and after leaving a view several times. A number that keeps growing means a leak. `$$watchers`, `$$childHead` and `$$nextSibling` are private. In tests, ngMock provides `scope.$countWatchers()` and `scope.$countChildScopes()`.

```js
// @example debug-count-watchers
function countWatchers(scope) {
  var total = scope.$$watchers ? scope.$$watchers.length : 0;
  for (var child = scope.$$childHead; child; child = child.$$nextSibling) {
    total += countWatchers(child);
  }
  return total;
}

describe('countWatchers', function () {
  it('matches the ngMock helper', inject(function ($rootScope) {
    var child = $rootScope.$new();
    child.$watch('a', angular.noop);
    child.$new(true).$watch('b', angular.noop);
    expect(countWatchers($rootScope)).toBe($rootScope.$countWatchers());
    child.$destroy();
    expect(countWatchers($rootScope)).toBe(0);
  }));
});
```

Usual leak sources, each needing cleanup in `$onDestroy` or on `$destroy`: `$rootScope.$on` (keep the returned function and call it), `$interval`, listeners on `window` or `document`, third-party widgets. `$rootScope.$$listeners` (private) shows accumulating handlers. A growing array for one event name confirms it.

To measure a slow digest: `console.time('digest'); scope.$root.$apply(); console.timeEnd('digest')`.

## Pitfalls

- `angular.element('#id')` needs jQuery. Without it use `angular.element(document.getElementById('id'))`.
- `angular.injector([...])` creates new service instances. For the live app's state use `element.injector()`.
- `.scope()` on an element outside the app returns `undefined`. Start from an element inside `ng-app` or the bootstrapped node.
- Remove `debugger` statements, decorators and private-API snippets before committing.

## See also

- [Scopes and digest](scopes-and-digest.md)
- [Error reference](error-reference.md)
- [Running in production](https://docs.angularjs.org/guide/production)
