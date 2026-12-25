# Accessibility

Use this to add `ngAria`, fix keyboard or screen reader problems in AngularJS templates, or audit legacy markup.

## ngAria

Load `angular-aria.js` and depend on `ngAria`. It adds attributes; it does not replace semantic HTML, labels or focus management. It leaves alone attributes that the template already sets.

| Directive | What ngAria does | Skipped on native `button`, `a`, `input`, `textarea`, `select`, `details`, `summary` |
| --- | --- | --- |
| `ng-show`, `ng-hide` | `aria-hidden` | no |
| `ng-model` | `aria-invalid` (not on hidden inputs, 1.7+) | no |
| `ng-model` on custom checkbox, radio or range (by `type` or `role`) | `role`, `aria-checked`, `tabindex="0"` | yes |
| `ng-model` on a range | `aria-valuemin`, `aria-valuemax`, `aria-valuenow` | no |
| `ng-model` with `required` | `aria-required` | yes |
| `ng-disabled`, `ng-readonly` (1.5.5+), `ng-required` | `aria-disabled`, `aria-readonly`, `aria-required` | yes |
| `ng-checked`, `ng-value` | `aria-checked` | yes |
| `ng-click` | `role="button"`, `tabindex="0"`, Enter and Space handling | yes |
| `ng-dblclick` | `tabindex="0"` only | yes |
| `ng-messages` | `aria-live="assertive"` (attribute form only, not `<ng-messages>`) | no |

Configure in a `config` block with `$ariaProvider.config({ ... })`. All keys default to `true`: `ariaHidden`, `ariaChecked`, `ariaReadonly`, `ariaDisabled`, `ariaRequired`, `ariaInvalid`, `ariaValue`, `tabindex`, `bindKeydown`, `bindRoleForClick`. Before 1.6 the keyboard key was `bindKeypress` (some guide text still says so).

Exclude one element with `ng-aria-disable` (1.7.1+). It does not cover children.

## ng-click on non-buttons

Prefer `<button type="button" ng-click="...">`. It gets focus, keyboard activation and the role for free. Restyle it instead of using a `div`.

Without `ngAria`, a clickable `div` is unreachable by keyboard. With it, the behavior has limits:

- `<a ng-click>` without `href` is a native node name, so ngAria adds nothing, and the link cannot be focused. Use a button.
- If the element has `ng-keydown`, `ng-keypress` or `ng-keyup`, ngAria binds no keys; that handler must activate on Enter and Space.
- The expression is called directly, on keydown. `element.on('click')` handlers and other click directives on the element do not run.
- A native button or link **inside** an `ng-click` container fires the container's expression twice from the keyboard: once for the keydown, once for the click. Do not nest interactive controls.

```js
// @example accessibility-ng-click
describe('ngAria ng-click', function () {
  beforeEach(module('ngAria'));
  it('makes a div keyboard operable, but not an anchor', inject(function ($compile, $rootScope) {
    var hit = $rootScope.hit = jasmine.createSpy('hit');
    var el = $compile('<div><div ng-click="hit()">a</div><a ng-click="hit()">b</a></div>')($rootScope);
    var div = el.children().eq(0);
    expect(div.attr('role')).toBe('button');
    expect(div.attr('tabindex')).toBe('0');
    expect(el.children().eq(1).attr('tabindex')).toBeUndefined();
    div.triggerHandler({ type: 'keydown', which: 13 });
    expect(hit).toHaveBeenCalled();
  }));
});
```

## Forms

- Give every control a `<label>` (wrapping, or `for` and `id`). In repeated rows build unique ids: `id="qty_{{line.id}}"` with `for="qty_{{line.id}}"`, or `ng-attr-id`.
- Connect error text to the control with `aria-describedby`; `aria-invalid` alone does not say why.
- Group radios and checkboxes in `fieldset` with `legend`.
- After a failed submit, move focus to the first invalid control, or to an error summary.
- A live region must already be in the page when its text appears. An `ng-messages` container created by `ng-if` together with its first message may not be announced; wrap it in a permanent `aria-live` element. `assertive` interrupts the reader; set `aria-live="polite"` yourself for minor hints.

## Dynamic content and focus

Screen readers are not told when `ng-view`, `ng-if` or `ng-repeat` changes the page, and focus stays where it was, or falls to `body` if its element is removed.

```js
angular.module('app').run(['$rootScope', '$document', '$timeout',
  function ($rootScope, $document, $timeout) {
    var first = true;
    $rootScope.$on('$routeChangeSuccess', function (event, current) {
      if (first) { first = false; return; }
      $document[0].title = (current && current.title) || 'App';
      $timeout(function () {
        var heading = $document[0].querySelector(
          '[ng-view]:not(.ng-leave) h1, ng-view:not(.ng-leave) h1');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus();
        }
      });
    });
  }]);
```

- `title` is a custom property of the route definition. With `ngAnimate` the old view stays in the DOM, before the new one, hence `:not(.ng-leave)`.
- The route's own template is present at this point. A heading inside a nested component `templateUrl` or `ng-include` may still be loading: move the focus from that component's `$postLink` or on `$includeContentLoaded`. For other routers use their transition events.
- Return focus to the opening control when a dialog or panel closes, trap focus inside modal dialogs, and close them on Escape.
- Announce results (search counts, save status) in a permanently present `<div aria-live="polite">`.
- Calling `element.focus()` during a digest fires `focus` handlers synchronously and can throw `inprog` if they call `$apply`. Defer with `$timeout`.
- `ng-cloak` and `ng-show` hide with `display: none`, which also hides from screen readers. If CSS overrides that (for animation or visual hiding), focusable children remain reachable.

## Audit list for legacy templates

Search the templates for these:

- [ ] `ng-click` on `div`, `span`, `li`, `tr`, `td`, `i`, `img`; `<a ng-click>` without `href`
- [ ] `ng-dblclick`, `ng-mouseenter`, `ng-mouseover` with no keyboard equivalent
- [ ] icon-only buttons and links without `aria-label` or hidden text
- [ ] `img` and `ng-src` without `alt`
- [ ] inputs, `select` and custom controls without a label; placeholder used as the label
- [ ] custom `ng-model` controls without role, focus and keys (see [custom-inputs.md](custom-inputs.md))
- [ ] positive `tabindex` values
- [ ] errors shown only by color, such as styling `.ng-invalid` without text
- [ ] static duplicate `id` inside `ng-repeat` or reused components
- [ ] `aria-*` with a binding written as `aria-x="{{v}}"` where `v` can be `undefined`; check the rendered value
- [ ] `outline: none` in CSS without a replacement focus style

ARIA attributes are plain attributes: bind them with interpolation or `ng-attr-aria-label="{{ label }}"`, which omits the attribute while the value is `undefined`.

## Pitfalls

- `ng-disabled` on a `div` adds only `aria-disabled`; `ng-click` still fires. Check the condition in the handler, or use a `button`.
- Set `role` and `tabindex` yourself if the project does not load `ngAria`; do not add the module only to fix one element.
- Loading `ngAria` changes the whole application. Check custom widgets that already handle Enter or Space for double activation.

## See also

- [Forms and validation](forms-and-validation.md)
- [Custom inputs](custom-inputs.md)
- [Routing and location](routing-and-location.md)
- [Official accessibility guide](https://docs.angularjs.org/guide/accessibility)
- [`$ariaProvider` API](https://docs.angularjs.org/api/ngAria/provider/$ariaProvider)
