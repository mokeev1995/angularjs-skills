# Upgrading 1.4.14 to 1.5.11

Read this for the 1.4 to 1.5 step. Most changes are in optional modules. 1.5 adds `.component()` and `$onInit`, which you do not have to adopt to upgrade.

Set `angular` and every `angular-*` package to `1.5.11`. Do not stop at 1.5.1: it shipped an accidental breaking change, reverted in 1.5.2. Search commands use `src/` for the application's own code.

## Most likely to break

### 1. `orderBy` throws on non-arrays

An object, number or boolean now throws `[orderBy:notarray]`. Before, it was returned unchanged, so an object map was rendered unsorted. `null` and `undefined` still pass.

```bash
grep -rnE '\| *orderBy|orderByFilter|\$filter *\( *.orderBy.' src/
```

Convert the object to an array where the data arrives, not inside the watched expression.

```js
// @example upgrade-15-order-by
describe('orderBy in 1.5', function () {
  it('needs an array', inject(function ($filter) {
    var byId = { b: { n: 2 }, a: { n: 1 } };
    expect(function () { $filter('orderBy')(byId, 'n'); }).toThrowError(/notarray/);
    var list = Object.keys(byId).map(function (key) { return byId[key]; });
    expect($filter('orderBy')(list, 'n')[0].n).toBe(1);
  }));
});
```

`linky` similarly throws on non-strings (ngSanitize): pass `String(value)` for numbers.

### 2. `ngTouch` click override is off

`ng-click` from `ngTouch` is deprecated and disabled, so touch devices may show the 300 ms delay again. This breaks no test. Prefer `<meta name="viewport" content="width=device-width">`. Temporary switch (removed in 1.7):

```js
angular.module('app').config(['$touchProvider', function ($touchProvider) {
  $touchProvider.ngClickOverrideEnabled(true);
}]);
```

```bash
grep -rnE 'ngTouch|angular-touch' src/ package.json
```

### 3. Sanitized HTML loses content

`ngSanitize` now strips SVG unless enabled, and always strips `<use>` elements and `usemap` attributes (`usemap` also goes in 1.2.30).

```bash
grep -rnE '<svg|<use|usemap|enableSvg' src/
```

```js
$sanitizeProvider.enableSvg(true); // in config; lasting option, not a shim
```

Enabling SVG allows click-hijacking overlays from untrusted HTML. Enable it only if needed, and add CSS that contains the SVG, such as `overflow: hidden !important` on it.

### 4. `ngOptions`

- Falsy group keys (`''`, `0`, `false`, `null`) now create option groups. Only `undefined` means no group: map other "no group" values to `undefined`.
- `ng-options` without `ng-model` now throws `ctreq`.

```bash
grep -rnE 'ng-options *=.*group by|<select[^>]*ng-options' src/
```

### 5. ngAria skips native elements

No `aria-*` is added to `a`, `button`, `details`, `input`, `select`, `summary` or `textarea` unless needed, and `aria-multiline` is never added. Fix tests and CSS selectors that expect these attributes; add `aria-multiline="true"` yourself on custom multiline textboxes.

```bash
grep -rnE 'ngAria|aria-|role *= *.textbox' src/
```

## Other breaking changes

| Area | Change | What to do |
| --- | --- | --- |
| `$parse` | new `$locals` name in expressions | an own `$locals` property is now `this.$locals` or `$locals.$locals` |
| ngRoute | route scope gets `$resolve` | if the scope already uses `$resolve`, set `resolveAs` on the route |
| ngMessages | `ngMessage` has priority 1 | custom directives on the same element with priority below 1 now run at transclusion time; give them priority 1+ to keep compile-time behavior |
| ngResource | a promise as action `timeout` logs a warning and is ignored (it did not work) | use `cancellable: true` and `$cancelRequest()` |

```bash
grep -rnE '\$locals|\$resolve|timeout.? *:|ng-message' src/
```

`angular.lowercase` and `angular.uppercase` are deprecated (removed in 1.7). Replace them now with `toLowerCase()` and `toUpperCase()`.

## Only if the app used a 1.5 beta or release candidate

| Change | What to do |
| --- | --- |
| component `controllerAs` default is `$ctrl`, not the component name | rename in templates or set `controllerAs` |
| components are always element directives with isolate scope | use `.directive()` for other shapes |
| component `transclude` defaults to `false` | set `transclude: true` |
| multi-slot `transclude` map is `{ slotName: 'elementName' }` | swap keys and values |

## Prepare for 1.6 while here

On 1.5.11 you can already replace `.success()`/`.error()`, and move to `$onInit`, an explicit `hashPrefix`, and `preAssignBindingsEnabled(false)`. See [to-1.6.md](to-1.6.md).

## See also

- [Previous step: 1.3 to 1.4](to-1.4.md)
- [Next step: 1.5 to 1.6](to-1.6.md)
- [Official migration guide](https://docs.angularjs.org/guide/migration)
