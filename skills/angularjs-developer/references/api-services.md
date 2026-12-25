# API: core services and providers

Exact signatures, options, defaults and return values of everything in the `ng` module that you inject. Use this to look up a call; the topic references explain when to use each one. A trailing `?` marks an optional argument. Every provider setter returns the provider for chaining and works as a getter without arguments, unless noted.

## `$rootScope` and scopes

| Member | Behavior |
| --- | --- |
| `$new(isolate?, parent?)` | Child scope. `isolate: true` cuts prototype inheritance. `parent` (default `this`) sets `$parent`, so who destroys the child |
| `$watch(expr, listener?, deep?)` | `expr` is a string or `function(scope)`. `listener(newVal, oldVal, scope)`. `deep: true` compares with `angular.equals` and copies the value. Returns the deregistration function |
| `$watchGroup(exprs, listener)` (1.3+) | `listener(newValues, oldValues, scope)`, once per digest at most. Returns deregistration |
| `$watchCollection(expr, listener)` | Shallow watch of one array or object. Returns deregistration |
| `$digest()` | Digests this scope and its children |
| `$apply(expr?)` | Evaluates `expr` with errors sent to `$exceptionHandler`, then digests from the root. Returns the value |
| `$applyAsync(expr?)` (1.3+) | Queues `expr` and one shared `$apply` for a later tick. Returns nothing |
| `$eval(expr, locals?)` | Evaluates and returns. `locals` override scope properties |
| `$evalAsync(expr, locals?)` | Runs later in the current digest, or schedules one |
| `$on(name, listener)` | `listener(event, args...)`. Returns deregistration |
| `$emit(name, args...)`, `$broadcast(name, args...)` | Up to the root, or down to all descendants; both start at this scope. Return the event object |
| `$destroy()` | Broadcasts `$destroy`, removes the scope, its watchers and listeners |
| `$suspend()`, `$resume()`, `$isSuspended()` (1.7+, also 1.6.10) | Pause watchers of a subtree during digests started above it |
| `$id`, `$parent`, `$root` | `$parent` of the root is `null` |

Event object: `name`, `targetScope` (where it was sent), `currentScope` (whose listener runs; `null` afterwards), `defaultPrevented`, `preventDefault()`, and `stopPropagation()` only for `$emit`.

`$rootScopeProvider.digestTtl(limit?)`: default 10. The setter returns the number, not the provider.

## `$compile`

`$compile(elementOrHtml, transclude?, maxPriority?)` returns `link(scope, cloneAttachFn?, options?)`, which returns the linked element.

- `transclude` is deprecated. `maxPriority` applies only directives below that priority, on the root elements only.
- `cloneAttachFn(clone, scope)`: link a clone and leave the original template intact. Attach the clone inside this callback.
- `options.parentBoundTranscludeFn`, `options.transcludeControllers` (`{name: {instance: ctrl}}`), `options.futureParentElement` (needed for SVG content).

`$compileProvider` methods:

| Method | Default | Purpose |
| --- | --- | --- |
| `directive(name, factory)`, `component(name, options)` | | Register, as on the module |
| `debugInfoEnabled(bool?)` (1.3+) | `true` | `ng-scope` and `ng-binding` classes, `.scope()` data |
| `strictComponentBindingsEnabled(bool?)` (1.6.6+) | `false` | Throw `[$compile:missingattr]` for a missing non-optional binding |
| `onChangesTtl(limit?)` (1.5.3+) | `10` | Rounds of `$onChanges` before `[$compile:infchng]` |
| `commentDirectivesEnabled(bool?)`, `cssClassDirectivesEnabled(bool?)` (1.5.9+) | `true` | Set `false` when no comment or class directives are used, third-party ones included |
| `aHrefSanitizationTrustedUrlList(regexp?)` (1.8.1+) | http, https, ftp, sftp, mailto, tel, file | Allowed link protocols; others get an `unsafe:` prefix |
| `imgSrcSanitizationTrustedUrlList(regexp?)` (1.8.1+) | http, https, ftp, file, blob, `data:image/` | The same for media sources |
| `addPropertySecurityContext(element, property, ctx)` (1.7.3+) | | SCE context for an `ng-prop-*` property; `element` may be `'*'` |
| `preAssignBindingsEnabled(bool?)` (1.5.10 to 1.6.x, removed in 1.7) | `false` from 1.6 | Bindings available in the constructor |

Below 1.8.1 the lists are named `aHrefSanitizationWhitelist` and `imgSrcSanitizationWhitelist`; these names still work in 1.8.3.

Attributes object (`attrs` in link, `$attrs` in a controller):

| Member | Behavior |
| --- | --- |
| `attrs.someName` | Current value under the normalized name. For an interpolated attribute the controller constructor and `$onInit` still see the raw `{{ }}` text; the post-link function sees the result |
| `$observe(name, fn)` | `fn(value)` once in the next digest, then on every interpolated change. Returns deregistration |
| `$set(name, value, writeAttr?, attrName?)` | Updates the property, the DOM and the observers. `null` or `undefined` removes the attribute. `writeAttr: false` leaves the DOM alone |
| `$attr` | Map from normalized name to the name written in the HTML |
| `$addClass(cls)`, `$removeClass(cls)`, `$updateClass(newClasses, oldClasses)` | Change classes through `$animate` |
| `$normalize(name)` | `'data-my-attr'` to `'myAttr'` |

## `$controller`, `$filter`, `$parse`, `$interpolate`

| Call | Behavior |
| --- | --- |
| `$controller(nameOrFn, locals)` | Returns the instance. `'Name as vm'` also publishes it on `locals.$scope`. The global lookup was removed in 1.7 |
| `$controllerProvider.register(name, fn)`, `.has(name)` (1.5.1+) | Register (or a map); check |
| `$filter(name)` | The filter function. `$filterProvider.register(name, factory)`, or a map |
| `$parse(expression)` | Function `(context, locals?)`. Its properties: `assign(context, value)` only for assignable expressions, `literal`, `constant`, `oneTime` |
| `$parseProvider.addLiteral(name, value)` (1.5.1+) | New keyword such as `NaN`; primitives or `undefined` only |
| `$parseProvider.setIdentifierFns(isStart, isContinue)` (1.5.4+) | Both are `function(char, codePoint)`. `ngParseExt` uses it for Unicode names |
| `$interpolate(text, mustHaveExpression?, trustedContext?, allOrNothing?)` | Function `(context)` with `exp` and `expressions`. With `mustHaveExpression`, returns `undefined` for plain text. With `allOrNothing`, the result is `undefined` until every expression is defined |
| `$interpolateProvider.startSymbol(value?)`, `.endSymbol(value?)` | Defaults `{{` and `}}`. `$interpolate.startSymbol()` reads the symbol at run time |

## `$http`

`$http(config)`, `$http.get(url, config?)`, `.head`, `.delete`, `.jsonp` with the same arguments, `$http.post(url, data?, config?)`, `.put`, `.patch`. All return a promise. `$http.pendingRequests` is the array of active configs, `$http.defaults` the run-time defaults.

| Config key | Meaning |
| --- | --- |
| `method`, `url` | `method` defaults to `GET`. `url` is a string or a value from `$sce.trustAsResourceUrl` |
| `params` | Object for the query string; `null` and `undefined` values are skipped |
| `data` | Body. Objects become JSON, except `File`, `Blob` and `FormData` |
| `headers` | Values or `function(config)`; a function returning `null` drops the header |
| `transformRequest` | `function(data, headersGetter)` or an array; replaces the defaults |
| `transformResponse` | `function(data, headersGetter, status)` or an array; replaces the defaults |
| `paramSerializer` (1.4+) | Function, or the name of a service |
| `cache` | `true`, or an object from `$cacheFactory`. GET and JSONP only |
| `timeout` | Milliseconds, or a promise that aborts the request when it resolves |
| `responseType` | `''`, `'arraybuffer'`, `'blob'`, `'document'`, `'json'`, `'text'` |
| `withCredentials` | Boolean |
| `eventHandlers`, `uploadEventHandlers` (1.5.4+) | Map of XHR event to listener, called inside `$apply` |
| `xsrfHeaderName`, `xsrfCookieName` | `'X-XSRF-TOKEN'`, `'XSRF-TOKEN'` |
| `jsonpCallbackParam` (1.6+) | `'callback'` |

Response: `data`, `status`, `statusText`, `config`, `headers(name?)` (lowercased keys without a name), `xhrStatus` (1.6.6+: `'complete'`, `'error'`, `'timeout'`, `'abort'`). A network failure or an abort has `status` of `-1`.

`$httpProvider`:

- `defaults`: any config key as a global default, plus `headers.common`, `.post`, `.put`, `.patch`. `Accept` is `application/json, text/plain, */*`; the three body methods send `Content-Type: application/json`.
- `interceptors`: array of service names or injectable factories. Each returns an object with any of `request`, `requestError`, `response`, `responseError`.
- `useApplyAsync(bool?)`: default `false`. Batches responses that arrive about together into one digest.
- `xsrfTrustedOrigins` (1.8.1+; `xsrfWhitelistedOrigins` from 1.7 and 1.6.10): other origins that receive the token.

Serializers: `$httpParamSerializer` writes arrays as `b=1&b=2` and nested objects as JSON. `$httpParamSerializerJQLike` writes `b[]=1&b[]=2` and `a[x]=1`, and keeps `null` as an empty value. Both sort by key.

Low level: `$xhrFactory(method, url)` (1.4.14+ and 1.5+) returns the XHR object, decorate it for a custom one. `$httpBackend` is the raw transport, replaced by `ngMock`. `$jsonpCallbacks` (1.5.8+) has `createCallback(url)`, `wasCalled(path)`, `getResponse(path)`, `removeCallback(path)`.

## `$q`, `$timeout`, `$interval`

| Call | Behavior |
| --- | --- |
| `$q(function(resolve, reject) {})` (1.3+) | Promise |
| `$q.defer()` | `{promise, resolve(value), reject(reason), notify(progress)}` |
| `$q.when(value, ok?, fail?, progress?)`, `$q.resolve(...)` (1.4+) | Wraps a value or any thenable; the two are the same function |
| `$q.reject(reason)` | Rejected promise |
| `$q.all(arrayOrMap)` | Same shape as the input; rejects on the first rejection |
| `$q.race(arrayOrMap)` (1.5.8+) | First to settle |
| `promise.then(ok?, fail?, progress?)`, `.catch(fn)`, `.finally(fn, progress?)` | Callbacks run in a digest |
| `$qProvider.errorOnUnhandledRejections(bool?)` (1.6+) | Default `true` |
| `$timeout(fn?, delay?, invokeApply?, args...)` | Defaults `0` and `true`. Promise of the return value of `fn` |
| `$timeout.cancel(promise?)` | `true` if it was cancelled in time; the promise rejects with `'canceled'` |
| `$interval(fn, delay, count?, invokeApply?, args...)` | `count: 0` repeats forever. `fn` receives the iteration number unless you pass `args`. The promise notifies on each run and resolves after the last |
| `$interval.cancel(promise?)` | As above. Neither rejection is reported as unhandled |

`cancel(undefined)` returns `false`; any other value not made by the same service throws `badprom` (1.7+).

## `$location` and scrolling

Getters and setters in one: `url(value?)`, `path(value?)`, `search(object | string)` or `search(key, value)`, `hash(value?)`, `state(value?)` (HTML5 mode only). Setters return `$location`. Read-only: `absUrl()`, `protocol()`, `host()`, `port()`. `replace()` makes the next change replace the history entry. `search('key', null)` removes a key, `true` writes it without a value.

`$locationProvider.hashPrefix(prefix?)`: default `'!'` (`''` below 1.6). `$locationProvider.html5Mode(boolOrObject?)`: `{enabled: false, requireBase: true, rewriteLinks: true}`; `rewriteLinks` may be a string naming an attribute that opts a link in.

Events on `$rootScope`: `$locationChangeStart` (can be prevented) and `$locationChangeSuccess`, both `(event, newUrl, oldUrl, newState, oldState)`.

`$anchorScroll(id?)` scrolls to the element with that id or anchor name, by default `$location.hash()`; an empty hash or `'top'` goes to the top. `$anchorScroll.yOffset` (1.3+) is a number, a function, or a jqLite element with `position: fixed`. `$anchorScrollProvider.disableAutoScrolling()` stops scrolling on hash changes.

## `$sce`

Contexts: `$sce.HTML`, `$sce.CSS`, `$sce.URL`, `$sce.MEDIA_URL` (1.7+), `$sce.RESOURCE_URL`, `$sce.JS`.

- `trustAs(ctx, value)`, `trustAsHtml`, `trustAsCss`, `trustAsUrl`, `trustAsMediaUrl` (1.7+), `trustAsResourceUrl`, `trustAsJs`: wrapper, or the value itself if it is `null`, `undefined` or `''`.
- `getTrusted(ctx, value)`, `getTrustedHtml`, `getTrustedCss`, `getTrustedUrl`, `getTrustedMediaUrl`, `getTrustedResourceUrl`, `getTrustedJs`: plain value, or throws. HTML is sanitized when `ngSanitize` is loaded; URL and MEDIA_URL are sanitized instead of rejected.
- `parseAs(ctx, expression)`, `parseAsHtml`, `parseAsCss`, `parseAsUrl`, `parseAsMediaUrl`, `parseAsResourceUrl`, `parseAsJs`: like `$parse`, with the result passed through `getTrusted`.
- `isEnabled()`, `valueOf(value)` (unwraps). `$sceProvider.enabled(bool?)`: default `true`, keep it.
- `$sceDelegate` has `trustAs`, `valueOf`, `getTrusted`. `$sceDelegateProvider.trustedResourceUrlList(list?)` defaults to `['self']`, `bannedResourceUrlList(list?)` to `[]` and wins. Setters return the list. Below 1.8.1: `resourceUrlWhitelist`, `resourceUrlBlacklist`.

## Templates and caches

`$templateRequest(url, ignoreRequestError?)` (1.3+) resolves to the template text through `$templateCache`; on failure it throws `[$templateRequest:tpload]` to `$exceptionHandler` unless ignored, and rejects either way. `.totalPendingRequests` counts downloads. `$templateRequestProvider.httpOptions(config?)` (1.5+) adds `$http` options, for example headers.

`$cacheFactory(id, {capacity: n}?)` creates a cache (least recently used entries drop out above `capacity`) and throws `[$cacheFactory:iid]` for a taken id. `$cacheFactory.get(id)`, `$cacheFactory.info()`. A cache has `put(key, value)` (returns the value; ignores `undefined`), `get(key)`, `remove(key)`, `removeAll()`, `destroy()`, `info()` (`{id, size, capacity}`). `$templateCache` and `$cacheFactory.get('$http')` are such caches.

## `$animate`

Works without `ngAnimate`, only with no animation. `enter(el, parent, after?, options?)`, `move(...)` the same, `leave(el, options?)`, `addClass(el, cls, options?)`, `removeClass(el, cls, options?)`, `setClass(el, add, remove, options?)`, `animate(el, from, to, className?, options?)` return a runner that is a promise with `end()` and `cancel()`. `options`: `addClass`, `removeClass`, `from`, `to`.

`on(event, container, function(element, phase, data))` with phases `'start'` and `'close'`; `off(event, container?, callback?)`; `enabled(bool?)` or `enabled(element, bool?)`; `pin(element, parent)` (1.4+); `cancel(runner)`.

`$animateProvider`: `register('.name', factory)`, `classNameFilter(regexp?)`, `customFilter(function(node, event, options))` (1.6.5+). For `$animateCss` see [api-optional-modules.md](api-optional-modules.md).

## Small services

| Service | Contents |
| --- | --- |
| `$log` | `log`, `info`, `warn`, `error`, `debug`. `$logProvider.debugEnabled(bool?)`: default `true` |
| `$exceptionHandler(error, cause?)` | Default logs through `$log.error`. Override with a factory |
| `$document`, `$window`, `$rootElement` | jqLite document, raw window, jqLite app root |
| `$locale` | `id`, `NUMBER_FORMATS`, `DATETIME_FORMATS`, `pluralCat(n)` |

## Pitfalls

- `$interpolate(text, true)` returns `undefined` for text without expressions: check before calling the result.
- `digestTtl`, sanitization lists and other provider settings exist only in config blocks. The instances have no such methods.
- `$http` header and transform defaults are merged by reference: change a copy, or every request changes.
- `$cacheFactory` caches never expire. Remove entries yourself.

## See also

- [scopes-and-digest.md](scopes-and-digest.md), [http.md](http.md), [promises-and-async.md](promises-and-async.md), [routing-and-location.md](routing-and-location.md), [security.md](security.md), [directives.md](directives.md)
- [api-core.md](api-core.md), [api-directives.md](api-directives.md), [api-optional-modules.md](api-optional-modules.md)
- [Services list](https://docs.angularjs.org/api/ng/service)
