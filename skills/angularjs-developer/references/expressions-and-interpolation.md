# Expressions and interpolation

Use this when a template raises a `$parse` or `$interpolate` error, a value shows or updates wrongly, you use `::`, or `{{ }}` conflicts with another template language.

## Expression or interpolation

| Attribute takes | Examples | Write |
| --- | --- | --- |
| an expression | `ng-if`, `ng-show`, `ng-click`, `ng-repeat`, `ng-model`, `ng-class`, `=`, `<`, `&` bindings | `ng-if="user.name"` |
| a string with interpolation | plain attributes, `ng-src`, `ng-href`, `title`, `@` bindings | `title="{{ user.name }}"` |

Do not put `{{ }}` inside an expression attribute. `ng-if="{{x}}"` and `ng-click="open({{item.id}})"` are syntax errors, and `ng-show="{{x}}"` keeps the first value forever. Write `ng-click="open(item.id)"`.

## What expressions support

Supported: property and index access, function calls, arithmetic, comparison (`===` included), `&& || !`, ternary, assignment (`=`), several statements separated by `;`, object and array literals, filters (`value | name:arg`), `this` (the scope) and `$locals`.

Not supported: `if`, loops, `var`, `new`, function or arrow declarations, regex literals, template literals, `++ --`, `+=`, bitwise operators, the comma operator, `typeof`, `instanceof`, `in`, `delete`, `void`, `**`, `?.`, `??`. A single `|` is always a filter. `++a` and `--a` raise no error (they parse as two unary signs) but change nothing. Globals are not visible: `Math`, `window`, `JSON`, `Date` evaluate to `undefined`. Put such logic in a controller method or a filter.

### Forgiving evaluation

Names resolve on locals, then the scope. Reading through `undefined` or `null` gives `undefined`, and calling a missing function returns `undefined`, so a misspelled name or method shows nothing and raises no error. Calling a value that is not a function does throw. Assigning `a.b.c = 1` creates the missing objects. `+` ignores an `undefined` operand (`'Hi ' + name` gives `'Hi '`; `null` gives `'Hi null'`), and `-` treats it as `0`.

```js
// @example expressions-forgiving
describe('$parse', function () {
  it('tolerates missing values and creates paths', inject(function ($parse) {
    expect($parse('a.b.c')({})).toBeUndefined();
    expect($parse('a.save()')({})).toBeUndefined();
    expect($parse('Math.round(1.5)')({})).toBeUndefined();
    expect($parse('total + tax')({ total: 5 })).toBe(5);
    expect($parse("'Hi ' + name")({})).toBe('Hi ');
    var context = {};
    $parse('form.user.name = "a"')(context);
    expect(context.form.user.name).toBe('a');
    expect(function () { $parse('typeof a'); }).toThrowError(/\$parse:syntax/);
  }));
});
```

## One-time binding `::` (1.3+)

`{{ ::title }}`, `ng-if="::user.isAdmin"`, `ng-repeat="x in ::items"` stop watching once the value is not `undefined` at the end of a digest.

- `null`, `false`, `0` and `''` are final. If data arrives later, the initial value must be `undefined`, not `null` or `[]`.
- An object or array **literal** (`::{ a: x, b: y }`, `::[x, y]`) waits until every member is defined. A variable holding an object is done as soon as the variable is defined.
- `::` freezes the expression result, not the DOM. With `ng-repeat="x in ::items"` rows are not added or removed later, but bindings inside each row still update unless they also use `::`.
- To refresh, recreate the DOM, for example with `ng-if`.
- On `<` and `=` bindings, `::` is written where the component is used: `user="::vm.user"`.

```js
// @example expressions-one-time-literal
describe('one-time literal', function () {
  it('waits for all members, then stops', inject(function ($rootScope) {
    var scope = $rootScope.$new();
    var seen;
    scope.$watch('::{ id: id }', function (value) { seen = value.id; });
    scope.$digest();
    expect(seen).toBeUndefined();
    scope.id = 1;
    scope.$digest();
    scope.id = 2;
    scope.$digest();
    expect(seen).toBe(1);
  }));
});
```

A watch on a literal such as `ng-class="{a: x}"` or `$watch('[a, b]', fn)` fires when a member changes, not on every digest, so literals in templates are safe. Through 1.6.1 there is an exception: a plain `$watch('[a, b]', fn)` whose member is an object or array throws `infdig`; use `$watchGroup` (1.3+) there. A **function** that returns a new literal is unsafe in every version (`infdig`).

## `$event`

`ng-click`, `ng-keydown`, `ng-submit` and the other directives for DOM events provide `$event` as a local: `ng-click="vm.pick(item, $event)"`. `ng-change` does not: there `$event` is `undefined`. It is the jqLite or jQuery event; call `$event.stopPropagation()` or `$event.preventDefault()` on it. It exists only in that attribute, so pass it as an argument. For events without a directive, use `ng-on-<name>` (1.7.3+) or a directive.

## `$parse` and `$eval`

- `scope.$eval(expr, locals)` evaluates a string or a function against the scope.
- `$parse(expr)` returns `getter(context, locals)`. A getter for an assignable path also has `getter.assign(context, value)`.
- To expose a callback attribute in a directive without an isolate scope: `var fn = $parse(attrs.onPick); fn(scope, { item: item });`.
- Expressions are **not sandboxed** (since 1.6). Never build a template or expression from user input, and never compile server HTML that contains user data. See [security.md](security.md).

## Interpolation

`null` and `undefined` render as `''`; arrays and plain objects as JSON; an object with its own `toString` through that method (1.6+). Interpolation inside attributes has these limits:

| Case | Behavior and replacement |
| --- | --- |
| `disabled="{{x}}"`, `checked`, `required`, `readonly`, `selected`, `open` | the attribute's presence alone takes effect: use `ng-disabled="x"` and friends |
| `src="{{x}}"`, `href="{{x}}"` | the browser may request or follow the literal text before AngularJS replaces it: use `ng-src`, `ng-href`, `ng-srcset` |
| `onclick="{{x}}"` and other `on*` | throws `$compile:nodomevents`: use `ng-click` or `ng-on-*` |
| `<select multiple="{{x}}">` | throws `$compile:selmulti` |
| resource URLs (`src` of `iframe`, `embed`, `script`; `form action`; `link href`) | one expression only, no surrounding text (`noconcat`, in newer versions nested inside `interr`), and the URL must pass the `$sce` resource URL policy: build it in code. `object data="{{x}}"` is **not** checked: never put untrusted data there |
| SVG geometry (`cx`, `d`, `viewBox`) | use `ng-attr-cx`; write `ng-attr-view_box` for `viewBox` |
| `style="{{x}}"` together with `ng-style` | they overwrite each other: use `ng-style` |

`ng-attr-name="{{x}}"` adds the attribute only when every expression in it is defined, which also suits optional attributes such as `aria-label`. `ng-prop-name="expr"` (1.7.3+) sets a DOM property and takes an expression, not `{{ }}`.

In JavaScript, `$interpolate('Hi {{name}}')({ name: 'a' })` returns the string. `$interpolate(text, true)` returns `undefined` when there is nothing to interpolate. The third argument names an `$sce` context that the values must satisfy.

### Internet Explorer

AngularJS 1.3 to 1.8 supports IE 9 to 11; IE 8 needs 1.2. In IE the browser changes some attributes before AngularJS reads them:

| Instead of | Write |
| --- | --- |
| `style="{{ css }}"` | `ng-style` |
| `<button type="{{ t }}">` | `ng-attr-type="{{ t }}"` |
| `<progress value="{{ v }}">` | `ng-attr-value="{{ v }}"` |
| `<textarea placeholder="{{ p }}">` | `ng-attr-placeholder="{{ p }}"` |

Do not name a binding `disabled` on a component that contains inputs: IE 11 then disables the inputs and shows wrong values. Use a name such as `is-disabled`. Responses to GET may be cached by IE unless the server sends `Cache-Control: no-cache`.

## Custom symbols

For pages rendered by a server template engine that also uses `{{ }}`:

```js
angular.module('app').config(['$interpolateProvider', function ($interpolateProvider) {
  $interpolateProvider.startSymbol('[[').endSymbol(']]');
}]);
```

This applies to the whole app. In directive and component templates (`template`, `templateUrl`) AngularJS replaces `{{` and `}}` with the custom symbols, so third-party directives keep working, unless such a template contains the new symbols as ordinary text (`[[1]]` with the setting above). Nothing is replaced in the page itself, `ng-include`, route templates or strings passed to `$compile` or `$interpolate`: write the custom symbols there.

To show literal braces, put `ng-non-bindable` on the element. The escape `\{\{ text \}\}` (1.3+) works only when the same text node or attribute also contains a real expression; otherwise the backslashes stay visible.

## Pitfalls

- A function call in a template runs on every digest, at least twice after a change. Keep it cheap, or precompute.
- A primitive assigned in a child scope shadows the parent's: `ng-click="open = true"` inside `ng-if` changes only the child.
- `ng-init` is for aliasing in `ng-repeat` and similar; initialize data in the controller.
- Text from `{{ }}` is escaped. Use `ng-bind-html` with `ngSanitize` for markup.

## See also

- [Scopes and digest](scopes-and-digest.md)
- [Built-in directives](built-in-directives.md)
- [Filters](filters.md)
- [Security](security.md)
- [Official expression guide](https://docs.angularjs.org/guide/expression)
- [Official interpolation guide](https://docs.angularjs.org/guide/interpolation)
