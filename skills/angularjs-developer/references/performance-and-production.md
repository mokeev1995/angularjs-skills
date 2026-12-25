# Performance and production

Use this when the UI is slow, typing lags, memory grows, or you change production settings. Measure first, change one thing, measure again. Test production switches with the whole app, not only the screen you worked on.

## Measure

Digest cost is roughly (watchers) x (cost per watcher) x (passes) x (digest frequency). In the browser console, on a slow screen:

```js
var root = angular.element(document.querySelector('[ng-app]') || document.body).injector().get('$rootScope');

// watcher count (1.4+)
console.log(root.$$watchersCount);

// time one full digest
console.time('digest'); root.$apply(); console.timeEnd('digest');
```

For a manually bootstrapped app, select the bootstrap element. `$$watchersCount` is private: use it for diagnosis only. For less than 1.4, walk `$$childHead` / `$$nextSibling` and add up `$$watchers.length`. Use the browser profiler to find the slow functions. A few thousand cheap watchers are usually fine; one slow function or filter matters more than the count.

```js
// @example performance-watcher-count
describe('watcher count', function () {
  it('falls with one-time bindings', inject(function ($compile, $rootScope) {
    $rootScope.items = [1, 2, 3];
    var live = $rootScope.$new();
    var once = $rootScope.$new();
    $compile('<ul><li ng-repeat="i in items">{{ i }}</li></ul>')(live);
    $compile('<ul><li ng-repeat="i in ::items">{{ ::i }}</li></ul>')(once);
    $rootScope.$digest();
    expect(live.$$watchersCount).toBeGreaterThan(once.$$watchersCount);
    expect(once.$$watchersCount).toBe(0);
  }));
});
```

## Reduce watcher cost

In rough order of benefit:

1. **Render less.** Paginate or `limitTo`; use `ng-if` rather than `ng-show` for large hidden sections (`ng-show` keeps watching). Very long lists need a virtual scroll component.
2. **`ng-repeat ... track by item.id`** so a reload reuses DOM instead of rebuilding it.
3. **Remove work from templates.** Replace function calls and filters with properties computed when the data changes.
4. **`::`** for values that do not change after load. See [expressions-and-interpolation.md](expressions-and-interpolation.md).
5. **Cheap watches.** Prefer `$watch` or `$watchCollection` over deep watches of large data.
6. **`ng-model-options="{ debounce: 250 }"`** on search inputs (1.3+). The model and the digest wait for a pause. Submitting the form commits pending values; other code that needs them earlier, such as an Enter key handler, calls `form.$commitViewValue()`.
7. **`scope.$digest()`** for high-frequency events affecting one subtree, or `$suspend()` (1.6.10+). See [scopes-and-digest.md](scopes-and-digest.md).

Also throttle `mousemove` and `scroll` handlers. An `ng-mousemove` digests the whole app on every event.

### Filters in templates

A filter not marked `$stateful`, applied to primitives or a `Date`, reruns only when the input or an argument changes. A filter whose input or argument is an **object or array** (`items | orderBy:'name'`) reruns on every digest. So does any filter used directly in `ng-repeat`. Filter in the controller instead:

```js
vm.refresh = refresh; // ng-change on the search box; also call it whenever vm.items is loaded or changed
function refresh() {
  vm.visible = $filter('orderBy')($filter('filter')(vm.items, vm.query), 'name');
}
```

```js
// @example performance-filter-reruns
var calls = 0;
angular.module('performanceFilter', [])
  .filter('counted', function () { return function (v) { calls += 1; return v; }; });
describe('template filters', function () {
  beforeEach(module('performanceFilter'));
  it('rerun every digest for arrays only', inject(function ($rootScope) {
    var scope = $rootScope.$new();
    scope.list = [1];
    scope.name = 'a';
    scope.$watch('name | counted', function () {});
    scope.$digest();
    calls = 0;
    scope.$digest();
    expect(calls).toBe(0);
    scope.$watchCollection('list | counted', function () {});
    scope.$digest();
    calls = 0;
    scope.$digest();
    expect(calls).toBeGreaterThan(0);
  }));
});
```

## Production settings

```js
angular.module('app').config(['$compileProvider', '$httpProvider',
  function ($compileProvider, $httpProvider) {
    $compileProvider.debugInfoEnabled(false);
    $compileProvider.commentDirectivesEnabled(false);
    $compileProvider.cssClassDirectivesEnabled(false);
    $httpProvider.useApplyAsync(true);
  }]);
```

Apply each only after checking its risk and version: calling a method the installed version lacks stops the app with `modulerr`. Follow the project's way of separating production config.

| Setting | Gain | Breaks |
| --- | --- | --- |
| `debugInfoEnabled(false)` (1.3+) | less DOM data and classes | `element.scope()` and `isolateScope()` return `undefined`; `ng-scope`, `ng-binding`, `ng-isolated-scope` classes disappear. Affects jQuery code, third-party libraries, CSS selectors and end-to-end tests that rely on them. In the console, `angular.reloadWithDebugInfo()` turns it back on |
| `commentDirectivesEnabled(false)` (1.5.9+) | faster compile | `<!-- directive: name -->` stops working, silently |
| `cssClassDirectivesEnabled(false)` (1.5.9+) | faster compile | directives written as classes stop working, silently, including `class="ng-cloak"`, which then keeps its content hidden. Use the attribute form |
| `useApplyAsync(true)` (1.3+) | responses arriving close together share one digest | `$http` callbacks run in a later task, so code that assumed they run as soon as the response arrives can change order |

Search application and library templates for class and comment directives before disabling them. `controller()` and `injector()` keep working without debug info.

## Delivery

- Serve minified files and enable `ng-strict-di` once all injectables are annotated; unannotated ones then fail in development instead of after minification. See [dependency-injection.md](dependency-injection.md).
- Put templates in `$templateCache` at build time (a templates module or `<script type="text/ng-template" id="...">` inside the app root) to avoid one request per `templateUrl`. The cache key must equal the `templateUrl` string.
- Keep `angular` and `angular-*` on one version, and use the same build order in tests.

## Memory leaks

Symptoms: handlers fire several times, the watcher count or detached DOM grows after each visit to a route. Compare `$$watchersCount` and heap snapshots after navigating away and back a few times. Look for `$rootScope.$on`, `$interval`, `window`/`document` listeners, third-party widgets and hand-made scopes that are never released; the checklist and examples are in [scopes-and-digest.md](scopes-and-digest.md#destroy-and-cleanup). Also check services that accumulate callbacks or cache data without limit.

## Pitfalls

- Do not raise `digestTtl` or add `$apply` calls to make a slow or unstable screen "work".
- `::` on data that is reloaded shows stale content.
- `ng-if` and `ng-switch` recreate DOM and controllers on each toggle; for a section toggled often, `ng-show` can be cheaper.
- Deep watch (`$watch(x, fn, true)`) compares the whole value on every digest pass and copies it on each change.

## See also

- [Scopes and digest](scopes-and-digest.md)
- [HTTP](http.md)
- [Debugging](debugging.md)
- [Built-in directives](built-in-directives.md)
- [Official production guide](https://docs.angularjs.org/guide/production)
