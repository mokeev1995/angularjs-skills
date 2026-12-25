# Modules and bootstrap

Use this when you add a module or file, order configuration and startup code, start an app by hand, or diagnose `modulerr`, `nomod`, `btstrpd` or raw `{{ }}` on the page.

## Setter and getter

```js
angular.module('app.users', ['ngRoute']); // setter: creates the module (array, even if empty)
angular.module('app.users');              // getter: returns it, throws nomod if not created
```

Declare each module once, in one file, and use the getter everywhere else. Calling the setter again **replaces** the module: everything registered on the first one is gone, with no error.

```js
// Wrong: a second file that repeats the dependency array wipes the first one
angular.module('app.users', []).service('userStore', UserStore);
// Right
angular.module('app.users').service('userStore', UserStore);
```

A module lists its direct dependencies in the array. Loading one module loads its dependencies first, each module once, whatever the number of dependents. All services, directives and filters of all loaded modules share one namespace, so a later registration with the same service, controller or filter name silently wins. Directives with the same name accumulate instead.

## Phases: config, then run

1. For each module, dependencies first: its registrations, then its `config` blocks and `module.decorator` calls in the order written. Before 1.6, `module.decorator` ran among the registrations instead, so it had to come after the service it decorates.
2. After all modules are configured: every `run` block, dependencies first.
3. Then the DOM is compiled and controllers are created.

| Block | Can inject |
| --- | --- |
| `config` | providers (`$routeProvider`), constants, `$provide`, `$injector` |
| `run` | service instances (`$rootScope`, your services), constants, values |

A config block that asks for a service, or a run block that asks for a provider, fails with `unpr`. A config block sees only the providers of modules loaded before it, so list each needed module as a dependency instead of relying on the order in which others are loaded.

```js
// @example modules-phase-order
var log = [];
angular.module('modulesDep', [])
  .config(function () { log.push('dep config'); })
  .run(function () { log.push('dep run'); });
angular.module('modulesMain', ['modulesDep'], function () { log.push('main configFn'); })
  .run(function () { log.push('main run'); })
  .config(function () { log.push('main config'); });
describe('module phases', function () {
  it('configures everything before running anything', function () {
    angular.injector(['ng', 'modulesMain']);
    expect(log).toEqual(['dep config', 'main configFn', 'main config', 'dep run', 'main run']);
  });
});
```

The example uses parameterless functions. Annotate every block that injects something.

## Automatic bootstrap

`<html ng-app="app" ng-strict-di>` starts the app when the DOM is ready.

- Only the first `ng-app` in the document is used.
- Without a value, `ng-app` loads no module of yours, so named controllers fail with `$controller:ctrlreg` (before 1.5.10: `ng:areq`, "Argument 'X' is not a function, got undefined").
- Do not put it on an element with `ng-if`, `ng-include`, `ng-view` or another transcluding directive.
- Every script that defines modules must have run before the DOM is ready. A module loaded later with an async loader gives `modulerr`; bootstrap manually instead.

## Manual bootstrap

Use it to load data or configuration first, with script loaders, or for several apps. Remove `ng-app`.

```js
angular.element(function () {
  angular.injector(['ng']).invoke(['$http', function ($http) {
    $http.get('/api/settings').then(function (response) {
      angular.module('app').constant('SETTINGS', response.data);
      angular.bootstrap(document, ['app'], { strictDi: true });
    });
  }]);
});
```

`angular.injector(['ng'])` is a separate, temporary injector: its services are not the app's services. Handle the failure case too, or the page stays uncompiled. Raw `{{ }}` is visible until bootstrap; use `ng-cloak` or `ng-bind`.

`angular.bootstrap(element, modules, config)` returns the app's injector. `modules` may contain names and functions (run as config blocks).

```js
// @example modules-manual-bootstrap
angular.module('modulesBoot', []).value('greeting', 'hi');
describe('angular.bootstrap', function () {
  it('returns the injector and rejects a second start', function () {
    var root = angular.element('<div>{{ 1 + 1 }}</div>');
    var injector = angular.bootstrap(root, ['modulesBoot'], { strictDi: true });
    expect(injector.get('greeting')).toBe('hi');
    expect(root.text()).toBe('2');
    expect(root.injector()).toBe(injector);
    expect(function () { angular.bootstrap(root, []); }).toThrowError(/btstrpd/);
  });
});
```

### Deferred bootstrap

If `window.name` starts with `NG_DEFER_BOOTSTRAP!`, `angular.bootstrap` does nothing and returns `undefined` until `angular.resumeBootstrap(extraModules)` is called. Test tools such as Protractor use this. Do not use it for application logic.

### Several apps on one page

Call `angular.bootstrap` once per root element. Do not nest roots. Each app has its own injector, services and `$rootScope`; share data through a plain object or DOM events. Let only one app use routing or `$location`, because they compete for the URL.

## Loading modules later (1.6.7+)

`$injector.loadNewModules(['feature'])` adds modules to a running app and runs their config and run blocks. You load the script yourself first. Already compiled HTML does not pick up new directives or components; compile new content after loading. Services that already exist are not recreated, and modules cannot be unloaded. Older projects usually use `ocLazyLoad`; keep it.

```js
// @example modules-load-new
angular.module('modulesShell', []);
describe('loadNewModules', function () {
  it('registers components for later compiles', function () {
    var injector = angular.injector(['ng', 'modulesShell']);
    angular.module('modulesLate', []).component('lateHello', { template: 'loaded' });
    injector.loadNewModules(['modulesLate']);
    injector.invoke(['$compile', '$rootScope', function ($compile, $rootScope) {
      var element = $compile('<late-hello></late-hello>')($rootScope);
      $rootScope.$digest();
      expect(element.text()).toBe('loaded');
    }]);
  });
});
```

## Load order and bundlers

Without a bundler the order is: jQuery (optional), `angular.js`, `angular-*` modules, third-party modules, then for each app module its `*.module.js` file before the files that use the getter.

With a bundler, import the declaring file first and let it export the name:

```js
var angular = require('angular');
var ngRoute = require('angular-route'); // the package exports 'ngRoute'
module.exports = angular.module('app.users', [ngRoute]).name;
require('./user.service'); // uses angular.module('app.users')
```

- A file that nothing imports never registers anything.
- ES `import` statements are hoisted and run before the module body, so call the setter in its own file and import that file first.
- To make `angular.element` use bundled jQuery, set `window.jQuery` in a separate module imported before `angular`, or use the bundler's provide plugin.
- Loading AngularJS twice logs "Tried to load AngularJS more than once"; check for two copies in the bundle and script tags.

## Diagnosing startup errors

`modulerr` wraps the real error. Read the nested message, innermost last, and use the unminified `angular.js` in development.

| Error | Likely cause and fix |
| --- | --- |
| `[$injector:modulerr] ... nomod` | the named module's file is not loaded, loaded after use, or misspelled; a dependency package is missing from the page; getter used without any setter |
| `[$injector:modulerr] ... unpr` | a config block injects a service, or a provider from a module not loaded yet (`$routeProvider` needs the `ngRoute` dependency) |
| `[$injector:modulerr] ... strictdi` | unannotated function under strict DI |
| `[ng:btstrpd]` | `ng-app` plus `angular.bootstrap` on the same element, or bootstrap code run twice |
| Raw `{{ }}`, no error | nothing bootstrapped: no `ng-app` and no `bootstrap` call, or the element is outside the root |
| `$controller:ctrlreg` (`ng:areq` before 1.5.10), `unpr` for your service | the file was not loaded, the module is not a dependency, or a repeated setter replaced it |

## Pitfalls

- Registrations made on a module after bootstrap are ignored by the running injector (`loadNewModules` only loads modules not loaded before).
- `angular.module('ng')` cannot be extended. Put code in your own module.
- `run` blocks do not wait for promises. Delay with route `resolve` or fetch before manual bootstrap.
- A test must load the same module graph: `module('app')` fails the same way the browser does.

## See also

- [Dependency injection](dependency-injection.md)
- [Project triage](project-triage.md)
- [Debugging](debugging.md)
- [Error reference](error-reference.md)
- [Official module guide](https://docs.angularjs.org/guide/module)
- [Official bootstrap guide](https://docs.angularjs.org/guide/bootstrap)
