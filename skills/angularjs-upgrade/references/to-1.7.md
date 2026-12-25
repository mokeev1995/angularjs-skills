# Upgrading 1.6.10 to 1.7.9

Read this for the 1.6 to 1.7 step. Most changes remove APIs that were deprecated earlier, so much of the work can be done while still on 1.6.10.

Set `angular` and every `angular-*` package to `1.7.9`. Search commands use `src/` for the application's own code (and tests where noted).

## Most likely to break

### Removed APIs (fix before the bump)

```bash
grep -rnE 'preAssignBindingsEnabled|\$cookieStore|angular\.(lowercase|uppercase)|allowGlobals|\$touchProvider|\$touch([^A-Za-z]|$)|angular-scenario' src/
```

| Removed | Replacement (works on 1.6.10) |
| --- | --- |
| `$compileProvider.preAssignBindingsEnabled()` | With `true`: move initialization that reads bindings into `$onInit` ([to-1.6.md](to-1.6.md)), then delete the call. With `false`: delete it. |
| `$cookieStore` | `$cookies.getObject`, `putObject`, `remove`. Plain `get`/`put` handle strings only. |
| `angular.lowercase`, `angular.uppercase` | `value.toLowerCase()`, `value.toUpperCase()`. The old helpers returned non-strings (`undefined`, `null`, numbers) unchanged, so guard: `angular.isString(value) ? value.toLowerCase() : value`. |
| `$controllerProvider.allowGlobals()` and controllers found on `window` | `module.controller(name, fn)` |
| ngTouch `ngClick` override, `$touchProvider`, `$touch` | Delete. The core `ng-click` remains; `<meta name="viewport" content="width=device-width">` removes the tap delay. |
| ngScenario end-to-end runner | Another end-to-end tool. |

```js
// @example upgrade-17-cookie-store
describe('$cookies instead of $cookieStore', function () {
  beforeEach(module('ngCookies'));
  it('keeps objects with putObject and getObject', inject(function ($cookies) {
    $cookies.putObject('prefs', { size: 10 });
    expect($cookies.getObject('prefs')).toEqual({ size: 10 });
    $cookies.remove('prefs');
    expect($cookies.getObject('prefs')).toBeUndefined();
  }));
});
```

### `$timeout.cancel` and `$interval.cancel` throw

They now throw `badprom` for a promise that `$timeout` or `$interval` did not return, such as one returned by `.then()`. `undefined` and `null` are still ignored. Before, the call silently did nothing, so the timer was never cancelled: treat each hit as an existing bug.

```bash
grep -rnE '\$(timeout|interval) *\. *cancel *\(' src/
```

```js
// Wrong
this.timer = $timeout(refresh, 1000).then(done);
$timeout.cancel(this.timer);
// Right
this.timer = $timeout(refresh, 1000);
this.timer.then(done, angular.noop); // cancel() rejects: without a handler it is an unhandled rejection
$timeout.cancel(this.timer);
```

```js
// @example upgrade-17-cancel
describe('$timeout.cancel in 1.7', function () {
  it('accepts only the promise from $timeout', inject(function ($timeout) {
    var timer = $timeout(angular.noop, 10);
    var chained = timer.then(angular.noop);
    expect(function () { $timeout.cancel(chained); }).toThrowError(/badprom/);
    expect($timeout.cancel(timer)).toBe(true);
  }));
});
```

### `$resource` callbacks and timing

- `success` and `error` callbacks now run after `response` and `responseError` interceptors, and receive what the interceptor produced.
- An exception thrown in such a callback does not reject `$promise`. Move the logic to `$promise.then()`.
- `$http` is called asynchronously. A test that asserts directly that `$http` was called must run `$rootScope.$digest()` first; `$httpBackend.flush()` digests by itself.

```bash
grep -rnE '\$resource|interceptor.? *:' src/
```

### Forms and inputs

| Change | Find and fix |
| --- | --- |
| radio and checkbox listen to `change`, not `click` | A custom `click` handler now runs before the model updates: use `change` or `ng-change`. In tests, attach the element to the document before `.click()`. |
| custom parser failure sets `$error.parse` / `ng-invalid-parse` | Templates, CSS and tests that expect `$error.email`, `url`, `number`, `date` and so on from a custom parser. Built-in failures keep their names. |
| `number` `min`/`max` validate `$viewValue` | Matters when `$parsers`/`$formatters` scale the value. Override `$validators.min`/`max` to compare the model. |
| `debounce: {default: n}` applies only to the default event | Events listed in `updateOn` are no longer debounced by it. Use `'*'`. |
| submitting a form sets `$submitted` on child forms | Error display keyed on a nested `ng-form`. |

```bash
grep -rnE 'debounce|ng-invalid-(email|url|number|date|month|time|week)|\$error\.(email|url|number|date|month|time|week)' src/
```

Writing `{ 'default': 500, '*': 500 }` on 1.6.10 behaves the same on both versions.

```js
// @example upgrade-17-debounce
describe('debounce in 1.7', function () {
  it("needs '*' to delay a trigger listed in updateOn", inject(function ($compile, $rootScope, $timeout) {
    $rootScope.options = { updateOn: 'default blur', debounce: { 'default': 100 } };
    var input = $compile('<input ng-model="a" ng-model-options="options">')($rootScope);
    $rootScope.$digest();
    input.val('x').triggerHandler('change');
    input.triggerHandler('blur');
    expect($rootScope.a).toBe('x');
    $rootScope.options = { updateOn: 'default blur', debounce: { '*': 100 } };
    input = $compile('<input ng-model="b" ng-model-options="options">')($rootScope);
    $rootScope.$digest();
    input.val('y').triggerHandler('change');
    input.triggerHandler('blur');
    expect($rootScope.b).toBeUndefined();
    $timeout.flush(100);
    expect($rootScope.b).toBe('y');
  }));
});
```

## All other breaking changes

| Area | Change | What to do |
| --- | --- | --- |
| `$compile` | literal one-way bindings (`items="[a]"`, `o="{k: v}"`) are not deep-watched: `$onChanges` fires when `a` or `v` changes by reference, not for nested mutation | replace the object on change, or compare in `$doCheck` |
| `$compile` | SVG `<a>`/`<image>` `xlink:href` uses URL sanitization instead of `RESOURCE_URL` | values trusted only through the resource URL list must pass `aHrefSanitizationWhitelist` / `imgSrcSanitizationWhitelist` |
| `$compile` | `<base href="{{x}}">` is a `RESOURCE_URL` | same origin or trusted; bind one expression, no concatenation around `{{ }}` |
| `$sce` | `attrs.$set()` on `a[href]`, `img[src]` no longer sanitizes | sanitize untrusted URLs before `$set` |
| `$sce` | a `trustAs*` call inside `{{ }}` in `src`/`ng-src` of `img`, `video`, `audio`, `source`, or in `href`/`ng-href` of `a`, throws `infdig` (`iframe` `ng-src` does not) | compute the trusted value when the input changes, bind the stored value |
| `$watchGroup` | `oldValues` equals the previous `newValues`; `::` entries get old values | code that compared entries to detect the last change |
| `$animate` | `cancel(runner)` rejects: `catch` runs, `then` success does not | add `catch`; move cleanup to `finally` |
| `$templateRequest` | error namespace `[$compile:tpload]` became `[$templateRequest:tpload]` | update string matching in handlers and tests |
| `$templateRequest` | first call resolves with the return value of `$templateCache.put` | check decorators of `$templateCache.put` |
| `orderBy` | `null` sorts after all values except `undefined`, no longer as the string `'null'` | verify sorted lists with missing values |
| `ngStyle` | no deep watch | replace the object, or change its direct properties |
| `angular.isArray` | true for Array subclasses; affects `copy`, `equals`, `forEach`, `merge` | check code using Array subclasses or observable arrays |
| jqLite | `removeData()` keeps event handlers | use `element.off()` or `element.remove()`; `angular.element.cleanData(angular.element(node))` for both |
| `ngAria` | no `aria-*` on `input[type=hidden]` | remove test assertions |

```bash
grep -rnE '\$watchGroup|\$animate\.cancel|compile:tpload|removeData *\(|xlink:href|<base|ng-style|orderBy' src/
grep -rnE 'trustAs(Url|ResourceUrl)|\$set *\([^)]*(href|src)' src/
```

The `ngTouch` module is also deprecated in 1.7; `ng-swipe-left` and `ng-swipe-right` still work.

## See also

- [Previous step: 1.5 to 1.6](to-1.6.md)
- [Next step: 1.7 to 1.8](to-1.8.md)
- [Official migration guide](https://docs.angularjs.org/guide/migration)
