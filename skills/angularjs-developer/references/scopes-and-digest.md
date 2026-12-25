# Scopes and the digest cycle

Use this when the view does not update, a watcher misbehaves, an `infdig` or `inprog` error appears, or listeners and timers leak.

## Scope hierarchy

An application has one `$rootScope`. A child scope inherits from its parent through the JavaScript prototype chain. An isolate scope (`$new(true)`) does not inherit, but stays in the tree for digests and events.

| Construct | Scope |
| --- | --- |
| `ng-controller`, directive with `scope: true` | new child |
| `ng-if`, `ng-repeat`, `ng-switch-when`, `ng-include`, `ng-view` | new child per inserted block |
| transcluded content (`ng-transclude`) | child of the *outer* scope, not of the directive's scope |
| `.component()`, directive with `scope: {}` | isolate |
| `ng-show`, `ng-class`, `form`, `ng-model` | none |

Reads follow the prototype chain. Writes create an own property on the current scope, which shadows the parent's primitive. Write to a property of an inherited object instead, preferably the `controllerAs` object.

```js
// @example scopes-dot-rule
describe('child scope writes', function () {
  it('shadows primitives but shares objects', inject(function ($compile, $rootScope) {
    $rootScope.name = 'a';
    $rootScope.user = { name: 'a' };
    var element = $compile(
      '<div><div ng-if="true"><input ng-model="name"><input ng-model="user.name"></div></div>'
    )($rootScope);
    $rootScope.$digest();
    var inputs = element.find('input');
    inputs.eq(0).val('b').triggerHandler('change');
    inputs.eq(1).val('b').triggerHandler('change');
    expect($rootScope.name).toBe('a');
    expect($rootScope.user.name).toBe('b');
  }));
});
```

## Watchers

| Call | Fires when | Cost and blind spots |
| --- | --- | --- |
| `$watch(exp, fn)` | the value changes by `!==` (`NaN` equals `NaN`) | cheapest; misses `push` and property changes |
| `$watchCollection(exp, fn)` | array items or own object keys are added, removed or replaced | shallow; misses `items[0].name = 'x'` |
| `$watch(exp, fn, true)` | `angular.equals` fails | compares the whole value on every digest pass and copies it on each change; ignores functions and `$`-prefixed properties |
| `$watchGroup([a, b], fn)` | any expression changes by reference | one call per batch; `fn` receives arrays of new and old values |

- `exp` is an expression string or `function (scope) {}`. The listener is `function (newValue, oldValue, scope) {}`.
- The first digest after registration calls the listener with `newValue === oldValue`. Compare them to skip initialization.
- `$watchCollection` tracks the old value only if the listener declares two or more parameters.
- `$watchGroup` reuses its two arrays between calls. Copy them if you keep them.
- Each call returns a deregistration function. Watchers on a scope die with the scope. Deregister yourself when the scope outlives the consumer, such as a watch on `$rootScope` or a parent scope.
- Keep watch functions cheap, free of side effects and DOM access. They run at least twice on a change.

## Digest

A digest runs the `$evalAsync` queue, then every watcher from the target scope downward. It repeats until no watcher is dirty and the queue is empty, then runs `$$postDigest` callbacks. After 10 dirty passes plus the first it throws `[$rootScope:infdig]`.

| Cause of `infdig` | Fix |
| --- | --- |
| watched function or template call returns a new object, array or `Date` each time | compute once on data change and bind the stored result |
| filter creates new objects on each run (grouping in `ng-repeat`) | group in the controller |
| listener keeps changing what it, or another watcher, watches | make the update converge |
| `Math.random()` or `Date.now()` in a binding | store the value |

The error message lists the watchers that fired in the last passes. Start there. Do not raise `$rootScopeProvider.digestTtl()` to hide an unstable model.

Errors thrown by one watcher go to `$exceptionHandler`, and the digest continues.

## Triggering a digest

`ng-*` events, `$http`, `$q`, `$timeout` and `$interval` already do it. For anything else, pick one:

| Call | Behavior | Use for |
| --- | --- | --- |
| `$scope.$apply(fn)` | runs `fn` now, then digests from `$rootScope`; throws `inprog` inside a digest | callbacks that are always asynchronous and foreign |
| `$scope.$applyAsync(fn)` | queues `fn` for one deferred `$apply`; safe inside or outside a digest | callbacks that may run synchronously; bursts of messages (1.3+) |
| `$scope.$evalAsync(fn)` | runs `fn` in the current digest, or schedules one | follow-up work from code already inside a digest, before the browser renders |
| `$timeout(fn)` | runs `fn` in a later task, then `$apply` | work that must wait for the DOM to be linked or rendered |
| `$scope.$digest()` | digests only this scope and its children | measured hot paths where nothing outside the subtree changes |

- `$apply` sends exceptions from `fn` to `$exceptionHandler` and does not rethrow them.
- `$digest()` digests from `$rootScope` anyway if the `$evalAsync` queue is not empty.
- `$timeout(fn, delay, false)` skips the digest.
- In tests, `$rootScope.$digest()` flushes `$evalAsync` and `$applyAsync`; `$timeout.flush()` and `$interval.flush(ms)` run timers.

### `[$rootScope:inprog] $apply already in progress`

Code called `$apply` or `$digest` while one was running. Typical cases: `$apply` inside a `$timeout`, `$http` or `ng-click` handler, or a DOM or widget event fired synchronously by code in a digest (`element.focus()`, `widget.setValue()`).

Remove the `$apply` if the caller is always inside a digest. Otherwise use `$applyAsync`.

Do not write `if (!$scope.$$phase) { $scope.$apply(); }`. `$$phase` is private, and it is set only on `$rootScope`: an isolate scope and its descendants read their own `null`, so the guard passes and `$apply` still throws.

```js
// @example scopes-phase-guard
describe('$$phase on an isolate scope', function () {
  it('does not reveal a running digest', inject(function ($rootScope) {
    var isolate = $rootScope.$new(true);
    var later = jasmine.createSpy('later');
    $rootScope.$apply(function () {
      expect(isolate.$$phase).toBeNull();
      expect(function () { isolate.$apply(); }).toThrowError(/inprog/);
      isolate.$applyAsync(later);
    });
    $rootScope.$digest();
    expect(later).toHaveBeenCalled();
  }));
});
```

### Third-party widgets

Wrap the callback, and destroy the widget with the scope:

```js
// @example scopes-third-party-widget
angular.module('scopesWidget', [])
  .factory('Slider', function () {
    // Stands in for a library that calls back synchronously from set().
    return function Slider(node, onChange) {
      this.set = function (value) { onChange(value); };
      this.destroy = function () { node.setAttribute('data-destroyed', 'true'); };
    };
  })
  .directive('appSlider', ['Slider', function (Slider) {
    return {
      restrict: 'E',
      scope: { value: '<', onSlide: '&' },
      link: function (scope, element) {
        var slider = new Slider(element[0], function (value) {
          scope.$applyAsync(function () {
            scope.onSlide({ value: value });
          });
        });
        scope.$watch('value', function (value) { slider.set(value); });
        scope.$on('$destroy', function () { slider.destroy(); });
      }
    };
  }]);
describe('appSlider', function () {
  beforeEach(module('scopesWidget'));
  it('reports values and cleans up', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.level = 3;
    scope.picked = jasmine.createSpy('picked');
    var element = $compile('<app-slider value="level" on-slide="picked(value)"></app-slider>')(scope);
    scope.$digest();
    $rootScope.$digest();
    expect(scope.picked).toHaveBeenCalledWith(3);
    scope.$destroy();
    expect(element.attr('data-destroyed')).toBe('true');
  }));
});
```

## Events

- `scope.$emit(name, args...)` travels from this scope up to the root. A listener stops it with `event.stopPropagation()`.
- `scope.$broadcast(name, args...)` travels from this scope to all descendants, including isolate scopes. It cannot be stopped.
- `scope.$on(name, function (event, args...) {})` returns a deregistration function. Both directions include the sending scope.
- `event.preventDefault()` only sets `event.defaultPrevented`. It has an effect where the sender checks it, such as `$locationChangeStart`.

For app-wide messages, prefer a service with subscribe and unsubscribe functions. If the project uses events, `$rootScope.$emit` with `$rootScope.$on` avoids walking the scope tree.

## Destroy and cleanup

`scope.$destroy()` broadcasts `$destroy`, then removes the scope, its watchers and its listeners. AngularJS calls it for scopes it creates in structural directives and views. Call it yourself for scopes you create with `$new()`. Removing an element with `element.remove()` does not destroy a scope you compiled it against.

In a controller use `$onDestroy` (1.5.3+). In a link function use `scope.$on('$destroy', fn)`. Release:

- [ ] `$rootScope.$on` and `$rootScope.$watch` registrations
- [ ] `$interval` and pending `$timeout` promises
- [ ] listeners on `window`, `document` and nodes outside the component
- [ ] third-party widgets, observers, sockets and their subscriptions
- [ ] scopes and detached DOM that the code created

```js
// @example scopes-cleanup
angular.module('scopesCleanup', [])
  .controller('PollController', ['$rootScope', '$interval', '$window',
    function ($rootScope, $interval, $window) {
      var vm = this;
      var timer;
      var stopListening;
      vm.ticks = 0;
      function onResize() {}
      vm.$onInit = function () {
        timer = $interval(function () { vm.ticks += 1; }, 1000);
        stopListening = $rootScope.$on('refresh', function () { vm.ticks = 0; });
        $window.addEventListener('resize', onResize);
      };
      vm.$onDestroy = function () {
        $interval.cancel(timer);
        stopListening();
        $window.removeEventListener('resize', onResize);
      };
    }])
  .component('appPoll', { controller: 'PollController', template: '{{ $ctrl.ticks }}' });
describe('appPoll', function () {
  beforeEach(module('scopesCleanup'));
  it('stops all work when destroyed', inject(function ($compile, $rootScope, $interval) {
    var scope = $rootScope.$new();
    var element = $compile('<app-poll></app-poll>')(scope);
    scope.$digest();
    var ctrl = element.controller('appPoll');
    $interval.flush(1000);
    expect(ctrl.ticks).toBe(1);
    scope.$destroy();
    $interval.flush(1000);
    $rootScope.$emit('refresh');
    expect(ctrl.ticks).toBe(1);
  }));
});
```

After `$destroy`, the scope's `$apply`, `$applyAsync`, `$evalAsync` and `$digest` do nothing. A late callback passed to them never runs.

## Suspend and resume (1.6.10+)

`scope.$suspend()` excludes the scope and its subtree from digests; `scope.$resume()` restores it. Use it only for measured performance problems.

- Events still reach suspended scopes.
- A digest started on a descendant still runs that descendant's watchers.
- There is no reference counting: one `$resume()` undoes any number of `$suspend()` calls.
- `$isSuspended()` reports only this scope, not its ancestors.

## Pitfalls

- `$interval.cancel` and `$timeout.cancel` need the promise returned by `$interval` or `$timeout` itself. A promise returned by `.then()` on it throws `badprom`.
- `ng-model` on an `ng-repeat` item that is a string or number does not update the array. Repeat over objects.
- Registering a `$watch` inside a listener or `$onChanges` without deregistering adds one watcher per call.
- A DOM listener added with `element.on` or `addEventListener` needs `$apply` or `$applyAsync` to update the view.
- Do not use `$parent` chains to reach data. Inserting an `ng-if` changes the depth. Use `controllerAs`, bindings or `require`.
- Do not depend on `$$` properties in application code.

## See also

- [Components](components.md)
- [Directives](directives.md)
- [Promises and async](promises-and-async.md)
- [Performance and production](performance-and-production.md)
- [Official scope guide](https://docs.angularjs.org/guide/scope)
- [`$rootScope.Scope` API](https://docs.angularjs.org/api/ng/type/$rootScope.Scope)
