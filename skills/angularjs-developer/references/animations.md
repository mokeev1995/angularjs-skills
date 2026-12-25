# Animations (ngAnimate)

Use this to add or fix animations, or when elements linger in the DOM, `ng-animate` classes stick, or tests break after `ngAnimate` is added.

## Setup

Load `angular-animate.js` (same version as `angular.js`) and depend on `ngAnimate`. It animates nothing until CSS or a registered JavaScript animation matches a class on the element. Without the module, `$animate` changes the DOM at once.

## What triggers what

| Directive or call | Events |
| --- | --- |
| `ng-repeat` | `enter`, `leave`, `move` |
| `ng-if`, `ng-switch`, `ng-include`, `ng-view`, `ng-message`, `ng-animate-swap` | `enter`, `leave` |
| `ng-show`, `ng-hide` | add or remove class `ng-hide` |
| `ng-class`, `class="{{ }}"` | add or remove those classes |
| `ng-model`, `form` | add or remove validation and state classes |
| `ng-messages` | add or remove `ng-active`, `ng-inactive` |
| `$animate.enter/leave/move/addClass/removeClass/setClass/animate` | the same, from code |

Change the DOM through these, or through `$animate`; `element.addClass` or `remove()` from jqLite animates nothing. `$animate` calls return a promise-like runner; `$animate.cancel(runner)` or `runner.end()` jumps to the end state. Its `then` callbacks need a digest to run.

## CSS classes

| Event | Start class | Added a frame later |
| --- | --- | --- |
| `enter`, `leave`, `move` | `ng-enter`, `ng-leave`, `ng-move` | `ng-enter-active`, `ng-leave-active`, `ng-move-active` |
| add class `x` | `x-add` | `x-add-active` |
| remove class `x` | `x-remove` | `x-remove-active` |

- `ng-animate` is on the element while it animates. Do not set it yourself.
- `ng-enter-prepare`, `ng-leave-prepare`, `ng-move-prepare` (1.4.10+) are set on an element whose structural animation waits for an animating ancestor, and removed when it starts. Use them to hide nested content that would flash.

**Transitions:** put `transition` and the start state on the start class, the end state on the combined `-active` selector.

```css
.item.ng-enter, .item.ng-leave { transition: opacity .3s; }
.item.ng-enter, .item.ng-leave.ng-leave-active { opacity: 0; }
.item.ng-enter.ng-enter-active, .item.ng-leave { opacity: 1; }
.item.ng-move { transition: opacity .3s; opacity: .5; }
.item.ng-move.ng-move-active { opacity: 1; }

/* stagger: delay between siblings animating in the same digest */
.item.ng-enter-stagger { transition-delay: .05s; transition-duration: 0s; }

/* ng-show / ng-hide */
.panel.ng-hide-add, .panel.ng-hide-remove { transition: opacity .3s; }
.panel.ng-hide { opacity: 0; }
```

**Keyframes:** put `animation: name .3s` on the start class only (`.item.ng-enter`, `.panel.ng-hide-add`); no `-active` rule is needed. Stagger uses `animation-delay` on the `-stagger` class with `animation-duration: 0s`.

Keep the transition on the narrowest selector. A blanket `transition: all` on `.item` also delays `ng-leave` and validation-class changes.

## JavaScript animations

Register a factory under a class selector. Each handler receives the element and a `done` callback; **call `done`**, or the element keeps `ng-animate` and a leaving element is never removed. The optional returned function runs on completion or cancel (argument `true` when cancelled).

| Handler | Arguments |
| --- | --- |
| `enter`, `leave`, `move` | `element, done` |
| `addClass`, `removeClass` | `element, className, done` |
| `setClass` | `element, addedClasses, removedClasses, done` |
| `animate` | `element, fromStyles, toStyles, done` |

```js
// @example animations-js-leave
angular.module('animationsDemo', ['ngAnimate'])
  .animation('.slide', ['$timeout', function ($timeout) {
    return {
      leave: function (element, done) {
        var timer = $timeout(done, 300);
        return function (cancelled) {
          if (cancelled) { $timeout.cancel(timer); }
        };
      }
    };
  }]);
describe('leave animation', function () {
  beforeEach(module('animationsDemo', 'ngAnimateMock'));
  it('keeps the element until done', inject(function ($animate, $compile, $rootScope, $rootElement, $document, $timeout) {
    $document.find('body').append($rootElement);
    var scope = $rootScope.$new();
    scope.open = true;
    $compile('<div><div class="slide" ng-if="open">x</div></div>')(scope, function (el) {
      $rootElement.append(el);
    });
    $rootScope.$digest(); // animations switch on after a root digest
    scope.$apply('open = false');
    $animate.flush();
    expect($rootElement.find('div').length).toBe(2);
    $timeout.flush(300);
    $animate.flush();
    expect($rootElement.find('div').length).toBe(1);
    $rootElement.remove();
  }));
});
```

A leaving element stays in the DOM until its animation ends, although its scope is already destroyed. Code and tests that count elements or query by id can see the old and the new one together. Select with `:not(.ng-leave)` or wait for the `close` event.

To run a CSS animation from JavaScript, return `$animateCss(element, { event: 'enter', structural: true })` or pass `from` and `to` styles. If a registered JavaScript animation has a handler for the event, the CSS animation for that event does not run (1.4+); events without a handler still use CSS. Combine both through `$animateCss`.

## Controlling where animations run

| Control | Effect |
| --- | --- |
| `$animate.enabled(false)` | off everywhere |
| `$animate.enabled(element, false)` | off for the element and its descendants |
| `$animateProvider.classNameFilter(/\banimate-/)` | only elements whose classes (including added or removed ones) match |
| `$animateProvider.customFilter(function (node, event, options) {})` (1.6.5+) | only when it returns truthy; checked first |
| `ng-animate-children="true"` on an ancestor | children may animate while the parent's structural animation runs |
| `$animate.pin(element, host)` | allow an element outside the `ng-app` root, such as a popup on `body` |

`classNameFilter` is the usual fix for slow large lists or third-party widgets reacting badly. `$animate.on('enter', container, function (element, phase, data) {})` observes `start` and `close`; the callback runs outside a digest.

## Why an animation does not run

1. `ngAnimate` is not a dependency, or the file did not load.
2. The page is still bootstrapping: animations stay off until pending templates have loaded and the following digests finish. `$animate.enabled(true)` in a `run` block overrides this.
3. The parent is itself entering, moving or leaving, and there is no `ng-animate-children`.
4. The element is outside the application root or detached, and not pinned.
5. The browser tab is hidden.
6. A filter or `$animate.enabled` excludes it.
7. CSS has no duration for the start class, or the selector lacks the element's class.
8. The class was added with jqLite or `classList` instead of `ng-class` or `$animate`.
9. `leave` of a parent: the children's own leave animations do not run.

## Tests

- `ngMock` queues animation frames, so runner callbacks (`then`, `done`) never fire by themselves in unit tests, even with `$animate.enabled(false)`. Load `ngAnimateMock` after the app module and call `$animate.flush()` (starts pending work, delivers callbacks) or `$animate.closeAndFlush()` (1.4.9+, also ends running animations). If only the final DOM matters, `$animate.enabled(false)` in `inject` is enough.
- Only elements inside `$rootElement` animate, and `$rootElement` must itself be in `document.body`; `ngMock` creates it detached. Otherwise the DOM changes at once.
- In end-to-end tests, disable with `$animate.enabled(false)` or with CSS: `*, .ng-animate { transition: none !important; animation: none !important; }`.

## Pitfalls

- For `enter`, `leave` and `move`, a transition declared only on `-active` does nothing.
- `ng-repeat` without `track by` on reloaded data replaces every row, which replays `leave` and `enter`.
- `scope.$digest()` in a test does not switch animations on; the check runs in a root digest.

## See also

- [Built-in directives](built-in-directives.md)
- [Testing](testing.md)
- [Official animations guide](https://docs.angularjs.org/guide/animations)
- [`$animate` API](https://docs.angularjs.org/api/ng/service/$animate)
