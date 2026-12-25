# Filters

Use this when a filter gives unexpected output, when writing a custom filter, or when a filter causes slowness or `infdig`.

## Syntax

```html
{{ value | name:arg1:arg2 | other }}
<li ng-repeat="u in users | filter:q | orderBy:'name' track by u.id">
```

In code: `$filter('orderBy')(array, 'name')`, or inject `orderByFilter`.

## Built-ins

| Filter | Arguments after the input |
| --- | --- |
| `filter` | `expression : comparator : anyPropertyKey` (3rd is 1.5.8+) |
| `orderBy` | `expression : reverse : comparator` (3rd is 1.5.7+) |
| `limitTo` | `limit : begin` (`begin` 1.4+) |
| `date` | `format : timezone` (`timezone` 1.3+) |
| `number` | `fractionSize` |
| `currency` | `symbol : fractionSize` (`fractionSize` 1.3+) |
| `json` | `spacing` (default 2) |
| `lowercase`, `uppercase` | none |

## filter

Works on arrays and array-likes; an object throws `filter:notarray`.

| Expression | Matches |
| --- | --- |
| string, number, boolean | any property at any depth contains it, case-insensitively; `$`-prefixed keys skipped |
| `'!text'` | items that do not match `text` |
| `{ name: q }` | that property |
| `{ $: q }` | any property |
| `function (value, index, array)` | items for which it returns true |

Comparator `true` uses `angular.equals` (exact, case-sensitive). A function is `function (actual, expected)`.

Traps:

- Matching is by substring: `{ id: 1 }` also matches `11` and `21`. Use `filter:{id: id}:true`.
- A pattern value of `undefined` is ignored, but `''` rejects items whose property is missing or `null`, and `null` matches **only** `null`. A `<select>` with an empty option sets `null`. Delete the key or set `undefined` to mean "no filter".

```js
// @example filters-filter-traps
describe('filter', function () {
  it('substring, empty string and null', inject(function ($filter) {
    var filter = $filter('filter');
    var list = [{ id: 1, tag: 'x' }, { id: 21, tag: null }];
    expect(filter(list, { id: 1 }).length).toBe(2);
    expect(filter(list, { id: 1 }, true).length).toBe(1);
    expect(filter(list, { tag: undefined }).length).toBe(2);
    expect(filter(list, { tag: '' }).length).toBe(1);
    expect(filter(list, { tag: null })).toEqual([list[1]]);
  }));
});
```

## orderBy

The expression is a property name string (`'name'`, `'-age'` descending, `'user.name'`), a getter function, or an array of those.

- Quote names in templates: `orderBy:'name'`. `orderBy:name` sorts by the value of the scope variable `name`.
- A name with spaces or dashes needs inner quotes: `orderBy:'"first name"'`.
- `reverse` is tested for truthiness: the string `'false'` reverses.
- Sorting is stable (1.4.4+; with a custom comparator that returns 0, 1.6.5+), but `reverse` also reverses the order of ties. `'-name'` does not. Strings are compared case-insensitively by code unit, not by locale, so accented letters sort after `z`. Numeric strings sort as text (`'10'` before `'9'`).
- `null` and `undefined` sort last (changed in 1.7), or first with `reverse`.
- A custom comparator receives `{ value, type, index }` objects, not the raw values. It also gets the numeric indexes of tied items, so comparing `String(a.value)` puts item 10 before item 2. Handle non-strings separately:

```js
// @example filters-order-by
describe('orderBy', function () {
  it('uses a locale comparator', inject(function ($filter) {
    var byLocale = function (a, b) {
      var aText = a.type === 'string';
      var bText = b.type === 'string';
      if (aText && bText) { return a.value.localeCompare(b.value); }
      if (aText !== bText) { return aText ? -1 : 1; }   // null, undefined last
      return a.index - b.index;
    };
    var list = [{ n: 'zoo' }, { n: 'éclair' }, { n: 'apple' }];
    var names = function (items) { return items.map(function (i) { return i.n; }); };
    expect(names($filter('orderBy')(list, 'n'))).toEqual(['apple', 'zoo', 'éclair']);
    expect(names($filter('orderBy')(list, 'n', false, byLocale))).toEqual(['apple', 'éclair', 'zoo']);
    expect($filter('orderBy')(['10', '9'], '+')).toEqual(['10', '9']);
  }));
});
```

## limitTo

Works on arrays, strings and numbers (converted to string). A negative limit takes from the end. A limit that is `undefined` or not a number returns the input **unchanged**, not empty.

## date

Input: `Date`, milliseconds (number or digit string), or an ISO 8601 string. Anything else, including `'12/31/2020'`, is returned as is.

- Seconds-based epoch values need `* 1000`, or you get 1970.
- A date-only string `'2020-03-01'` is parsed as **local** midnight, unlike `new Date('2020-03-01')`, which is UTC.
- Put literal text in single quotes; `''` is a quote character: `"h 'o''clock'"`. Unknown letters such as `YYYY` and `DD` are printed as they are.
- Named formats: `medium`, `short`, `fullDate`, `longDate`, `mediumDate` (default), `shortDate`, `mediumTime`, `shortTime`. They come from `$locale`; see [i18n.md](i18n.md).
- `timezone` takes offsets such as `'+0530'` or `'UTC'`. IANA names (`'Europe/Paris'`) are not supported and are silently ignored, leaving local time.

| Token | Output | Token | Output |
| --- | --- | --- | --- |
| `yyyy`, `yy`, `y` | 2024, 24, 2024 | `HH`, `H` | hour 00-23, 0-23 |
| `MMMM`, `MMM`, `MM`, `M` | January, Jan, 01, 1 | `hh`, `h` | hour 01-12, 1-12 |
| `LLLL` (1.5.1+) | month name standing alone (some languages) | `mm`, `m` | minutes |
| `dd`, `d` | day of the month 03, 3 | `ss`, `s`, `sss` | seconds; milliseconds 007 |
| `EEEE`, `EEE` | Wednesday, Wed | `a` | AM or PM |
| `ww`, `w` | ISO week 01, 1 | `Z` | offset such as `+0300` |
| `G`, `GG`, `GGG`; `GGGG` | AD; Anno Domini | | |

In `en-us`: `medium` is `MMM d, y h:mm:ss a`, `short` is `M/d/yy h:mm a`, `fullDate` is `EEEE, MMMM d, y`, `longDate` is `MMMM d, y`, `mediumDate` is `MMM d, y`, `shortDate` is `M/d/yy`, `mediumTime` is `h:mm:ss a`, `shortTime` is `h:mm a`.

## number, currency, json

- `number` and `currency` return `''` for non-numeric input, `0` for an empty string, and pass `null`/`undefined` through. Numeric strings are accepted. The result is a string; do not calculate with it.
- `number` without `fractionSize` shows at most the locale's maximum (3 in `en-us`).
- `currency` uses the locale's symbol (`$` by default) whatever the data's currency is. Pass the symbol: `price | currency:'€'`.
- `json` omits `$$`-prefixed keys.

## Custom filters

```js
angular.module('app').filter('initials', [function () {
  return function (name, separator) {
    if (!name) { return ''; }
    return name.split(' ').map(function (w) { return w.charAt(0); }).join(separator || '');
  };
}]);
```

The name must be a valid identifier (no `-` or `.`). Handle `undefined` input: filters run before data arrives. Never modify the input.

### When a filter runs

In `{{ }}`, `ng-bind`, `ng-if`, `ng-class` and `<` bindings, a filter with primitive or `Date` input and arguments re-runs only when one of them changes (1.3+; 1.2 runs it on every digest). It runs on **every** digest when an input or argument is another object or an array, and always when it is applied directly to the `ng-repeat` or `$watchCollection` expression.

So a filter that reads anything else (a service value, the current language, the time) may not update unless you set `$stateful`, which runs it on every digest. Prefer passing the dependency as an argument.

```js
// @example filters-stateful
angular.module('filtersStateful', [])
  .value('settings', { unit: 'm' })
  .filter('unit', ['settings', function (settings) {
    return function (value) { return value + settings.unit; };
  }])
  .filter('liveUnit', ['settings', function (settings) {
    function liveUnit(value) { return value + settings.unit; }
    liveUnit.$stateful = true;
    return liveUnit;
  }]);
describe('$stateful', function () {
  beforeEach(module('filtersStateful'));
  it('is needed when output depends on outside state', inject(function ($compile, $rootScope, settings) {
    var scope = $rootScope.$new();
    scope.n = 1;
    var element = $compile('<p>{{ n | unit }} {{ n | liveUnit }}</p>')(scope);
    scope.$digest();
    settings.unit = 'ft';
    scope.$digest();
    expect(element.text()).toBe('1m 1ft');
  }));
});
```

### Filters that create objects

A filter may return a new **array** to `ng-repeat`, which compares items shallowly (`filter` and `orderBy` do). Returning new **objects** inside it on each run, such as grouping into `[{ key, items }]`, causes `[$rootScope:infdig]`. So does feeding a `<` binding or `$watch` with a filter that receives an object or array and returns a new one. Compute such values in the controller when the data changes.

## Cost in lists

`filter` and `orderBy` in `ng-repeat` re-run on each digest because their input is an array. For large lists, compute in the controller and bind the result:

```js
vm.update = function () {
  vm.visible = $filter('orderBy')($filter('filter')(vm.users, { name: vm.q }), 'name');
};
```

```html
<input ng-model="$ctrl.q" ng-change="$ctrl.update()">
<li ng-repeat="u in $ctrl.visible track by u.id">{{ ::u.joined | date:'shortDate' }}</li>
```

Call `update()` after every data change too.

## Pitfalls

- A filter inside `ng-click` or other event expressions works, but logic there belongs in the controller.
- `| filter` or `| orderBy` shifts `$index`; see [built-in-directives.md](built-in-directives.md).
- `uppercase` changes displayed text only; the model keeps its value.

## See also

- [Built-in directives](built-in-directives.md)
- [Expressions and interpolation](expressions-and-interpolation.md)
- [i18n](i18n.md)
- [Performance and production](performance-and-production.md)
- [Official filter guide](https://docs.angularjs.org/guide/filter)
