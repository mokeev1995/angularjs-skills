# API: built-in directives, inputs, form controllers

Complete list of `ng` directives with their arguments, all input attributes and formats, and every member of the form controllers. Use this to look up a name or a format; behavior and traps are in [built-in-directives.md](built-in-directives.md), [forms-and-validation.md](forms-and-validation.md) and [custom-inputs.md](custom-inputs.md).

Any directive can also be written with a `data-` or `x-` prefix, or with `:` or `_` instead of `-`. Restrict letters: `E` element, `A` attribute, `C` class, `M` comment. The default priority is 0.

## Structure and output

| Directive | Restrict, priority | Arguments |
| --- | --- | --- |
| `ng-app`, `ng-strict-di`, `ng-jq`, `ng-csp` | attributes read at startup | `ng-csp` may be `no-unsafe-eval` or `no-inline-style` |
| `ng-controller` | A, 500 | `Name` or `Name as alias` |
| `ng-init` | AC, 450 | statements |
| `ng-repeat` | A, 1000 | `item in list`, `(key, value) in map`, then optionally `\| filters`, `as alias`, `track by expr`, in that order. Pairs with `-start` and `-end` |
| `ng-if` | A, 600 | expression; `-start`/`-end` |
| `ng-show`, `ng-hide` | A | expression; `-start`/`-end` |
| `ng-switch` | EA | `ng-switch="expr"` or `<ng-switch on="expr">` |
| `ng-switch-when`, `ng-switch-default` | AC, 1200 | a literal string, not an expression; `ng-switch-when-separator="\|"` (1.5.10+) allows several values |
| `ng-include` | ECA, 400 | `ng-include="expr"` or `src="expr"`; `onload="expr"`; `autoscroll` (empty: always scroll; with an expression: when truthy) |
| `ng-transclude` | EAC | slot name in `ng-transclude="slot"` or `ng-transclude-slot="slot"` |
| `ng-bind` | AC | expression; output is text |
| `ng-bind-template` | A | text with several `{{ }}` |
| `ng-bind-html` | A | expression; sanitized or trusted HTML |
| `ng-non-bindable` | AC, 1000 | none |
| `ng-cloak` | AC | none |
| `ng-class`, `ng-class-odd`, `ng-class-even` | AC | string, array, or `{class: condition}`; an array may contain objects. Odd and even work only with `ng-repeat` |
| `ng-style` | AC | object of CSS properties |
| `ng-pluralize` | EA | `count`, `when="{'0': '...', one: '...', other: '{} ...'}"`, `offset`, or `when-one="..."` attributes |
| `ng-ref`, `ng-ref-read` (1.7.1+) | A, -1 | assignable name; `$element` or a directive name |
| `ng-prop-*`, `ng-on-*` (1.7.3+) | A, 100 | expression for a DOM property; statements for an event, `$event` available. Write an uppercase letter as `_x`: `ng-prop-value_as_number` |
| `<script type="text/ng-template" id="name.html">` | E | puts its content into `$templateCache` under `id` |
| `<a>` | E | prevents the default action when it has no `href` |

`ng-include` events: `$includeContentRequested` and `$includeContentError` are emitted on the outer scope, `$includeContentLoaded` on the new scope; all receive `(event, src)`.

## Attributes and events

- `ng-href`, `ng-src`, `ng-srcset`: priority 99, take text with `{{ }}`.
- `ng-disabled`, `ng-checked`, `ng-readonly`, `ng-selected`, `ng-open`: priority 100, take an expression. For any other attribute use `ng-attr-name="{{ value }}"`: it is omitted while a value in it is `undefined`.
- Mouse: `ng-click`, `ng-dblclick`, `ng-mousedown`, `ng-mouseup`, `ng-mouseover`, `ng-mouseenter`, `ng-mouseleave`, `ng-mousemove`. Keyboard: `ng-keydown`, `ng-keyup`, `ng-keypress`. Other: `ng-submit`, `ng-focus`, `ng-blur`, `ng-copy`, `ng-cut`, `ng-paste`. Each takes statements with `$event`. For other events use `ng-on-*` or a directive.

## Input types

Common attributes: `ng-model` (required for everything below), `name`, `required`, `ng-required`, `ng-change`, `ng-model-options`. A plain attribute with `{{ }}` and its `ng-` form with an expression are equivalent. All constraints below set the error key of the same name.

| Type | Extra attributes | Parse error key |
| --- | --- | --- |
| `text`, `search`, `tel`, `password`, `textarea` | `ng-minlength`, `ng-maxlength`, `pattern`, `ng-pattern`, `ng-trim` | |
| `email`, `url` | the same | keys `email`, `url` (validators) |
| `number` | `min`, `max`, `step`, their `ng-` forms, and the text attributes | `number` |
| `range` (1.5.9+) | `min`, `max`, `step` only as plain attributes or `{{ }}`, not the `ng-` forms. Browsers that support `range` clamp the value, so no error key appears | `number` |
| `date`, `datetime-local`, `time`, `week`, `month` | `min`, `max`, `ng-min`, `ng-max` | `date`, `datetimelocal`, `time`, `week`, `month` |
| `checkbox` | `ng-true-value`, `ng-false-value` (constant expressions; quote strings twice: `ng-true-value="'yes'"`) | |
| `radio` | `value` (string) or `ng-value` (any type) | |
| `select` | `multiple`, `ng-options`, `ng-attr-size="{{ n }}"` | |

`min` and `max` of the date types, as text, and the text the control displays:

| Type | Format | Example |
| --- | --- | --- |
| `date` | `yyyy-MM-dd` | `2024-01-31` |
| `datetime-local` | `yyyy-MM-ddTHH:mm:ss.sss`; seconds optional on input | `2024-01-31T14:05` |
| `time` | `HH:mm:ss.sss`; seconds optional on input. The date part of a new value is 1970-01-01 | `14:05` |
| `week` | `yyyy-Www`; the model is the Thursday of that ISO week | `2024-W05` |
| `month` | `yyyy-MM`; the model is the first of the month | `2024-01` |

`ng-min` and `ng-max` also accept a `Date` through an expression. The model must be a `Date`. The parser keeps the parts the control cannot show, such as the time of day in a `date` input, from the previous model value.

`ng-list` (A, 100) turns text into an array of strings: `ng-list=" | "` sets the separator, default `, `. The separator is trimmed for splitting unless `ng-trim="false"`.

## ngOptions

`ng-options="<label> for item in list"`, with optional parts in exactly this order:

`<value> as <label> group by <group> disable when <condition> for item in list track by <key>`

`for (key, value) in map` iterates an object. Without `<value> as` the model gets the item itself (the property value for a map). `disable when` is 1.4+. An `<option value="">text</option>` child is the empty choice.

## Form controllers

`FormController`, published under the form's `name`, or required as `form` from both `form` and `ng-form`:

| Member | Meaning |
| --- | --- |
| `$name`, `$valid`, `$invalid`, `$pristine`, `$dirty`, `$submitted` | state |
| `$error`, `$pending` | `{key: [controls]}`; `$pending` is `undefined` when nothing runs |
| `form.fieldName` | the control or nested form with that `name` |
| `$getControls()` (1.7.3+) | shallow copy of the list of controls |
| `$addControl(control)`, `$removeControl(control)` | attach or detach; removing also clears its errors |
| `$setValidity(key, state, controller)` | `true`, `false`, `undefined` for pending, `null` for skipped |
| `$setDirty()`, `$setPristine()`, `$setUntouched()`, `$setSubmitted()` | change state of the form or its children |
| `$commitViewValue()`, `$rollbackViewValue()` | for all controls with delayed updates |

`NgModelController`, published as `form.fieldName`, or required as `ngModel`:

| Member | Meaning |
| --- | --- |
| `$viewValue`, `$modelValue`, `$name` | values and field name |
| `$parsers`, `$formatters` | arrays of functions; formatters run from last to first |
| `$validators`, `$asyncValidators` | `{key: function(modelValue, viewValue)}`; async ones return a promise |
| `$viewChangeListeners` | functions without arguments, run after the user changes the value |
| `$error`, `$pending` | `{key: true}`; `$pending` may be `undefined` |
| `$valid`, `$invalid`, `$pristine`, `$dirty`, `$touched`, `$untouched` | state |
| `$options` (1.6+) | the options object: `$options.getOption('updateOn')` |
| `$render()`, `$isEmpty(value)` | functions to override |
| `$setViewValue(value, trigger)` | a view change; `trigger` is an event name for `updateOn` |
| `$commitViewValue()`, `$rollbackViewValue()` | apply or drop a delayed value |
| `$validate()`, `$setValidity(key, state)` | run validators; set one key |
| `$setDirty()`, `$setPristine()`, `$setTouched()`, `$setUntouched()` | change state |
| `$overrideModelOptions(options)` (1.6.2+) | change options of this control; unspecified ones are kept |
| `$processModelValue()` (1.6.7+) | run formatters and `$render` again |

`ng-model-options` keys and defaults: `updateOn: ''`, `debounce: 0`, `getterSetter: false`, `allowInvalid: false`, `timezone: null`, `timeSecondsFormat`, `timeStripZeroSeconds` (1.7.3+). An option set to `'$inherit'` takes the value of the parent element's `ng-model-options`, and `'*': '$inherit'` does so for all others (1.6+).

`SelectController` (require `select`), 1.6.5+: `$hasEmptyOption()`, `$isUnknownOptionSelected()`, `$isEmptyOptionSelected()`.

## CSS classes AngularJS adds

| Classes | When |
| --- | --- |
| `ng-scope`, `ng-isolate-scope`, `ng-binding` | only while debug info is on |
| `ng-hide`, `ng-cloak` | hidden by `ng-show`/`ng-hide`; before compilation |
| `ng-valid`, `ng-invalid`, `ng-valid-<key>`, `ng-invalid-<key>`, `ng-pending`, `ng-pristine`, `ng-dirty` | forms and controls. Keys are written with dashes: `ng-invalid-my-check` |
| `ng-touched`, `ng-untouched`, `ng-empty`, `ng-not-empty` | controls |
| `ng-submitted` | forms |
| `ng-enter`, `ng-leave`, `ng-move`, `<class>-add`, `<class>-remove`, each with `-active`; `ng-animate` | during animations |
| `ng-active`, `ng-inactive` | `ng-messages` with and without a visible message |

Style these, and do not select elements by `ng-scope` or `ng-binding`: they disappear when debug info is off.

## Pitfalls

- `ng-switch-when="name"` compares with the text `name`. Use `ng-if` to compare with a variable.
- `ng-min` on `type="range"` does nothing. Use `min="{{ low }}"`.
- A `min` written as `31.01.2024` does not match the format, so it is ignored without an error.
- `ng-true-value="yes"` throws `[ngModel:constexpr]`: it reads the variable `yes`.

## See also

- [built-in-directives.md](built-in-directives.md), [forms-and-validation.md](forms-and-validation.md), [custom-inputs.md](custom-inputs.md), [animations.md](animations.md)
- [Directives list](https://docs.angularjs.org/api/ng/directive)
