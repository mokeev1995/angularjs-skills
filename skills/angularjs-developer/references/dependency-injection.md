# Dependency injection

Use this when you add or change an injectable function, choose how to register a service, decorate something, or debug `unpr`, `cdep` or `strictdi`, including "works unminified, breaks minified".

## Annotate

```js
// Inline array: names in the same order as the parameters
angular.module('app').factory('users', ['$http', 'API_URL', function ($http, API_URL) { return {}; }]);

// $inject property: for named functions and classes
function UsersController($scope, users) {}
UsersController.$inject = ['$scope', 'users'];
angular.module('app').controller('UsersController', UsersController);
```

With no annotation AngularJS reads parameter names from the source, which minification renames. Annotate everything the injector calls: factories, services, controllers, providers and their `$get`, `config`, `run`, decorators, directive factories, directive and component `controller`, `resolve` functions, component `template`/`templateUrl` functions, interceptor factories.

Set `$inject` or register before the code can run: function declarations hoist, but `var` expressions and classes do not.

### ES2015 syntax

- A class works with an array, `static get $inject()` or `Foo.$inject = [...]`. A subclass without its own `$inject` inherits the parent's.
- Never rely on implicit annotation of a class: AngularJS takes the parameter list of the **first** `(` in the source, which may belong to a method written above the constructor.
- Arrow functions work as factories and `run` blocks (`['$q', $q => ({})]`). Do not use arrows or method shorthand as a `service`, `controller` or `provider` constructor: `new` fails on them, and where AngularJS calls a controller without `new`, an arrow's `this` is not the controller.

```js
// @example di-class-implicit
describe('implicit annotation of a class', function () {
  it('reads the wrong parameter list', function () {
    class Store {
      find(id) { return id; }
      constructor($http) { this.$http = $http; }
    }
    expect(angular.injector().annotate(Store)).toEqual(['id']);
  });
});
```

### Build plugins and strict DI

`ng-annotate` (unmaintained) and its successor `babel-plugin-angularjs-annotate` add annotations at build time. `'ngInject';` or `/* @ngInject */` marks functions the plugin cannot detect. They do nothing without the plugin, so keep them only where the build runs one, including the test build.

`ng-strict-di` on the root element, or `{ strictDi: true }` for `angular.bootstrap`, makes every unannotated function that has parameters throw `strictdi` even unminified. Enable it to find the missing annotation; the message names the function. In tests use `angular.mock.inject.strictDi(true)`.

```js
// @example di-strict
describe('strict DI', function () {
  it('rejects implicit annotation and accepts arrays', function () {
    function register($provide) {
      $provide.factory('bad', function ($rootScope) { return {}; });
      $provide.factory('good', ['$rootScope', function ($rootScope) { return {}; }]);
    }
    var injector = angular.injector(['ng', ['$provide', register]], true);
    expect(injector.get('good')).toEqual({});
    expect(function () { injector.get('bad'); }).toThrowError(/strictdi/);
  });
});
```

## Choose a recipe

Every service is a lazy singleton per injector.

| Recipe | You give | Use for | Injectable in `config` |
| --- | --- | --- | --- |
| `factory(name, fn)` | function that returns the service; returning `undefined` throws `undef` | the default | only as `nameProvider` |
| `service(name, Ctor)` | constructor, called with `new` | classes and `this.x = ...` style | only as `nameProvider` |
| `value(name, v)` | the object itself, no dependencies | data, test doubles | no |
| `constant(name, v)` | the object itself | settings needed in `config` | yes, by name |
| `provider(name, P)` | constructor or object with `$get` | a service configured by the app | `nameProvider` |

```js
angular.module('app').provider('apiClient', function () {
  var base = '/api';
  this.setBase = function (url) { base = url; };
  this.$get = ['$http', function ($http) {
    return { get: function (path) { return $http.get(base + path); } };
  }];
});
angular.module('app').config(['apiClientProvider', function (apiClientProvider) {
  apiClientProvider.setBase('/v2');
}]);
```

Constants are registered before the rest of their module. If one module declares the same constant twice, the **first** wins; across modules, the one loaded later wins.

## Decorators

Use a decorator to change a service you do not own. `$delegate` is the original; **return** the replacement.

```js
angular.module('app').decorator('$exceptionHandler', ['$delegate', '$log', function ($delegate, $log) {
  return function (exception, cause) {
    $delegate(exception, cause);
    $log.debug('reported');
  };
}]);
```

- `module.decorator(name, fn)` (1.4+) and `$provide.decorator(name, fn)` in a `config` block do the same. Since 1.6 both apply in declaration order. Before 1.6, `module.decorator` ran with the registrations: write it after the service in the same module (otherwise `unpr`), and it applied before every `$provide.decorator` of that module.
- The target must already be registered when the decorator is processed: in this module or one loaded before it, so list its module as a dependency. Otherwise `unpr` for `nameProvider`.
- Names: filter `dateFilter`; directive or component `myThingDirective`, where `$delegate` is an array of definition objects. Controllers cannot be decorated this way.
- Constants cannot be decorated.

```js
// @example di-decorator
angular.module('diCore', [])
  .factory('greeter', function () { return { greet: function () { return 'hi'; } }; })
  .filter('mark', function () { return function (v) { return v + '.'; }; });
angular.module('diApp', ['diCore'])
  .decorator('greeter', ['$delegate', function ($delegate) {
    var original = $delegate.greet;
    $delegate.greet = function () { return original.apply($delegate, arguments) + '!'; };
    return $delegate;
  }])
  .decorator('markFilter', ['$delegate', function ($delegate) {
    return function (v) { return '*' + $delegate(v); };
  }]);
describe('decorators', function () {
  beforeEach(module('diApp'));
  it('wraps a service and a filter', inject(function (greeter, $filter) {
    expect(greeter.greet()).toBe('hi!');
    expect($filter('mark')('a')).toBe('*a.');
  }));
});
```

For a directive, change the definition object in the array. Setting `link` has no effect, because AngularJS has already stored it inside `compile`: replace `compile` and call the original.

```js
// @example di-decorator-directive
angular.module('widgets', []).directive('userBadge', function () {
  return { template: '<b>user</b>', link: function (scope, element) { element.addClass('linked'); } };
});
angular.module('widgetsApp', ['widgets'])
  .decorator('userBadgeDirective', ['$delegate', function ($delegate) {
    var directive = $delegate[0];
    var originalCompile = directive.compile;
    directive.template = '<i>user</i>';
    directive.compile = function () {
      var link = originalCompile.apply(this, arguments);
      return function (scope, element) {
        link.apply(this, arguments);
        element.attr('title', 'decorated');
      };
    };
    return $delegate;
  }]);
describe('directive decorator', function () {
  beforeEach(module('widgetsApp'));
  it('wraps compile', inject(function ($compile, $rootScope) {
    var element = $compile('<div user-badge></div>')($rootScope);
    expect(element.html()).toBe('<i>user</i>');
    expect(element.hasClass('linked')).toBe(true);
    expect(element.attr('title')).toBe('decorated');
  }));
});
```

If the original `compile` returns `{pre, post}`, wrap `post` instead. You can also add a binding, `directive.scope.extra = '@'`: bindings are parsed when the directive is first compiled (1.5+; earlier they were parsed at registration, so it had no effect).

## `$injector`

| Method | Does |
| --- | --- |
| `get(name)` | returns the singleton, creating it |
| `has(name)` | true if it can be provided; use for optional dependencies |
| `invoke(fn, self, locals)` | calls an annotated function; `locals` override services |
| `instantiate(Ctor, locals)` | same with `new` |
| `annotate(fn)` | returns the dependency names |

Optional dependency: `var analytics = $injector.has('analytics') ? $injector.get('analytics') : null;`

In a running app reach the existing injector with `angular.element(rootElement).injector()`. `angular.injector([...])` creates a second one with separate singletons and a separate `$rootScope`.

## Circular dependencies

`[$injector:cdep] a <- b <- a` means two services need each other while being constructed.

1. Move the shared part into a third service that both inject.
2. Or invert one direction: let `b` call back through a function that `a` passes in, or an event.
3. Where that is not practical, typically an HTTP interceptor that needs `$http` or a service that uses it, inject `$injector` and call `get` later, inside the method:

```js
angular.module('app').factory('authInterceptor', ['$injector', '$q', function ($injector, $q) {
  return {
    responseError: function (rejection) {
      if (rejection.status === 401) { $injector.get('session').expire(); }
      return $q.reject(rejection);
    }
  };
}]);
```

## Diagnose `[$injector:unpr]`

Read the chain `Unknown provider: xProvider <- x <- y`: `y` asked for `x`, which does not exist.

| Chain | Cause |
| --- | --- |
| `eProvider <- e <- ...` (short meaningless name) | minified code without annotation: find the injectable after the arrow, or run unminified with strict DI |
| `$scopeProvider <- $scope` | a service or factory asks for `$scope`; only controllers get it. Pass the scope or data as an argument |
| `$elementProvider`, `$attrsProvider`, `$transcludeProvider` | controller-only locals requested elsewhere, or `$controller` called without them |
| `fooProviderProvider` | a `run` block or service injects `fooProvider` |
| `Unknown provider: foo` from `config` | a service injected into `config` |
| your own or a library name | typo (names are case-sensitive), file not loaded, module not in the dependency array, module redeclared, or the name is a controller or directive, which are not services |

## Pitfalls

- An array annotation that is out of order or shorter than the parameter list injects the wrong object with no error.
- A provider's `$get` needs its own annotation; annotating the provider does not cover it.
- A service keeps state for the app's lifetime; reset user data on logout.
- A `value` cannot receive dependencies. Use a factory.

## See also

- [Modules and bootstrap](modules-and-bootstrap.md)
- [Controllers and services](controllers-and-services.md)
- [Testing](testing.md)
- [Official DI guide](https://docs.angularjs.org/guide/di)
- [Official providers guide](https://docs.angularjs.org/guide/providers)
- [`$provide` API](https://docs.angularjs.org/api/auto/service/$provide)
