# HTTP with `$http`

Use this when writing or fixing requests, error handling, interceptors, transforms, caching, XSRF, JSONP or uploads.

## Requests and responses

```js
$http({ method: 'GET', url: '/api/users', params: { page: 2 } });
$http.get(url, config);          // also delete, head, jsonp
$http.post(url, data, config);   // also put, patch
```

Resolve and reject values have the same shape:

| Property | Content |
| --- | --- |
| `data` | body after response transforms |
| `status` | HTTP status; `-1` when no response arrived (network or CORS error, abort, timeout) |
| `headers` | function: `headers('Content-Type')` returns the value or `null`; `headers()` returns all, names lowercased |
| `config` | the merged request config |
| `statusText` | status text; may be empty |
| `xhrStatus` | `'complete'`, `'error'`, `'timeout'` or `'abort'` (1.6.6+) |

Only statuses 200-299 resolve. The request is sent asynchronously, in a digest. Outside a digest `$http` schedules one itself, so a call from non-AngularJS code needs no `$apply`; in `ngMock` tests `$httpBackend.flush()` digests.

```js
return $http.get('/api/users').then(function (response) {
  return response.data;
}).catch(function (response) {
  if (response.xhrStatus === 'abort') { return $q.reject(response); }
  notify.error(response.status === -1 ? 'Network error' : response.data);
  return $q.reject(response); // otherwise the caller sees success
});
```

A `catch` handler can also receive an `Error` instead of a response: a transform threw, the body of an `application/json` response did not parse (`[$http:baddata]`, a plain `SyntaxError` before 1.6.4), or an earlier `then` threw.

## Config keys

`method`, `url`, `params`, `data`, `headers`, `timeout`, `withCredentials`, `responseType`, `cache`, `paramSerializer`, `transformRequest`, `transformResponse`, `xsrfCookieName`, `xsrfHeaderName`, `jsonpCallbackParam`, `eventHandlers`, `uploadEventHandlers` (1.5.5+).

- A header value may be `function (config) {}`; returning `null` or `undefined` omits the header.
- Defaults live in `$httpProvider.defaults` (config phase) and `$http.defaults` (runtime). Default headers: `Accept: application/json, text/plain, */*` in `headers.common`, and `Content-Type: application/json;charset=utf-8` for `post`, `put`, `patch`.
- `$httpProvider.useApplyAsync(true)` batches responses that arrive close together into one digest.

## Parameter serialization

`params` go to the query string. The default `$httpParamSerializer` (1.4+) sorts keys, skips `null`, `undefined` and functions, repeats arrays (`a=1&a=2`), writes dates as ISO strings and other objects as JSON.

For jQuery-style `a[]=1&o[k]=v`, set `paramSerializer: '$httpParamSerializerJQLike'`. It sends `null` as an empty value instead of skipping it.

`data` objects are sent as JSON. For a form-encoded body:

```js
$http.post(url, $httpParamSerializerJQLike(form), {
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
});
```

## Timeouts and cancellation

`timeout` is a number of milliseconds or a promise that cancels the request when it **resolves**. Rejecting it does not cancel, and in 1.6+ is reported as an unhandled rejection.

```js
var canceller = $q.defer();
$http.get(url, { timeout: canceller.promise });
canceller.resolve(); // status -1, xhrStatus 'abort'
```

A number or a promise from `$timeout` reports `xhrStatus: 'timeout'` (1.6.10+; `'abort'` in 1.6.6-1.6.9). Do not resolve-and-reuse one canceller: an already resolved promise aborts every request given to it. To have both a time limit and manual cancellation, resolve the canceller from a `$timeout`. There is no default time limit; `$http.defaults.timeout` is not applied.

`$http.pendingRequests` lists configs in flight. It has no cancel method.

## Interceptors

Register a factory name or an annotated factory in `$httpProvider.interceptors`. Each hook is optional.

For interceptors registered as A then B:

1. `A.request`, then `B.request` (each gets the config and returns a config or a promise).
2. Request transforms, the XHR, response transforms.
3. `B.response`/`B.responseError`, then `A.response`/`A.responseError`.

- A hook must return something. Returning nothing from `request` breaks the request; from `response` it gives the caller `undefined`.
- `responseError` that returns a plain value turns the failure into **success**. Re-reject with `$q.reject(rejection)`.
- `requestError` and `responseError` receive whatever the previous step rejected with, including exceptions from earlier hooks.
- Injecting `$http` into an interceptor factory causes `[$injector:cdep]`. Inject `$injector` and call `$injector.get('$http')` inside the hook.

### Refresh the token and retry once

Guard against loops twice: never refresh for the refresh call itself, and mark the retried config. Share one refresh among parallel failures.

```js
// @example http-token-refresh
angular.module('httpAuth', [])
  .value('session', { token: 'old' })
  .factory('authInterceptor', ['$q', '$injector', 'session', function ($q, $injector, session) {
    var refreshing = null;
    function refresh() {
      if (!refreshing) {
        refreshing = $injector.get('$http').post('/auth/refresh', {}, { skipAuthRetry: true })
          .then(function (response) { session.token = response.data.token; })
          .finally(function () { refreshing = null; });
      }
      return refreshing;
    }
    return {
      request: function (config) {
        config.headers.Authorization = 'Bearer ' + session.token;
        return config;
      },
      responseError: function (rejection) {
        var config = rejection.config;
        if (rejection.status !== 401 || !config || config.skipAuthRetry) {
          return $q.reject(rejection);
        }
        config.skipAuthRetry = true;
        if (config.headers.Authorization !== 'Bearer ' + session.token) { return $injector.get('$http')(config); }
        return refresh().then(function () {
          return $injector.get('$http')(config);
        }, function () {
          return $q.reject(rejection);
        });
      }
    };
  }])
  .config(['$httpProvider', function ($httpProvider) {
    $httpProvider.interceptors.push('authInterceptor');
  }]);
describe('authInterceptor', function () {
  beforeEach(module('httpAuth'));
  it('refreshes once and replays both requests', inject(function ($http, $httpBackend) {
    var done = jasmine.createSpy('done');
    $httpBackend.expectGET('/a').respond(401);
    $httpBackend.expectGET('/b').respond(401);
    $http.get('/a').then(done, angular.noop);
    $http.get('/b').then(done, angular.noop);
    $httpBackend.expectPOST('/auth/refresh').respond({ token: 'new' });
    $httpBackend.flush(2);
    $httpBackend.expectGET('/a', function (h) { return h.Authorization === 'Bearer new'; }).respond(200);
    $httpBackend.expectGET('/b').respond(401);
    $httpBackend.flush(); // refresh and replays; the second 401 of /b is final
    expect(done.calls.count()).toBe(1);
    $httpBackend.verifyNoOutstandingRequest();
  }));
});
```

The token comparison covers a 401 that arrives after another request already refreshed. This `request` hook adds the token to **every** request: in an app that calls other origins, check `config.url` first so the token does not leak. The replay passes through all interceptors again, so one that rewrites `config.url` must tolerate an already rewritten URL. A replay that fails again rejects the original caller. Any global "log out on 401" logic belongs after the failed refresh, not in the generic branch.

## Transforms

- `transformRequest`: `function (data, headersGetter)`. It receives the caller's object: copy it before changing it.
- `transformResponse`: `function (data, headersGetter, status)`. It runs for **error** responses too: check `status`.

Setting either one in a request config **replaces** the defaults, so JSON serialization or parsing disappears. Append instead:

```js
// @example http-transform-append
describe('transformResponse', function () {
  it('replaces defaults unless concatenated', inject(function ($http, $httpBackend) {
    var replaced, appended;
    function identity(data) { return data; }
    $httpBackend.whenGET('/u').respond('{"n":1}');
    $http.get('/u', { transformResponse: identity })
      .then(function (r) { replaced = r.data; });
    $http.get('/u', { transformResponse: $http.defaults.transformResponse.concat(identity) })
      .then(function (r) { appended = r.data; });
    $httpBackend.flush();
    expect(replaced).toBe('{"n":1}');
    expect(appended).toEqual({ n: 1 });
  }));
});
```

## Caching

`cache: true` uses the `$http` cache; `cache: $cacheFactory('x')` or `$http.defaults.cache` use your own. Only GET and JSONP are cached. The key is the full URL with serialized params; headers are not part of it. Identical requests in flight share one XHR. Error responses are removed.

Entries never expire, and POST, PUT and DELETE do not invalidate them. Clear them yourself: `$cacheFactory.get('$http').remove(fullUrl)` or `.removeAll()`, also on logout.

## XSRF

`$http` copies the `XSRF-TOKEN` cookie into the `X-XSRF-TOKEN` header for same-origin requests. The server must set a cookie that JavaScript can read and must verify the header.

Cross-origin requests get the header only for origins listed in `$httpProvider.xsrfTrustedOrigins` (1.8.1+; `xsrfWhitelistedOrigins` in 1.6.10-1.8.0), for example `'https://api.example.com'`. List only servers you control: they receive the token. Cookies for the cross-origin server also need `withCredentials: true` and CORS support.

## JSONP

The URL must be a trusted resource URL (1.6+): same origin, matched by `$sceDelegateProvider.trustedResourceUrlList` (`resourceUrlWhitelist` before 1.8.1), or wrapped with `$sce.trustAsResourceUrl`. A JSONP response runs as script: trust only that exact endpoint.

```js
$http.jsonp($sce.trustAsResourceUrl('https://api.example.com/search'), {
  params: { q: term },
  jsonpCallbackParam: 'cb' // default 'callback'
});
```

Do not put `callback=JSON_CALLBACK` in the URL or params (1.6+: `[$http:badjsonp]`).

## Uploads and binary responses

```js
var body = new FormData();
body.append('file', file); // a File from the input's change event
$http.post('/upload', body, {
  headers: { 'Content-Type': undefined }, // let the browser add the boundary
  uploadEventHandlers: {
    progress: function (e) { if (e.lengthComputable) { vm.progress = e.loaded / e.total; } }
  }
});
$http.get('/report', { responseType: 'blob' }); // or 'arraybuffer'
```

With a binary `responseType`, an error body is binary too: read it (for example with `FileReader`) before showing a message. `ng-model` does not work on file inputs.

## Replacing `.success()` and `.error()` (removed in 1.6)

| Old | New |
| --- | --- |
| `.success(function (data, status, headers, config) {})` | `.then(function (response) {})`, read `response.data` and so on |
| `.error(function (data, status, headers, config) {})` | `.catch(function (response) {})` |

`.success()` returned the **original** promise and ignored the callback's return value, so callers chaining on it got the response object. `.then()` returns a new promise with your callback's result. Check every caller of a function that returned such a chain. A converted `.catch` must re-reject to keep callers failing. It also receives exceptions thrown in the preceding `.then`, which `.error` did not; `.then(success, error)` keeps the old scope.

```js
return $http.get(url).then(function (response) {
  vm.items = response.data;
  return response; // same value for callers as before
});
```

## Pitfalls

- `$http.get(url).then(fn)` gives `fn` the response, not the data.
- `headers: { 'Content-Type': 'application/x-www-form-urlencoded' }` alone still sends JSON.
- Responses can arrive out of order. Cancel the previous request or ignore stale results.
- `.then(success, error)` does not catch exceptions thrown by `success`; use `.then(success).catch(error)`.

## See also

- [Promises and async](promises-and-async.md)
- [`$resource`](resource.md)
- [Testing](testing.md)
- [Security](security.md)
- [`$http` API](https://docs.angularjs.org/api/ng/service/$http)
- [`$httpProvider` API](https://docs.angularjs.org/api/ng/provider/$httpProvider)
