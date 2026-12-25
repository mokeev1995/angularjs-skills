# Upgrading 1.3.20 to 1.4.14

Read this for the 1.3 to 1.4 step. The work is mostly in `select`, `ngMessages`, `ngCookies` and animations.

Set `angular` and every `angular-*` package to `1.4.14`. Search commands use `src/` for the application's own code.

## Most likely to break

### 1. `select` compares values strictly

A numeric or boolean model no longer matches a static `<option value="200">`; the select shows an empty "unknown" option.

```bash
grep -rnE '<option[^>]*value *=|<select[^>]*ng-model' src/
```

Use `ng-options`, which keeps the type, or store a string in the model, or convert with `$parsers` and `$formatters`. `ng-value` on `<option>` is not a fix here: it writes strings to the model until 1.6.

```js
// @example upgrade-14-select-type
describe('typed select values', function () {
  it('keeps numbers with ng-options', inject(function ($compile, $rootScope) {
    $rootScope.size = 200;
    var element = $compile('<select ng-model="size" ng-options="n for n in [100, 200]"></select>')($rootScope);
    $rootScope.$digest();
    expect(element.find('option').length).toBe(2);
    expect(element[0].selectedIndex).toBe(1);
  }));
});
```

### 2. `$cookies` is no longer an object of cookies (ngCookies)

Property reads return `undefined`, writes set no cookie, and `$watch` on `$cookies` sees nothing.

```bash
grep -rnE '\$cookies *(\.|\[)|\$cookieStore|\$watch.*\$cookies' src/
```

```js
// Wrong
$cookies.token = value;
var token = $cookies.token;
// Right
$cookies.put('token', value);
var saved = $cookies.get('token'); // also getObject, putObject, getAll, remove
```

`$cookieStore` is deprecated (removed in 1.7): move to `getObject`/`putObject` now.

### 3. Object iteration order

`ng-repeat` and `ng-options` over an object follow property insertion order, no longer alphabetical order.

```bash
grep -rnE '(ng-repeat|ng-options) *=.*\( *[A-Za-z0-9_$]+ *,' src/
```

Bind an array that you sort in code.

### 4. `filter` throws on non-arrays

`| filter:x` on an object now throws `[filter:notarray]` instead of returning an empty list. Convert to an array first.

```bash
grep -rnE '\| *filter *:|filterFilter|\$filter *\( *.filter.' src/
```

### 5. `ngMessages`

```bash
grep -rnE 'ng-messages(-include)? *=' src/
```

- `ng-messages-include` must be its own child element of the `ng-messages` element.
- `ng-messages="form['f{{$index}}'].$error"` no longer works: call a function that returns the object.

```html
<!-- Wrong -->
<div ng-messages="form.name.$error" ng-messages-include="errors.html"></div>
<!-- Right -->
<div ng-messages="form.name.$error">
  <div ng-messages-include="errors.html"></div>
</div>
```

### 6. `ngAnimate`

```bash
grep -rnE '\$animate(Css)?[^A-Za-z]|\.animation\(|\$animate:(before|after|close)|ng-animate(-anchor)?|-anchor|classNameFilter' src/
```

```js
$animate.enabled(element, false);                    // was: $animate.enabled(false, element)
$animate.on('enter', container, function (el, phase) {}); // was: element.on('$animate:before', fn)
```

## Other breaking changes

| Area | Change | What to do |
| --- | --- | --- |
| `ngPattern`, `pattern` (1.4.5, also 1.3.19) | validate `$viewValue`, not the parsed `$modelValue` | check patterns on inputs with `$parsers`; override `$validators.pattern` if needed |
| form `name` (1.4.4) | must be an assignable expression: `my:name` throws a syntax error; `my-name` is silently no longer set on the scope | rename; keep the server-side field names in mind |
| `limitTo` | invalid limit returns the input, not an empty result | guard the limit |
| `&` binding | `'&?'` with no attribute leaves the property `undefined` | test before calling |
| controllers | a returned object replaces `this` for `controllerAs` and `require` | do not return an unrelated object from a constructor |
| `ngInclude` (1.4.2) | `src` expression calling `$sce.trustAsResourceUrl` each digest throws `infdig` | cache the trusted value, or list the URL in `resourceUrlWhitelist` |
| `$http` | `transformRequest` cannot change headers | use header functions: `headers: { 'X-Id': function (config) { return id; } }` |
| `ngOptions` | generated `value` attributes are hash keys | tests should select by label or index |
| `ngOptions` | setting the attribute after compile does nothing | recompile, or keep it static |
| `ngOptions` | array form ignores non-numeric keys of array-likes | use `(key, value) in obj` |
| `$q` (1.4.4) | `$q.when(value)` needs no extra flush | in tests use `$timeout.flush(0)` or remove the flush |
| `ngResource` (1.4.9) | a promise as `timeout` logs a warning and is ignored (in 1.4.8 it cancelled once, then broke later requests) | 1.5 adds `cancellable` |

```bash
grep -rnE 'ng-pattern|pattern *=|transformRequest|trustAsResourceUrl|<(ng-)?form[^>]*name *=|limitTo|&\?' src/
```

### Animation details

| Change | What to do |
| --- | --- |
| JS and CSS animations no longer run together | drive CSS from the JS animation with `$animateCss` |
| `enabled(element, false)` also disables the element itself | move it to a child if the element must animate |
| animation promises resolve inside a digest | remove `$apply` in `then` |
| `enter`/`leave`/`move` ends parent `ngClass` animations | do not rely on both running |
| classes are applied right after the first digest, not a frame later (1.4.4) | remove waits in tests |
| `$animateCss` always returns an animator | call `.start()`; do not test the result for truthiness |
| anchor classes `-anchor` and `ng-animate-anchor` became `ng-anchor` | update CSS |
| a `classNameFilter` regex containing `ng-animate` throws | rename the marker class |

## See also

- [Previous step: 1.2 to 1.3](1.3-and-earlier.md)
- [Next step: 1.4 to 1.5](to-1.5.md)
- [Official migration guide](https://docs.angularjs.org/guide/migration)
