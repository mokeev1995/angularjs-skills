# Forms and validation

Use this for form state, built-in validators, error display, submit and reset, and `ng-model-options`. For `NgModelController`, custom validators and custom controls see [custom-inputs.md](custom-inputs.md).

## Default pattern

```html
<form name="$ctrl.form" novalidate ng-submit="$ctrl.save()">
  <input type="email" name="email" ng-model="$ctrl.user.email" required>
  <div ng-messages="$ctrl.form.email.$error"
       ng-if="$ctrl.form.$submitted || $ctrl.form.email.$touched">
    <p ng-message="required">Email is required.</p>
    <p ng-message="email">Enter a valid email.</p>
  </div>
  <button type="submit">Save</button>
</form>
```

```js
vm.save = function () {
  if (!vm.form.$valid) { return; }   // false while async validators are pending, too
  // ...
};
```

- `name` on the form publishes its `FormController` on the scope under that expression. `name` on a control publishes its `NgModelController` as a property of the form. Without `name` the control still counts toward form validity.
- In a component, `$ctrl.form` and its controls exist from `$postLink` (1.5.3+), not in `$onInit`.
- Add `novalidate`. AngularJS does not add it, and without it the browser's own validation can block the submit event, so `ng-submit` never runs and `$submitted` stays `false`.
- AngularJS does not stop an invalid form from submitting. Check `form.$valid` in the handler. `form.$invalid` is `undefined`, not `true`, while anything is pending.
- Without an `action` attribute the page does not reload. Use `ng-submit` on the form or `ng-click` on the submit button, not both. `ng-click` runs before pending `ng-model-options` updates are committed; `ng-submit` runs after.

## State and classes

| Controller property | CSS class | Meaning |
| --- | --- | --- |
| `$valid` / `$invalid` | `ng-valid` / `ng-invalid`, plus `ng-valid-<key>` / `ng-invalid-<key>` | both properties `undefined` while pending |
| `$pending` | `ng-pending` | async validators running |
| `$pristine` / `$dirty` | `ng-pristine` / `ng-dirty` | the user has changed the value |
| `$untouched` / `$touched` (controls) | `ng-untouched` / `ng-touched` | the control has lost focus |
| `$submitted` (forms) | `ng-submitted` | a submit was attempted, valid or not |
| (controls) | `ng-empty` / `ng-not-empty` (1.5+) | `$isEmpty($viewValue)` |

Keys are dash-cased in class names (`myRule` gives `ng-invalid-my-rule`). Programmatic model changes do not make a control dirty.

`$error` differs between levels:

- control: `{ required: true }`
- form: `{ required: [controllerA, childForm] }`. A nested form appears as one entry (its `FormController`), not as its leaf controls. Recurse into entries that have `$getControls` (1.7.3+) or their own `$error`.

## Form methods

| Method | Effect on the form and, recursively, its controls |
| --- | --- |
| `$setPristine()` | clears `$dirty` and `$submitted`; values and `$touched` stay |
| `$setUntouched()` | clears `$touched`; nothing else |
| `$setSubmitted()` | sets `$submitted`; since 1.7 it goes to the root form and marks the whole tree |
| `$commitViewValue()` | commits values held back by `updateOn` or `debounce` |
| `$rollbackViewValue()` | discards held-back values and re-renders |

None of them resets the model.

### Reset

Assigning the model is not enough for an invalid control. Its model value is already `undefined`, so assigning `undefined` (or a fresh `{}`) is not a change, and the rejected text stays on screen. Assign `null` or `''`.

For `number` and date inputs this clears the error but not text the browser itself could not parse (such as `1e`): the DOM value already reads as `''`, so `$render` writes nothing. Also set the element's `value` to `''` from a directive.

```js
// @example forms-validation-reset
describe('resetting an invalid control', function () {
  it('needs a value that differs from undefined', inject(function ($compile, $rootScope) {
    $rootScope.m = {};
    var el = $compile('<form name="f"><input name="n" type="email" ng-model="m.email"></form>')($rootScope);
    var input = el.find('input');
    input.val('bad').triggerHandler('change');
    expect($rootScope.f.$error.email[0]).toBe($rootScope.f.n);

    $rootScope.m = {};
    $rootScope.f.$setPristine();
    $rootScope.f.$setUntouched();
    $rootScope.$digest();
    expect(input.val()).toBe('bad');

    $rootScope.m = { email: null };
    $rootScope.$digest();
    expect(input.val()).toBe('');
    expect($rootScope.f.$valid).toBe(true);
  }));
});
```

## Nested forms and repeated rows

`<form>` cannot be nested in HTML. Use `ng-form`. A child form's validity and `$dirty` propagate to the parent. For rows, give each row its own `ng-form`; the same `name` is safe because `ng-repeat` creates a scope per row.

```html
<form name="order" novalidate>
  <div ng-repeat="line in lines track by line.id" ng-form="row">
    <input type="number" name="qty" ng-model="line.qty" min="1" required>
    <span ng-show="row.qty.$error.min">At least 1.</span>
  </div>
</form>
```

Interpolated names (`name="qty_{{$index}}"`, 1.3+) work, and the control is renamed on the form when the value changes; read them with `order['qty_' + $index]`.

## Input types

| Type | Model value | Notes |
| --- | --- | --- |
| `text`, `textarea`, `password`, `search` | string | trimmed unless `ng-trim="false"`; passwords are never trimmed |
| `number`, `range` | number | a string model throws `[ngModel:numfmt]`; empty number input gives `null`; `range` writes its own default (the midpoint) into an empty model and becomes dirty |
| `date`, `time`, `datetime-local`, `month`, `week` | `Date` | a string model throws `[ngModel:datefmt]`; convert JSON strings to `Date` when loading; empty gives `null` |
| `email`, `url` | string | AngularJS regex, looser or stricter than the server's |
| `checkbox` | `true`/`false`, or `ng-true-value` / `ng-false-value` (constant expressions only) | `required` means it must be checked |
| `radio` | the `value` string | use `ng-value` for numbers, booleans, objects |
| `file` | not supported by `ng-model` | listen for `change` in a directive |

**Select:** use `ng-options` (or `ng-value` on `option`) for non-string values; a plain `<option value="1">` gives the string `"1"`, and a numeric model then selects nothing. An unmatched model adds a blank "unknown" option. `<option value="">` is the empty choice: selecting it gives `null` with `ng-options`, but `''` with plain `<option>` elements. See [built-in-directives.md](built-in-directives.md).

## Built-in validators

| Attribute | Error key | Behavior |
| --- | --- | --- |
| `required`, `ng-required` | `required` | uses `$isEmpty`: `''`, `null`, `undefined`, `NaN` (empty array for `multiple` and `ng-list`) |
| `ng-minlength`, `minlength` | `minlength` | string length of the view value; empty passes |
| `ng-maxlength`, `maxlength` | `maxlength` | the native `maxlength` attribute also stops typing; `ng-maxlength` only invalidates; negative or non-number means no limit |
| `pattern`, `ng-pattern` | `pattern` | strings are anchored with `^...$`; a `RegExp` or `/.../` is used as written, so anchor it yourself and do not use the `g` flag |
| `min`/`ng-min`, `max`/`ng-max` | `min`, `max` | number and date types; `range` supports only `min`/`max` |
| `step`/`ng-step` | `step` | number, and `range` with `step` only; counted from `min`, else 0 |

- Text that the type cannot parse sets the parse key (`number`, `date`, `datetimelocal`, `time`, `week`, `month`) and skips the other validators, so `required` is not reported.
- `range` adjusts the value to fit `min`/`max` in the browser, so those errors do not appear.
- **An invalid value typed by the user sets the model to `undefined`** (not the typed text, not the old value). Code that reads the model must handle that, or set `ng-model-options="{ allowInvalid: true }"`.
- A value assigned by code is kept even if invalid. A later revalidation that turns a valid control invalid (for example `min` changes) sets the model to `undefined`.

## ngModelOptions

Applies to the element's `ng-model`, and to all descendants without their own options. It is evaluated once, so later changes to the object do nothing (`$overrideModelOptions`, 1.6.2+).

| Option | Meaning |
| --- | --- |
| `updateOn` | space-separated DOM events; include `default` to keep the normal ones, otherwise only the listed events commit |
| `debounce` | milliseconds, or per event: `{ default: 500, blur: 0 }`; `'*'` is the fallback (1.7+) |
| `allowInvalid` | write invalid values to the model |
| `getterSetter` | the `ng-model` expression is a function called with no argument to read and one to write |
| `timezone` | zone for date inputs: `'UTC'` or an offset such as `'+0500'`; IANA names are not understood |
| `timeSecondsFormat`, `timeStripZeroSeconds` (1.7.3+) | how `time` and `datetime-local` print seconds |

A nested `ng-model-options` replaces the outer one. To inherit (1.6+), use `'$inherit'` per key or `{ '*': '$inherit', debounce: 0 }`.

With `updateOn` or `debounce`, call `control.$rollbackViewValue()` before changing the model in code, or the pending value overwrites it. In tests, `$timeout.flush()` runs debounces.

## ngMessages

Load `angular-messages.js` and depend on `ngMessages`.

- Shows the first matching message **in DOM order**, not in `$error` order. Put `required` first.
- `ng-messages-multiple` shows all matches.
- `ng-message="minlength, maxlength"` covers several keys; `ng-message-exp="rule.key"` takes a dynamic key.
- `ng-message-default` (1.7.1+) shows when an error exists and no message matches.
- `<div ng-messages-include="messages.html"></div>` inserts shared messages at that position, so local overrides go **above** the include.
- It does not check `$touched` or `$submitted`; add that condition yourself.

## Server-side errors

Set a key with `$setValidity`, and clear it on the next edit; the built-in pipeline never clears keys it does not own, so the form stays invalid otherwise.

```js
// @example forms-validation-server-error
describe('server error', function () {
  it('is cleared when the user edits', inject(function ($compile, $rootScope) {
    $rootScope.m = { login: 'bob' };
    $compile('<form name="f"><input name="login" ng-model="m.login"></form>')($rootScope);
    $rootScope.$digest();
    var control = $rootScope.f.login;
    control.$setValidity('server', false); // in the .catch() of the save request
    control.$viewChangeListeners.push(function () { control.$setValidity('server', null); });
    expect($rootScope.f.$invalid).toBe(true);
    control.$setViewValue('rob');
    expect($rootScope.f.$valid).toBe(true);
  }));
});
```

A `$viewChangeListeners` entry runs only when the model value changes. If the field has other validators that keep the model `undefined`, clear the key in a `$parsers` function instead: add it with `unshift`, so that it runs before a parser that fails, and return the value.

## Pitfalls

- `ng-model="name"` inside `ng-if`, `ng-repeat` or `ng-include` writes to the child scope. See [scopes-and-digest.md](scopes-and-digest.md).
- Removing a control with `ng-if` removes it from form validity; hiding it with `ng-show` does not, so a hidden `required` field keeps the form invalid. Use `ng-required` or `ng-if`.
- Radios that share a `name` publish only one controller on the form.
- A button without `type="button"` inside a form submits it.
- `ng-change` does not run when code changes the model. It does run when revalidation (for example a changed `min`) writes the model.

## See also

- [Custom inputs](custom-inputs.md)
- [Accessibility](accessibility.md)
- [Built-in directives](built-in-directives.md)
- [Official forms guide](https://docs.angularjs.org/guide/forms)
- [`ngMessages` API](https://docs.angularjs.org/api/ngMessages/directive/ngMessages)
