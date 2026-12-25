# API: ngMock and ngMockE2E

Every member of `angular-mocks.js`: mock services, test helpers, and the backend for running the app without a server. Use this to look up a signature; how to structure specs is in [testing.md](testing.md). A trailing `?` marks an optional argument.

Load `angular-mocks.js` after `angular.js`. With Jasmine or Mocha on the page, `module` and `inject` become globals and `ngMock` is added to every injector. In bundlers, where `module` is taken, use `angular.mock.module`.

## Helpers

| Call | Behavior |
| --- | --- |
| `module(a, b...)` | Module names, config functions, or objects `{name: value}` registered with `$provide.value`. Must run before the first `inject` of the spec |
| `inject(fn...)` | Creates the injector on the first call, then invokes. `_name_` injects `name`. Outside a spec returns a function for `beforeEach` |
| `inject.strictDi(bool?)` (1.3+) | Inside `beforeEach` or a spec: the injector runs in strict mode |
| `module.sharedInjector()` (1.5.1+) | In a `describe`: one injector for all its specs, created in `beforeAll`. Only for read-only specs |
| `angular.mock.dump(value)` | String form of scopes, elements and objects |
| `browserTrigger(element, type?, data?)` (public from 1.6) | Dispatches a real DOM event. `data`: `bubbles`, `cancelable`, `keys` (`['ctrl', 'shift']`), `keycode`, `charcode`, `which`, `x`, `y`, `relatedTarget`, `elapsedTime`, `data` |
| `new angular.mock.TzDate(offsetHours, timestamp)` | Date-like object in a fixed zone; `timestamp` is a UTC string or number. Only common getters work |
| `scope.$countChildScopes()`, `scope.$countWatchers()` | Totals for the subtree; for performance and leak checks |

## `$httpBackend`

`when*` defines a stub, `expect*` an assertion that must be met in order. Both return an object with `respond`.

| Method | Arguments |
| --- | --- |
| `when`, `expect` | `(method, url, data?, headers?, keys?)` |
| `whenGET`, `whenHEAD`, `whenDELETE`, and the `expect` forms | `(url, headers?, keys?)` |
| `whenPOST`, `whenPUT`, `whenPATCH`, and the `expect` forms | `(url, data?, headers?, keys?)` |
| `whenJSONP`, `expectJSONP` | `(url, keys?)` |
| `whenRoute`, `expectRoute` (1.5+) | `(method, '/users/:id')`; ignores the query string when matching |

- `url`: a string that must match exactly, query included, a `RegExp`, or `function(url)` returning a boolean.
- `data`: a string, `RegExp`, `function(string)`, or an object compared by value.
- `headers`: an object equal to all headers, or `function(headers)` returning a boolean.
- `keys`: names for the capture groups of a `RegExp` url.

`respond` has three forms, and can be called again later on the same handler to change the answer:

| Form | Result |
| --- | --- |
| `respond(data, headers?, statusText?)` | status 200 |
| `respond(status, data?, headers?, statusText?)` | a first argument that is a number is the status |
| `respond(function(method, url, data, headers, params) {...})` | returns `[status, data, headers, statusText]`. `data` is the raw string: parse it. `params` holds the query and the route or `keys` values, all strings |

| Control | Behavior |
| --- | --- |
| `flush(count?, skip?)` | Digests, then delivers `count` responses after the first `skip`. Throws if there are none, and if an `expect` is still unmet |
| `verifyNoOutstandingExpectation()`, `verifyNoOutstandingRequest()` | Throw for unmet expectations, or for responses not flushed |
| `resetExpectations()` | Forgets `expect` calls; `when` stubs stay |
| `matchLatestDefinitionEnabled(bool?)` (1.7.1+) | Default `false`: the first matching `when` wins. `true`: the last one wins, so a spec can override a stub from `beforeEach` |

Matching order: the next `expect` is tried first. If it matches but has no `respond`, the answer comes from a `when`. A request that matches the URL of the expectation but not its data or headers throws at once.

```js
// @example api-mocks-respond-function
describe('users API', function () {
  it('answers by route', inject(function ($http, $httpBackend) {
    var saved;
    $httpBackend.whenRoute('PUT', '/users/:id').respond(function (method, url, data, headers, params) {
      return [200, { id: params.id, name: angular.fromJson(data).name }];
    });
    $http.put('/users/7?notify=1', { name: 'Ann' }).then(function (r) { saved = r.data; });
    $httpBackend.flush();
    expect(saved).toEqual({ id: '7', name: 'Ann' });
  }));
});
```

## Time, logs, errors

| Call | Behavior |
| --- | --- |
| `$flushPendingTasks(delay?)` (1.7.3+) | Runs deferred tasks due within `delay` ms; without it, all of them |
| `$verifyNoPendingTasks(type?)` (1.7.3+) | Throws and lists the tasks. Types: `$timeout`, `$http`, `$evalAsync`, `$applyAsync`, `$animate` and others |
| `$timeout.flush(delay?)`, `$timeout.verifyNoPendingTasks()` | Older forms, deprecated from 1.7.3 |
| `$interval.flush(ms)` | Moves the clock, runs the due intervals, returns the time moved |
| `$log.<level>.logs` | Array of argument arrays, for `log`, `info`, `warn`, `error`, `debug` |
| `$log.reset()`, `$log.assertEmpty()` | Clear; throw if anything was logged |
| `$exceptionHandlerProvider.mode('rethrow' \| 'log')` | Default `rethrow`. In `log` mode read `$exceptionHandler.errors` |

An error thrown in a `$timeout` callback produces two entries in `errors`: the error and the unhandled rejection of the timeout's promise.

## Controllers and components

| Call | Behavior |
| --- | --- |
| `$controller(nameOrFn, locals, bindings?)` | `bindings` are assigned to the instance after construction; below 1.7 they may already be there in the constructor |
| `$componentController(name, locals?, bindings?, ident?)` (1.5+) | Creates `$scope` if you give none. Does not run lifecycle hooks: call `ctrl.$onInit()` yourself. No template, no change detection |

## ngAnimateMock

`module('ngAnimateMock')`, together with `ngAnimate`, gives `$animate.queue` (array of `{event, element, options, args}`), `$animate.flush()` (starts and renders animations, throws if there are none) and `$animate.closeAndFlush()` (1.4.14+, also ends running ones).

## Running the app without a server: ngMockE2E

`ngMockE2E` replaces `$httpBackend` in a real page. Its stubs answer by themselves, without `flush`. Handlers additionally have `passThrough()`, which sends the request to the network. A request without a handler throws "Unexpected request", so let templates through.

```js
// @example api-mocks-e2e
angular.module('usersApp', []);

// Loaded only in the development build, after angular-mocks.js.
angular.module('usersAppDev', ['usersApp', 'ngMockE2E']).run(['$httpBackend', function ($httpBackend) {
  var users = [{ id: 1, name: 'Ann' }];

  $httpBackend.whenGET(/\.html$/).passThrough();
  $httpBackend.whenGET('/api/users').respond(function () { return [200, users]; });
  $httpBackend.whenPOST('/api/users').respond(function (method, url, data) {
    var user = angular.extend(angular.fromJson(data), { id: users.length + 1 });
    users.push(user);
    return [201, user];
  });
}]);
```

Bootstrap `usersAppDev` instead of `usersApp`. Never load `angular-mocks.js` in production. A delay is not built in: add it in an `$http` interceptor with `$timeout`.

## Pitfalls

- `ngMock` and `ngMockE2E` must not be loaded into the same injector: both decorate `$httpBackend`, and the unit version waits for `flush`.
- `whenGET('/users', {page: 1})` does not match a query: the second argument is headers. Write the query into the URL, or use `whenRoute`.
- `respond(204)` is a status, `respond('204')` is a body.
- `$interval` is not run by `$flushPendingTasks`.

## See also

- [testing.md](testing.md), [animations.md](animations.md), [api-services.md](api-services.md)
- [ngMock](https://docs.angularjs.org/api/ngMock)
