# Upgrading 1.5.11 to 1.6.10

Read this for the 1.5 to 1.6 step, the largest one since 1.3. Do the first section while still on 1.5.11.

Set `angular` and every `angular-*` package to `1.6.10`. Search commands use `src/` for the application's own code (and tests where noted).

## Most likely to break

### 1. `$http` `.success()` / `.error()` removed (fix before the bump)

```bash
grep -rnE '\.(success|error) *\(' src/
```

The search also matches unrelated methods such as `$log.error` and `toastr.success`; change only `$http` chains, including wrappers that return them.

`.success()` and `.error()` called back with `(data, status, headers, config)` and **returned the original `$http` promise**. `.then()` calls back with one `response` (`data`, `status`, `headers`, `config`, `statusText`) and returns a **new** promise. If the result of the chain is returned or stored, keep the original promise:

```js
// Wrong: TypeError on 1.6
return $http.get(url).success(onItems).error(showError);
// Wrong: callers now get undefined, and a failure looks like success
return $http.get(url).then(function (response) { onItems(response.data); }, showError);
```

```js
// @example upgrade-16-http-then
angular.module('upgradeHttp', []).factory('items', ['$http', function ($http) {
  var items = { list: [], error: null };
  items.load = function () {
    var request = $http.get('/items');
    request.then(function (response) {
      items.list = response.data;
    }, function (response) {
      items.error = response.status;
    });
    return request; // callers still get the response, or the rejection
  };
  return items;
}]);
describe('replacing success and error', function () {
  beforeEach(module('upgradeHttp'));
  it('keeps the result for callers', inject(function (items, $httpBackend) {
    var ok = jasmine.createSpy('ok');
    var failed = jasmine.createSpy('failed');
    $httpBackend.expectGET('/items').respond([1]);
    items.load().then(ok);
    $httpBackend.flush();
    expect(items.list).toEqual([1]);
    expect(ok.calls.mostRecent().args[0].data).toEqual([1]);
    $httpBackend.expectGET('/items').respond(500);
    items.load().then(ok, failed);
    $httpBackend.flush();
    expect(items.error).toBe(500);
    expect(failed).toHaveBeenCalled();
  }));
});
```

If nothing uses the result, `$http.get(url).then(onSuccess, onError)` is enough. A named handler with the old arguments needs a wrapper: `function (r) { showError(r.data, r.status, r.headers, r.config); }`. A chain with only `.success()` also needs a rejection handler now (item 4).

To find calls the search missed, set `$httpProvider.useLegacyPromiseExtensions(false)` in `config` on 1.5.11 (exists in 1.4.4 to 1.5.x): remaining calls throw `$http:legacy`. Delete that line before the bump, because 1.6 does not have the method and the app would not start.

### 2. Bindings are not available in the controller constructor

```bash
grep -rnE 'bindings.? *:|bindToController|preAssignBindingsEnabled' src/
```

For each hit, check the constructor for reads of a bound property, directly or through a method it calls. Move them into `$onInit` (1.5.0+). On 1.5.11 you can prove the fix first with `$compileProvider.preAssignBindingsEnabled(false)`.

```js
// @example upgrade-16-on-init
angular.module('upgradeOnInit', []).component('appDoubler', {
  bindings: { value: '<' },
  template: '{{ $ctrl.double }}',
  controller: function () {
    var ctrl = this;
    // Wrong here: ctrl.double = ctrl.value * 2;
    ctrl.$onInit = function () { ctrl.double = ctrl.value * 2; };
  }
});
describe('$onInit', function () {
  beforeEach(module('upgradeOnInit'));
  it('sees the bindings', inject(function ($compile, $rootScope) {
    var element = $compile('<app-doubler value="21"></app-doubler>')($rootScope);
    $rootScope.$digest();
    expect(element.text()).toBe('42');
  }));
});
```

A directive `controller` with `bindToController` behaves the same. Controllers that are ES2015 classes need this change too.

### 3. Hashbang URLs become `#!/`

The default `$location` hash prefix is now `'!'`. Links such as `href="#/users"` no longer match routes. This applies to hashbang mode and to the HTML5-mode fallback.

```bash
grep -rnE "[\"'/}]#/|hashPrefix|location\.(hash|href)" src/
```

Choose one, and ask the user if URLs are bookmarked, sent in e-mails or registered with other systems:

- Keep old URLs (a permanent, supported setting; add it before the bump): `$locationProvider.hashPrefix('');`
- Adopt the new default: change links to `#!/users`, and update server redirects and tests.

```js
// @example upgrade-16-hash-prefix
angular.module('upgradeHash', []).config(['$locationProvider', function ($locationProvider) {
  $locationProvider.hashPrefix('');
}]);
describe('hashPrefix', function () {
  beforeEach(module('upgradeHash'));
  it('keeps the old URL form', inject(function ($location, $browser, $rootScope) {
    $location.path('/users');
    $rootScope.$digest();
    expect($browser.url()).toBe('http://server/#/users');
  }));
});
```

### 4. "Possibly unhandled rejection"

Every rejected `$q` promise with no rejection handler is now reported to `$exceptionHandler`. In tests with `ngMock` this fails the test. It also applies to `$http`, `$resource` and `$timeout` promises. A rejected ngRoute `resolve` is not reported: listen for `$routeChangeError`. An error thrown in a `then` callback is now only a rejection: it is no longer logged if a later handler catches it.

Each `.then()` creates a promise that needs its own handler. `timer.then(done)` followed by `$timeout.cancel(timer)` reports `canceled`; write `timer.then(done, angular.noop)`.

Fix by handling the rejection where the app can act (`.catch()`), including `$uibModal` results and router transitions. Temporary switch:

```js
angular.module('app').config(['$qProvider', function ($qProvider) {
  $qProvider.errorOnUnhandledRejections(false);
}]);
```

It hides real failures: exceptions thrown in `then` callbacks, which 1.5 logged, are then not reported at all. Remove it once the handlers exist.

### 5. JSONP

`JSON_CALLBACK` is gone and the URL must be a trusted resource URL.

```bash
grep -rniE 'JSON_CALLBACK|jsonp' src/
```

```js
// Wrong
$http.jsonp('https://api.example.com/q?cb=JSON_CALLBACK');
// Right: list trusted origins in config, then name the callback parameter
$sceDelegateProvider.resourceUrlWhitelist(['self', 'https://api.example.com/**']);
$http.jsonp('https://api.example.com/q', { jsonpCallbackParam: 'cb' });
```

The default parameter name is `callback`. Never trust a URL that contains user input.

### 6. jqLite follows jQuery 3 (apps without jQuery, and code using `.data()`)

```bash
grep -rnE '\.(data|css|attr|removeAttr|val) *\(|ng-style' src/
```

| Change | Fix |
| --- | --- |
| `.data('foo-bar')` and `.data('fooBar')` are the same key; `.data()` returns camelCase keys | use one spelling; read `data().fooBar` |
| `.css()` and `ngStyle` convert only `-x` to `X`: `background_color`, `background:color` stop working | use `background-color` or `backgroundColor` |
| boolean attributes no longer read or set the property | use `.prop('checked', true)`; select with `:checked` in CSS |
| `.attr('disabled', '')` sets the attribute instead of removing it | pass `false` or `null` |
| `.attr(name, null)` removes the attribute | pass `'null'` if the string is wanted |
| `.val()` of an empty `select[multiple]` is `[]`, not `null` | test `.length` |

## Temporary switches

| Switch (in `config`) | Restores | Exists |
| --- | --- | --- |
| `$compileProvider.preAssignBindingsEnabled(true)` | bindings in constructors | removed in 1.7; never add it to library code |
| `$qProvider.errorOnUnhandledRejections(false)` | silence on unhandled rejections | still in 1.8.3 |
| `$routeProvider.eagerInstantiationEnabled(false)` | `$route` created only when injected | still in 1.8.3 |

## Other breaking changes: core

| Area | Change | What to do |
| --- | --- | --- |
| radio | checked state uses `===` | `value="0"` no longer matches the number `0`; use `ng-value` with the right type |
| `input[range]` | built-in: model is a Number; limits come from `min`/`max` attributes; the browser clamps and writes the value back, so `required` never fails | remove custom range directives; do not expect `null` or out-of-range values |
| number | `step` is validated | delete `$validators.step` in a directive if unwanted |
| form, ngModel controllers | methods are on the prototype | `$watch('x', form.$setDirty)` breaks; wrap in a function or `.bind()` |
| validators | any falsy return (`0`, `''`, `null`, `NaN`, `undefined`) is invalid | return booleans |
| `ngModelOptions` | `$options.name` became `$options.getOption('name')`; `$options` is always defined | update custom directives |
| `ngBind`, `{{ }}` | objects with a custom `toString` use it; `ngBind` shows other objects as JSON and `null` as empty | use `\| json` or call `toString()` explicitly |
| `ngTransclude` | whitespace-only content counts as empty: fallback shows | put an HTML comment inside to force it |
| `select` | `<option ng-value>` gets `value="string:x"`; without `ngModel`, options get no `value` from text | update tests |
| `$compile` | `link[href]` needs a `RESOURCE_URL` | trust the origin or use `$sce.trustAsResourceUrl` |
| `$compile` | attribute values are no longer trimmed | `.trim()` in `$observe` and link code that compares strings |
| `$compile` | `on*="{{x}}"` throws `nodomevents` at compile time | use `ng-*` events |
| `$compile` (IE11) | adjacent text nodes are always merged | check DOM code that relies on separate nodes |
| `$http` | pending request count rises before async request interceptors | e2e tests and code reading `pendingRequests` timing |
| `decorator` | `module.decorator` runs in `config` order | reorder if combined with `$provide.decorator` |

```bash
grep -rnE "\.\\\$set(Dirty|Pristine|Untouched|Validity)[),]|\\\$options\.|\\\$options\[|type *= *.(radio|range|number)|\.decorator *\(" src/
```

## Other breaking changes: modules

| Module | Change | What to do |
| --- | --- | --- |
| ngAria | `bindKeypress` renamed `bindKeydown`; `ng-click` answers `keydown`, and adds nothing if the element has `ng-keydown`/`keyup`/`keypress` | rename the option; fire `keydown` in tests |
| ngAria | custom checkbox controls keep the default `$isEmpty` (`false` is no longer empty, so `required` passes) | override `ctrl.$isEmpty` |
| ngAria | no `role` added to native controls | set it yourself if CSS or selectors need it |
| ngRoute | `$route` is instantiated at startup | tests may get an unexpected template request: define it or disable eager instantiation |
| ngRoute | a throwing `redirectTo` fires `$routeChangeError` | handle it |
| ngRoute | redirecting routes skip their controller, `resolve` and `template` functions | move side effects elsewhere |
| ngResource | own params such as `toString` are sent in the query; `;` is not encoded | update expected URLs |
| ngMock | `verifyNoOutstandingRequest()` runs a digest | adjust timing assertions |
| ngMock | `when`/`expect` reject an explicit `undefined` URL | pass a value or omit the argument |

The expression sandbox was also removed. It needs no code change, but templates or expressions built from user input are now trivially exploitable: report any you find.

## See also

- [Previous step: 1.4 to 1.5](to-1.5.md)
- [Next step: 1.6 to 1.7](to-1.7.md)
- [Official migration guide](https://docs.angularjs.org/guide/migration)
