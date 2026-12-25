# Controllers and services

Use this when you change a controller, add behavior to an old `$scope` controller, share state between parts of the app, or move logic into a service.

## Who does what

| Controller | Service | Directive or component |
| --- | --- | --- |
| set up the view's state, handle its events | HTTP and data access, business rules, state shared between views | DOM access, third-party widgets, reusable UI |

A controller is created again each time its view is created and is discarded with it. A service is created once. Do not select or modify DOM elements in a controller or service.

## Match the project's style

```js
// $scope style
angular.module('app').controller('UsersController', ['$scope', 'users', function ($scope, users) {
  $scope.items = [];
  users.list().then(function (items) { $scope.items = items; });
}]);

// controllerAs style: <div ng-controller="UsersController as vm">{{ vm.items.length }}</div>
angular.module('app').controller('UsersController', ['users', function (users) {
  var vm = this;
  vm.items = [];
  users.list().then(function (items) { vm.items = items; });
}]);
```

- Use `controllerAs` in new code when the project allows it. Routes, directives and `ng-controller` all accept an alias; components default to `$ctrl`.
- Keep `var vm = this` (or arrows in transpiled code): inside callbacks `this` is not the controller.
- `ng-click="save()"` in a `controllerAs` view silently does nothing. It must be `vm.save()`.

## Extending a `$scope` controller

Do not convert it to add a feature. Add to it in its own style:

- Add the function or property to `$scope`, next to the similar ones.
- Put new HTTP calls and rules in a service, not in the controller.
- For a self-contained piece of UI, write a component (1.5+) and pass data in: `<user-badge user="currentUser" on-remove="remove(currentUser)"></user-badge>`.
- Bind `ng-model` to an object property (`form.name`), not a bare name. See [scopes-and-digest.md](scopes-and-digest.md).
- Release timers and `$rootScope` listeners in `$scope.$on('$destroy', fn)`.

If you convert anyway (on request), change the registration, template and every child template that reads the inherited names together.

## Lifecycle: where setup code goes

`$onInit` (1.5+) runs on controllers created by the compiler: `ng-controller`, directive and component controllers. It does **not** run on the `controller` of an `ngRoute` route or on a controller created with `$controller()`; there, setup code belongs in the constructor. UI-Router 1.x calls `$onInit` on state controllers itself. Check how a controller is used before moving code into `$onInit`.

```js
// @example controllers-route-hooks
var started = [];
angular.module('controllersHooks', ['ngRoute'])
  .controller('PageController', function () {
    this.$onInit = function () { started.push('route'); };
  })
  .controller('PanelController', function () {
    this.$onInit = function () { started.push('ng-controller'); };
  })
  .config(['$routeProvider', function ($routeProvider) {
    $routeProvider.when('/', { template: '<i></i>', controller: 'PageController' });
  }]);
describe('$onInit', function () {
  beforeEach(module('controllersHooks'));
  it('is not called by ng-view', inject(function ($compile, $rootScope, $location) {
    $compile('<div><div ng-view></div><div ng-controller="PanelController"></div></div>')($rootScope);
    $location.path('/');
    $rootScope.$digest();
    expect(started).toEqual(['ng-controller']);
  }));
});
```

### Pre-assigned bindings (upgrades from 1.5 and earlier)

For components and `bindToController` directives, bindings are on `this` only from `$onInit` on. Before 1.6 they were already set in the constructor. 1.6 changed the default (`$compileProvider.preAssignBindingsEnabled(true)` restored it), and 1.7 removed the option. A constructor that reads a binding sees `undefined`: move the reading code to `$onInit`, and react to later changes in `$onChanges`. See [components.md](components.md).

## Share state through a service

Keep one object, mutate it, and let views read it through a reference. No events or watchers are needed.

```js
// @example controllers-shared-state
angular.module('controllersShared', [])
  .factory('cart', function () {
    var items = [];
    return {
      items: items,
      add: function (item) { items.push(item); },
      clear: function () { items.length = 0; }
    };
  })
  .controller('CartController', ['cart', function (cart) {
    this.items = cart.items;
  }]);
describe('shared state', function () {
  beforeEach(module('controllersShared'));
  it('stays in sync while the array is mutated in place', inject(function ($controller, cart) {
    var header = $controller('CartController');
    var page = $controller('CartController');
    cart.add('book');
    expect(header.items).toEqual(['book']);
    cart.clear();
    expect(page.items.length).toBe(0);
  }));
});
```

If the service **reassigns** the array (`items = response.data`), existing references go stale. Mutate in place, expose an object (`state.items = ...`, views read `state.items`), or expose a getter. Return a promise from loading methods and cache the promise if several views ask at once.

## Reusing controller logic

Prefer a service, or a component with bindings. Where the project already inherits controllers:

```js
angular.module('app').controller('AdminListController', ['$scope', '$controller',
  function ($scope, $controller) {
    angular.extend(this, $controller('ListController', { $scope: $scope }));
  }]);
```

`angular.extend` copies the base instance's own properties only. Prototype methods of the base are lost, and base functions that captured `var vm = this` still write to the base instance. With `$scope` controllers the base writes to the passed scope, so it works directly. Scope inheritance through nested `ng-controller` also exposes parent names; do not add new dependencies on it.

## Factory or service

They differ only in construction: `factory` returns a value, `service` is called with `new`. Keep the project's choice. Both are singletons, so a factory that must produce many instances returns a constructor or a `create()` function. See [dependency-injection.md](dependency-injection.md).

## When to extract

Extract when the same code appears in two controllers, when state must survive a route change, when a controller calls `$http` directly and you need to change or test that logic, or when it needs the DOM (into a directive). Do not restructure working code that the task does not touch.

## Pitfalls

- A service cannot inject `$scope`. Pass data or callbacks in, and return promises.
- A `$rootScope.$on` in a controller is added on each visit. Deregister it on destroy.
- A controller registered by name must be on a loaded module; global constructor functions have not been found by default since 1.3 (the opt-out `allowGlobals()` was removed in 1.7).
- `ng-controller` in the HTML and `controller` on the route or component for the same element create two instances and run setup twice.
- Do not return a value from a controller constructor unless you mean to replace the instance.

## See also

- [Components](components.md)
- [Scopes and digest](scopes-and-digest.md)
- [Dependency injection](dependency-injection.md)
- [Testing](testing.md)
- [Official controller guide](https://docs.angularjs.org/guide/controller)
- [Official services guide](https://docs.angularjs.org/guide/services)
