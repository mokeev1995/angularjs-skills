# Built-in directives

Use this when an `ng-*` directive misbehaves, or before combining several on one element.

## Priority and scope

| Directive | Priority | Element handling | Scope |
| --- | --- | --- | --- |
| `ng-non-bindable` | 1000, terminal | content is not compiled | none |
| `ng-repeat` | 1000, terminal | removed and cloned | new per item |
| `ng-switch-when`, `-default` | 1200 | removed and cloned | new |
| `ng-if` | 600, terminal | removed and cloned | new |
| `ng-controller` | 500 | | new |
| `ng-init` | 450 | runs in pre-link | none |
| `ng-include` | 400, terminal | removed and cloned | new per load |
| `ng-ref` | -1 | | none |

On one element, higher priority wins: in `ng-repeat` plus `ng-if`, the condition is tested per item. To test once for the whole list, wrap it in an element with `ng-if`. In `ng-controller` plus `ng-if`, no controller exists while the condition is false, and the condition cannot read that controller.

Most of these create child scopes, so bind `ng-model` through an object. See [scopes-and-digest.md](scopes-and-digest.md).

## ngRepeat

```text
item in items | filter:q as results track by item.id
(key, value) in object
```

The order is fixed: collection and filters, then `as`, then `track by` last. `results` holds the filtered list, for a "no matches" message.

| Variable | Meaning |
| --- | --- |
| `$index` | position in the **rendered** list, after `orderBy` and `filter` |
| `$first`, `$middle`, `$last`, `$even`, `$odd` | booleans |

- Pass the object to handlers, `remove(item)`, not `remove($index)`: the index does not match the source array once it is filtered or sorted.
- Without `track by`, items are tracked by identity and objects get a `$$hashKey` property. Reloading the data rebuilds every row. `angular.toJson` omits `$$hashKey`; `JSON.stringify` does not.
- Duplicate keys throw `[ngRepeat:dupes]`. For repeated primitives use `track by $index`.
- `track by $index` keeps the DOM and scope of each *position*. After a removal or re-sort, `ng-init` values, `::` bindings, input state and child components stay at the old position. Prefer a unique id.
- Objects iterate in enumeration order; keys starting with `$` are skipped. `filter` and `orderBy` do not accept objects.
- For sibling elements use `ng-repeat-start` on the first and `ng-repeat-end` on the last.

```js
// @example built-in-directives-repeat-index
describe('track by $index', function () {
  it('keeps position state when data moves', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.items = [{ id: 1 }, { id: 2 }];
    function render(track) {
      return $compile('<ul><li ng-repeat="item in items track by ' + track + '" ' +
        'ng-init="first = item.id">{{ first }}/{{ item.id }};</li></ul>')(scope);
    }
    var byIndex = render('$index');
    var byId = render('item.id');
    scope.$digest();
    scope.items = [{ id: 2 }];
    scope.$digest();
    expect(byIndex.text()).toBe('1/2;');
    expect(byId.text()).toBe('2/2;');
  }));
});
```

## ngIf, ngShow, ngHide

`ng-if` removes and recreates DOM, scope, controllers and watchers: state inside is lost, and `$onInit` runs again. `ng-show`/`ng-hide` only toggle the `ng-hide` class: everything stays alive and keeps validating. Use `ng-if` for expensive or permission-gated content (server checks still required), `ng-show` for frequent toggling or to keep state. Do not override `.ng-hide` with `display: ... !important`.

## ngSwitch

`ng-switch="expr"` with `ng-switch-when="value"` and `ng-switch-default`. The `when` value is a literal string, compared with the string form of the expression: `ng-switch-when="1"` matches the number `1`, and `"true"` matches `true`. Several values: `ng-switch-when="a|b" ng-switch-when-separator="|"` (1.5.10+).

## ngInclude

`ng-include="'partials/a.html'"` takes an **expression**: quote a literal path. It creates a child scope, supports `onload="fn()"` and `autoscroll`, and emits `$includeContentRequested`, `$includeContentLoaded` and `$includeContentError`. A falsy value removes the content. Cross-origin URLs are blocked with `$sce:insecurl`; see [security.md](security.md). Never build the path from user input.

## ngInit

Use it only to alias `ng-repeat` variables, such as `ng-init="outer = $index"`, or for server-rendered bootstrap values. It runs once at link time and does not update. Initialize data in the controller.

## ngClass and ngStyle

- `ng-class` accepts a string, an array, or an object: `ng-class="{'is-active': x, disabled: y}"`. Quote keys that contain `-`. Do not combine it with an interpolated `class="a {{ b }}"`: when both manage the same class, one removes what the other added.
- `ng-style="{width: w + 'px', 'background-color': c}"`. Include units: jqLite does not add `px`, so `{width: 5}` does nothing without jQuery. It watches keys shallowly.

## Boolean and URL attributes

| Write | Not | Because |
| --- | --- | --- |
| `ng-disabled="busy"` | `disabled="{{ busy }}"` | any `disabled` attribute disables, even `"false"` |
| `ng-checked`, `ng-readonly`, `ng-selected`, `ng-required`, `ng-open` | the same with `{{ }}` | same |
| `ng-href="/u/{{ id }}"` | `href="/u/{{ id }}"` | the raw braces are a live link until compiled |
| `ng-src="{{ url }}"`, `ng-srcset` | `src="{{ url }}"` | the browser requests the literal `{{url}}` |

`ng-*` boolean attributes take expressions, without braces. They do nothing to block clicks on a `div` or `a`. Do not combine `ng-checked` or `ng-selected` with `ng-model`. `ng-href="/u/{{ id }}"` yields `/u/` while `id` is undefined. When the whole value becomes empty, `ng-href` removes `href`, but `ng-src` leaves the **previous** `src` in place; use `ng-if` to remove the image.

`ng-attr-<name>="{{ v }}"` adds the attribute only when every expression is defined. Use it for SVG (`ng-attr-d`) and `data-*`.

## select and ngOptions

```text
label for item in items
value as label group by g disable when d for item in items track by item.id
label for (key, value) in object
```

(`disable when` is 1.4+.)

- **Value types.** A plain `<option value="1">` yields the string `'1'`; a numeric model `1` does not match it and an extra `?` option appears. Use `ng-options`, or `ng-value="1"` (keeps the type in 1.6+; a string before).
- **Empty option.** Add `<option value="">Choose</option>`. It is selected when the model is `null` or `undefined`.
- **`track by` with `value as`** does not work when `value` is a property: the `track by` expression is also applied to the model value. Use `item.id as item.name for item in items` (model is the id), or `item.name for item in items track by item.id` (model is the object).
- With `track by`, choosing an option assigns a **copy** of the item to the model. Look up the original by id if identity matters.
- Without `track by`, an object model must be the same reference as one in the list.
- `multiple` models are arrays.

```js
// @example built-in-directives-options
describe('ngOptions', function () {
  it('breaks "as" with track by, and copies with track by', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.items = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }];
    scope.id = 2;
    scope.obj = { id: 2 };
    var broken = $compile('<select ng-model="id" ' +
      'ng-options="i.id as i.name for i in items track by i.id"></select>')(scope);
    var works = $compile('<select ng-model="obj" ' +
      'ng-options="i.name for i in items track by i.id"></select>')(scope);
    scope.$digest();
    expect(broken[0].options[broken[0].selectedIndex].value).toBe('?');
    var select = works[0];
    expect(select.options[select.selectedIndex].text).toBe('b');
    works.val('1').triggerHandler('change');
    expect(scope.obj).toEqual(jasmine.objectContaining({ name: 'a' }));
    expect(scope.obj).not.toBe(scope.items[0]);
  }));
});
```

## ngBind, ngBindHtml, ngCloak, ngNonBindable

- `ng-bind="x"` sets text, escaped, and never flashes `{{ }}`.
- `ng-bind-html="x"` needs `ngSanitize` or a value from `$sce.trustAsHtml`, else `$sce:unsafe`. Directives inside the HTML are not compiled. See [security.md](security.md).
- `ng-cloak` hides until compiled. Its CSS rule comes with `angular.js`, so if the script loads at the end of the body, add the rule `[ng-cloak] { display: none !important; }` to your own CSS in the head.
- `ng-non-bindable` leaves content uncompiled, for showing literal `{{ }}`. It is not a way to make server-rendered user input safe; see [security.md](security.md).

## ngRef (1.7.1+)

`<user-card ng-ref="$ctrl.card">` stores the component's controller; a plain element gives its jqLite wrapper. For an attribute directive's controller add `ng-ref-read="ngModel"`; `ng-ref-read="$element"` forces the element. It is set to `null` when the node is removed. It assigns on the current scope, so use a dotted path.

## ngProp and ngOn (1.7.3+)

`ng-prop-value="x"` sets a DOM property; `ng-on-value-changed="fn($event)"` listens for any DOM event, useful for custom elements. HTML lowercases names, so write `_` before a capital: `ng-prop-inner_h_t_m_l`. Event handler properties are refused (`$compile:nodomevents`).

## Events

`ng-click`, `ng-dblclick`, `ng-mouse*`, `ng-key*`, `ng-submit`, `ng-focus`, `ng-blur`, `ng-copy`, `ng-cut`, `ng-paste`, `ng-change` (needs `ng-model`). The expression gets `$event` (not for `ng-change`): `ng-click="open(item, $event)"`.

- There is no `ng-load`, `ng-error` or `ng-scroll`: use `ng-on-*` or a directive.
- `ng-focus` and `ng-blur` fired during a digest run through `$evalAsync`.
- Use `ng-submit` on a `form` without `action`, not `ng-click` on the submit button. Putting the same handler on both runs it twice.

## Pitfalls

- `ng-if` and `ng-show` expressions follow JavaScript truthiness (1.3+): `"false"` and `"0"` strings are true. In 1.2 they are false, as are `"no"`, `"n"`, `"f"` and `"[]"`.
- `ng-model` inside `ng-include`, `ng-if` or `ng-repeat` on a plain name writes to the child scope.
- `ng-repeat` with `ng-include` on one element loads the template per item; `ng-repeat` with `ng-controller` creates one controller per item.

## See also

- [Directives](directives.md)
- [Filters](filters.md)
- [Expressions and interpolation](expressions-and-interpolation.md)
- [Forms and validation](forms-and-validation.md)
- [Performance and production](performance-and-production.md)
- [Official API index](https://docs.angularjs.org/api/ng/directive)
