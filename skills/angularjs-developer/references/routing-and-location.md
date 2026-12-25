# Routing (`ngRoute`), `$location` and cookies

Use this for route definitions, guards, redirects, URL shape and `$location`. For `ui.router` projects (`$stateProvider`), only the `$location` part applies.

## Routes

Load `angular-route`, depend on `ngRoute`, and put `<div ng-view></div>` in the page.

```js
angular.module('app', ['ngRoute']).config(['$routeProvider', function ($routeProvider) {
  $routeProvider
    .when('/users/:id', {
      templateUrl: 'user.html',
      controller: 'UserController',
      controllerAs: 'vm',
      resolve: {
        user: ['$route', 'Users', function ($route, Users) {
          return Users.get($route.current.params.id);
        }]
      }
    })
    .otherwise('/users');
}]);
```

Path syntax: `:name` (one segment), `:name?` (optional), `:name*` (includes slashes), `:name*?`. Routes match in definition order. A trailing-slash variant redirects to the defined path.

| Option | Meaning |
| --- | --- |
| `template`, `templateUrl` | string, or `function (params)` (not injectable) |
| `controller`, `controllerAs` | resolved values are injected into the controller by key |
| `resolve` | map of service name or injectable function; annotate functions |
| `resolveAs` | scope name of the resolved map, default `$resolve` (1.5+) |
| `redirectTo` | string (may use `:params`) or `function (pathParams, path, search)`; not injectable |
| `resolveRedirectTo` | injectable function returning a URL or promise (1.6+); ignored if `redirectTo` is set |
| `reloadOnSearch` | default `true`; `false` keeps the view when only search or hash changes |
| `reloadOnUrl` | default `true`; `false` also keeps it when path params change (1.7.1+) |
| `caseInsensitiveMatch` | default `false` |

A redirect function that returns `undefined` lets the route proceed (1.6+). `otherwise` takes a path string or a route object.

For a component route, pass data through `$resolve`:

```js
$routeProvider.when('/users', {
  template: '<user-list users="$resolve.users"></user-list>',
  resolve: { users: ['Users', function (Users) { return Users.all(); }] }
});
```

## Parameters

- `$routeParams` merges search and path params (path wins). Values are strings. It updates **after** a successful change: inside `resolve` use `$route.current.params`.
- With `reloadOnSearch: false` or `reloadOnUrl: false`, listen for `$routeUpdate` and read the new params there.
- `$route.updateParams({ page: 2 })` rebuilds the URL: path params go into the path, the rest into search.
- `$route.reload()` re-runs resolves and recreates the controller.

## Events

All are broadcast on `$rootScope`.

| Event | Listener arguments |
| --- | --- |
| `$routeChangeStart` | `(event, next, current)`; `preventDefault()` cancels the URL change |
| `$routeChangeSuccess` | `(event, current, previous)` |
| `$routeChangeError` | `(event, current, previous, rejection)` |
| `$routeUpdate` | `(event, current)` |

`current` and `previous` may be `undefined`. `next.$$route` is private; test your own properties such as `next.requiresAuth`.

## Guards

Prefer `resolve` when the check is per route: reject and handle `$routeChangeError`. Use `$routeChangeStart` for synchronous, app-wide checks. Guards are UX only; the server must enforce access.

```js
// @example routing-resolve-guard
angular.module('routingGuard', ['ngRoute'])
  .value('session', { user: null })
  .config(['$routeProvider', function ($routeProvider) {
    $routeProvider
      .when('/login', { template: 'login' })
      .when('/admin', {
        template: 'admin',
        resolve: {
          user: ['$q', 'session', function ($q, session) {
            return session.user || $q.reject('unauthorized');
          }]
        }
      });
  }])
  .run(['$rootScope', '$location', function ($rootScope, $location) {
    $rootScope.$on('$routeChangeError', function (event, current, previous, rejection) {
      if (rejection === 'unauthorized') { $location.path('/login').replace(); }
    });
  }]);
describe('admin guard', function () {
  beforeEach(module('routingGuard'));
  it('sends guests to login', inject(function ($route, $location, $rootScope) {
    $location.path('/admin');
    $rootScope.$digest();
    expect($location.path()).toBe('/login');
    expect($route.current.originalPath).toBe('/login');
  }));
});
```

`$routeChangeError` leaves the URL at the failed route and the old view on screen unless you redirect. Always add a handler: resolve failures are otherwise silent to the user. A guard that redirects from `$routeChangeStart` must skip the target route to avoid a loop:

```js
$rootScope.$on('$routeChangeStart', function (event, next) {
  if (next && next.requiresAuth && !session.user) {
    event.preventDefault();
    $location.path('/login');
  }
});
```

## `$location`

| Method | Gets or sets |
| --- | --- |
| `url()` | `/path?search#hash` |
| `path()` | path only; the setter adds a leading `/` |
| `search()` | object; `search('k', v)` sets one key, `null` removes it; `search(obj)` replaces all |
| `hash()` | fragment |
| `absUrl()`, `protocol()`, `host()`, `port()` | read only |
| `replace()` | next change replaces the history entry |
| `state(obj)` | history state; HTML5 mode only |

Setters chain and take effect in the next digest. From non-AngularJS code wrap them in `$apply`. `$location` does not reload the page; use `$window.location.href` to leave the app.

`$locationChangeStart` and `$locationChangeSuccess` receive `(event, newUrl, oldUrl, newState, oldState)`; URLs are absolute. `preventDefault()` on the start event cancels the change. It fires for hash and search changes too, also without a router.

## URL modes

**Hashbang (default):** `index.html#!/users/1`. The `!` prefix is the default since 1.6; earlier the prefix was empty (`#/users/1`). A 1.6+ app with `href="#/users"` links needs `#!/users`, or keeps the old form:

```js
$locationProvider.hashPrefix('');
```

**HTML5:** `/app/users/1`.

```js
$locationProvider.html5Mode(true); // also { enabled, requireBase, rewriteLinks }
```

```html
<head><base href="/app/"></head>
```

- Without `<base>`, `[$location:nobase]` is thrown (`requireBase: true`).
- The server must return the entry page for every app URL under the base, but not for missing assets or API calls.
- Links under the base are handled by AngularJS. Not rewritten: links with `target`, other domains or bases, and modifier or middle clicks. Add `target="_self"` to force a full page load.
- `rewriteLinks: 'internal-link'` rewrites only links with that attribute.
- Browsers without the History API fall back to hashbang URLs. Opening an old `#!/users/1` link in HTML5 mode rewrites it to `/app/users/1`, so existing bookmarks keep working if the prefix is the same.
- The base must end in `/`. The URL `/app` without the slash is outside the app: redirect it to `/app/` on the server.
- `<base>` also changes every relative URL on the page: templates, API calls, images, SVG references such as `xlink:href="#icon"`, and `href="#section"`. Use `ng-click` with `$location.hash(id)` or `$anchorScroll(id)` for in-page links.

Server rule for an app under `/app/` (nginx). Any server needs the same three steps: existing file, API, otherwise the entry page.

```text
location /app/api/ { proxy_pass http://backend; }
location /app/     { try_files $uri /app/index.html; }
location = /app    { return 301 /app/; }
```

With `html5Mode` a missing template also gets the entry page with status 200, and the app then loads itself inside itself. Exclude `.html` templates and assets from the fallback:

```text
location ~ ^/app/.*\.(html|js|css|png|svg)$ { try_files $uri =404; }
```

To bind an input to the URL, use a getter and setter: `ng-model="vm.path" ng-model-options="{ getterSetter: true }"` with `vm.path = function (value) { return arguments.length ? $location.path(value) : $location.path(); };`.

## Cookies (`ngCookies`)

Inject `$cookies`: `get(key)`, `getObject(key)`, `getAll()`, `put(key, value, options)`, `putObject(...)`, `remove(key, options)`. This API is 1.4+; before 1.4, `$cookies` was a plain object of cookie properties. Options: `path` (default: base href), `domain`, `expires`, `secure`, `samesite` (1.7.1+). `remove` needs the same `path` and `domain` as `put`. `$cookieStore` was removed in 1.7: replace `get`/`put` with `getObject`/`putObject`.

## Pitfalls

- A route `controller` plus `ng-controller` or a component in the template can create two controllers.
- Resolve functions without annotation fail after minification.
- A resolve that returns a `$resource` object instead of its `.$promise` does not wait.
- `ng-view` creates a new scope and controller on each change. Keep state in services and clean up in `$onDestroy`.
- Numbers in params are strings: `'2' !== 2`.
- `$location.hash` changes trigger `$anchorScroll`; disable with `$anchorScrollProvider.disableAutoScrolling()`.
- In tests, `$route` asks for templates through `$templateCache` or `$httpBackend`.

## See also

- [Components](components.md)
- [Promises and async](promises-and-async.md)
- [Testing](testing.md)
- [`$route` API](https://docs.angularjs.org/api/ngRoute/service/$route)
- [`$routeProvider` API](https://docs.angularjs.org/api/ngRoute/provider/$routeProvider)
- [`$location` guide](https://docs.angularjs.org/guide/$location)
- [`$cookies` API](https://docs.angularjs.org/api/ngCookies/service/$cookies)
