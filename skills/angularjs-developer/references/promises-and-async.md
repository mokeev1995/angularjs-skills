# Promises and asynchronous code

Use this for `$q` chains, "Possibly unhandled rejection", `async`/`await` that does not update the view, and `$timeout`/`$interval`.

## `$q` basics

`$q` callbacks always run asynchronously **inside a digest**. Settling a `$q` promise outside a digest schedules one, so its callbacks still run in the application. In `ngMock` tests nothing runs until you digest or flush.

| Call | Result |
| --- | --- |
| `$q.resolve(x)` (1.4.1+), `$q.when(x)` | promise for a value or any thenable |
| `$q.reject(reason)` | rejected promise |
| `$q(function (resolve, reject) {})` | wraps a callback API; no `notify`; an exception thrown by the function propagates to the caller, not into the promise |
| `$q.all(arrayOrObject)` | array or object of results with the same keys; rejects with the first rejection |
| `$q.race(arrayOrObject)` (1.5.8+) | settles like the first settled input |
| `$q.defer()` | `{ promise, resolve, reject, notify }` |

Methods: `then(onSuccess, onError, onNotify)`, `catch(onError)`, `finally(fn)`.

- `finally` callbacks get **no arguments**, and their return value does not replace the result. A returned promise delays the chain; a throw or rejection replaces it.
- `notify(value)` calls progress callbacks while the promise is pending. It does not settle it. `$interval` promises notify on each tick.
- There is no `$q.allSettled` or `$q.any`. To wait for every result:

```js
$q.all(requests.map(function (p) {
  return p.then(function (v) { return { ok: true, value: v }; },
                function (e) { return { ok: false, error: e }; });
}));
```

## Chaining mistakes

Return the inner promise, and return a rejection to stay rejected.

```js
// Wrong
function load() {
  return $http.get('/user').then(function (r) {
    $http.get('/orders/' + r.data.id);        // not returned: not awaited, errors lost
  }).catch(function (e) { $log.warn(e); });   // returns undefined: now "success"
}
```

```js
function load() {
  return $http.get('/user').then(function (r) {
    return $http.get('/orders/' + r.data.id);
  }).catch(function (e) {
    $log.warn(e);
    return $q.reject(e);
  });
}
```

Do not wrap a promise in `$q.defer()`. It adds code and usually loses the rejection:

```js
// Wrong
function getUser() {
  var d = $q.defer();
  $http.get('/user').then(function (r) { d.resolve(r.data); });
  return d.promise; // never settles on error
}
```

```js
function getUser() {
  return $http.get('/user').then(function (r) { return r.data; });
}
```

Use `defer` or `$q(...)` only for sources that are not promises: events, callbacks, user dialogs.

## Errors and unhandled rejections

A rejection with no handler in its chain is reported to `$exceptionHandler` as `Possibly unhandled rejection: ...` (1.6+). In tests with `ngMock`, that fails the spec.

- Handle the **end** of the chain. `p.then(fn)` creates a new promise; if `p` rejects, the new one is rejected and needs a `catch`.
- Re-rejecting in a `catch` requires the next consumer to handle it.
- Rejections from `$timeout.cancel` and `$interval.cancel` are not reported for the original promise, but are for a chain derived from it: `$timeout(fn, 100).then(next)` reports `canceled` unless it has a `catch`.
- `$qProvider.errorOnUnhandledRejections(false)` silences all reports, including real bugs. Prefer adding handlers.

What happens when a `then` callback throws:

| Version | Behavior |
| --- | --- |
| 1.5 and earlier | passed to `$exceptionHandler`, and the derived promise rejects |
| 1.6+ | only rejects the derived promise; reported only if nothing handles it |

So in 1.6+ a generic `.catch` silently swallows programming errors such as `TypeError`. Log in the handler or rethrow what you do not expect.

```js
// @example promises-thrown-and-cancel
describe('rejections', function () {
  beforeEach(module(['$exceptionHandlerProvider', function (p) { p.mode('log'); }]));
  it('reports only unhandled ones', inject(function ($q, $timeout, $rootScope, $exceptionHandler) {
    var caught;
    $q.resolve().then(function () { throw new Error('boom'); })
      .catch(function (e) { caught = e.message; });
    $rootScope.$digest();
    expect(caught).toBe('boom');
    expect($exceptionHandler.errors.length).toBe(0);

    var timer = $timeout(angular.noop, 100);
    timer.then(angular.noop);
    $timeout.cancel(timer);
    $rootScope.$digest();
    expect($exceptionHandler.errors.length).toBe(1);
  }));
});
```

## Native promises and `async`/`await`

A native promise (`fetch`, a library, any `async` function) does not start a digest. This also applies after `await` on a `$q` or `$http` promise: the code resumes outside the digest, so the view stays stale.

```js
// Wrong
vm.load = async function () {
  var response = await $http.get('/user');
  vm.user = response.data; // not rendered until something else digests
};
```

Safe patterns:

```js
// 1. Bring the native promise back into $q. Its handlers run in a digest.
$q.when(fetchThings()).then(function (things) { vm.things = things; });

// 2. Keep async/await and schedule a digest after the last assignment.
vm.load = async function () {
  try {
    vm.user = (await $http.get('/user')).data;
  } finally {
    $scope.$applyAsync();
  }
};
```

Return `$q.when(nativePromise)` from services so that callers need no care. Errors in an `async` event handler become native unhandled rejections and do not reach `$exceptionHandler`; catch them.

```js
// @example promises-await-digest
describe('await and the digest', function () {
  it('leaves the view stale until a digest', function (done) {
    inject(function ($compile, $rootScope, $q) {
      var element = $compile('<b>{{ name }}</b>')($rootScope);
      var deferred = $q.defer();
      (async function () {
        $rootScope.name = await deferred.promise;
      })();
      $rootScope.$digest();
      setTimeout(function () {      // await has subscribed to the $q promise
        deferred.resolve('Ann');
        $rootScope.$digest();
        setTimeout(function () {    // the code after await has run
          expect($rootScope.name).toBe('Ann');
          expect(element.text()).toBe('');
          $rootScope.$digest();
          expect(element.text()).toBe('Ann');
          done();
        });
      });
    });
  });
});
```

## `$timeout` and `$interval`

```js
var t = $timeout(fn, delay, invokeApply, arg1, arg2);        // fn(arg1, arg2)
var i = $interval(fn, delay, count, invokeApply, arg1, arg2); // count 0 = forever
$timeout.cancel(t);
$interval.cancel(i);
```

- The `$timeout` promise resolves with the return value of `fn`. An exception in `fn` goes to `$exceptionHandler` and rejects it; with no handler on the promise, 1.6+ reports it a second time as unhandled.
- Without extra arguments, the `$interval` callback gets the tick number, starting at 1 (at 0 in 1.4 and earlier). With `count`, the promise resolves after the last tick.
- `invokeApply: false` skips the digest. Changes are then not rendered.
- `cancel` rejects the promise with `'canceled'`. Pass the promise returned by `$timeout`/`$interval` itself: a derived `.then()` promise throws `badprom` (1.7+; earlier versions silently did nothing).
- Neither is cancelled when a scope is destroyed. Cancel in `$onDestroy` or on `$destroy`.
- Debounce by cancelling the previous timer before creating the next one.

## Testing

- `$rootScope.$digest()` delivers `$q` results.
- `$timeout.flush()` or `$flushPendingTasks()` (1.7.3+) runs timeouts; `$interval.flush(ms)` runs intervals.
- Native promises are not flushed by either. Make the spec `async` or use `done`.

See [testing.md](testing.md).

## Pitfalls

- `.then(a, b)`: `b` does not catch errors thrown by `a`.
- `.then(load())` calls `load` immediately. Pass `load`, or a function that calls it.
- `$q.all` does not cancel the other requests when one fails.
- `forEach` with `await` or `then` inside does not wait; collect promises and use `$q.all`.
- A promise bound in a template is not unwrapped (since 1.2). Assign the value in `then`.
- Results can arrive after the component is destroyed or after a newer request. Keep a request counter or flag.

## See also

- [Scopes and the digest](scopes-and-digest.md)
- [HTTP](http.md)
- [Testing](testing.md)
- [`$q` API](https://docs.angularjs.org/api/ng/service/$q)
- [`$timeout` API](https://docs.angularjs.org/api/ng/service/$timeout)
- [`$interval` API](https://docs.angularjs.org/api/ng/service/$interval)
