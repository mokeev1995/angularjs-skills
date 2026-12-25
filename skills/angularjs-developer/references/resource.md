# REST resources with `$resource`

Use this when code uses `ngResource`. Keep using it where the project does; its return values and URL rules differ from `$http`.

## Define a resource

Install `angular-resource` at the same version as `angular` and depend on `ngResource`.

```js
angular.module('app', ['ngResource']).factory('User', ['$resource', function ($resource) {
  return $resource('/api/users/:id', { id: '@id' }, {
    update: { method: 'PUT' },
    search: { method: 'GET', url: '/api/users/search', isArray: true }
  });
}]);
```

Arguments: `url`, `paramDefaults`, `actions`, `options` (`stripTrailingSlashes`, `cancellable`).

| Default action | Method | `isArray` |
| --- | --- | --- |
| `get` | GET | no |
| `query` | GET | yes |
| `save` | POST | no |
| `remove`, `delete` | DELETE | no |

There is no `update`: define it. A custom action with a default name replaces that definition entirely. Action keys are `$http` config keys plus `params`, `url`, `isArray`, `hasBody` (1.6.4+), `interceptor`, `cancellable`.

## Calls

| Call | Returns |
| --- | --- |
| `User.get(params, success, error)` | an empty `User`, filled later |
| `User.query(params, success, error)` | an empty array, filled later |
| `User.save(params, data, success, error)` | an instance built from `data` |
| `user.$save(params, success, error)` | a promise; `user` is updated in place |

- Without a body (GET, DELETE), a single object argument is params. With a body (POST, PUT, PATCH), a single object is data.
- `success(value, responseHeaders, status, statusText)`; `error(httpResponse)`. `status` and `statusText` need 1.5.10+.
- Instance and collection results have `$promise` and `$resolved` (`true` after success or failure). The result itself has no `then`.

```js
// Wrong
User.query().then(render);   // not a promise
var users = User.query();
render(users.length);        // still 0
```

```js
User.query().$promise.then(render);
user.$update().then(done, fail); // instance calls return the promise
```

Binding the returned reference in a template works, because the same object or array is filled when the response arrives. A route `resolve` must return `.$promise`, or the route does not wait:

```js
var resolve = {
  user: ['User', '$route', function (User, $route) {
    return User.get({ id: $route.current.params.id }).$promise;
  }]
};
```

## Updated in place

For a non-array action, a non-empty response body **replaces all own properties** of the instance. Client-only fields are lost after `$save` or `$update`, and a server that returns `{}` empties the object. An empty body leaves it unchanged. Save a copy if the original must survive: `var copy = angular.copy(user); copy.$update();`.

`angular.toJson(instance)` and request bodies omit `$promise`, `$resolved` and `$cancelRequest` through the instance's `toJSON`.

## URL parameters

- A param named in the URL fills that segment; other params go to the query string.
- A missing param removes its segment.
- `'@prop'` in `paramDefaults` or action `params` reads `data.prop` (dotted paths work). It applies to calls with a body and to instance calls. `User.delete({ id: 1 })` passes `id` explicitly; `user.$delete()` reads it from `user`.
- A function value is called with the data on each request.
- Trailing slashes are stripped. For APIs that require them, pass `{ stripTrailingSlashes: false }` as the fourth argument or set `$resourceProvider.defaults.stripTrailingSlashes = false`.
- A port (`http://host:8080/api`) needs no escaping.
- `/.` before the last segment collapses: `'/files/:id/.json'` calls `/files/1.json`. Write `/\.` (in a JS string `'/\\.'`) to keep `/.`.

## `isArray` and `badcfg`

`[$resource:badcfg]` means the response shape does not match the action: an array where `isArray` is false, or an object where it is true. Fix the action, or unwrap an envelope before the check:

```js
var actions = {
  query: {
    method: 'GET',
    isArray: true,
    transformResponse: [angular.fromJson, function (body, headers, status) {
      return status === 200 ? body.items : body;
    }]
  }
};
```

This replaces the default transform (see [http.md](http.md)); `angular.fromJson` throws on an empty body or a non-JSON error page. Array items that are not objects stay plain values. A plain string body raises no error for a non-array action: the instance gets one property per character (`{0: 'h', 1: 'e'}`). Use `$http` for such endpoints or wrap the string in `transformResponse`.

## Interceptors

Action `interceptor` may have `request`, `requestError` (both 1.7+), `response`, `responseError`. Request hooks run before the global `$http` interceptors; response hooks run after them.

`response` receives the HTTP response with `response.resource` set. Its return value is what `$promise` resolves with, so return `response.resource` unless you intend otherwise. A `responseError` that does not return `$q.reject(...)` turns the failure into success.

## Cancellation

With `cancellable: true` (1.5+), non-instance results get `$cancelRequest()`. Instance calls cannot be cancelled. `timeout` must be a number: a promise is ignored.

```js
var User = $resource('/api/users/:id', {}, { query: { method: 'GET', isArray: true, cancellable: true } });
var users = User.query();
users.$cancelRequest(); // rejects with xhrStatus 'abort'
```

## Testing

```js
// @example resource-roundtrip
angular.module('resourceDemo', ['ngResource'])
  .factory('User', ['$resource', function ($resource) {
    return $resource('/api/users/:id', { id: '@id' }, { update: { method: 'PUT' } });
  }]);
describe('User', function () {
  beforeEach(module('resourceDemo'));
  it('fills the returned object and replaces fields on update', inject(function (User, $httpBackend) {
    $httpBackend.expectGET('/api/users/1').respond({ id: 1, name: 'Ann' });
    var user = User.get({ id: 1 });
    expect(user.name).toBeUndefined();
    $httpBackend.flush();
    expect(user.name).toBe('Ann');

    user.draft = true;
    $httpBackend.expectPUT('/api/users/1').respond({ id: 1, name: 'Bo' });
    user.$update();
    $httpBackend.flush();
    expect(user.name).toBe('Bo');
    expect(user.draft).toBeUndefined();
  }));
});
```

`toEqual` on an instance also compares `$promise` and `$resolved`; compare `angular.fromJson(angular.toJson(user))` with the expected data. In 1.7+ `$http` itself is called asynchronously, so a spy on it sees the call only after a digest (`$httpBackend.flush()` digests).

## Pitfalls

- A failed call leaves the returned object or array empty. It reports "Possibly unhandled rejection" (1.6+) if there is neither an error callback nor a `$promise.catch`, and also if you pass a success callback without an error callback (in 1.7+ even with a `$promise.catch`). Pass both callbacks, or use only `$promise`.
- `query` on an existing array variable does not reuse it: each call returns a new array.
- `User.save(user)` posts and returns a new instance; `user.$save()` updates `user`.
- `@id` never adds an id to a GET class call: pass it in params.

## See also

- [HTTP](http.md)
- [Promises and async](promises-and-async.md)
- [Testing](testing.md)
- [`$resource` API](https://docs.angularjs.org/api/ngResource/service/$resource)
