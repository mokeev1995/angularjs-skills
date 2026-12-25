# AngularJS error reference

Use this file when a console message or log line contains `[ns:code]` or an `errors.angularjs.org` URL. Search for the literal id, for example `$injector:unpr`.

## Read an error

```text
[$injector:unpr] Unknown provider: fooProvider <- foo <- MyCtrl
https://errors.angularjs.org/1.8.3/$injector/unpr?p0=fooProvider%20%3C-%20foo%20%3C-%20MyCtrl
```

- `[ns:code]` is the stable id. Errors from `ng` core utilities use `ng:`, filters use their own name (`filter:`, `orderBy:`, `linky:`).
- The URL holds the AngularJS version and the message arguments as `p0`, `p1`, ... (URI encoded). They fill `{0}`, `{1}`, ... in the message template.
- This file covers every code of 1.8.3, so the URL does not have to be opened. For a code from another version, search the installed `angular.js` for it in quotes, for example `'unpr'`: the message text and the condition are next to it.
- `angular.min.js` prints no text, only `[ns:code] http://errors.angularjs.org/1.8.3/ns/code?p0=...`. Decode the parameters (`new URL(url).searchParams.get('p0')`), then take the meaning from this file or load unminified `angular.js` and reproduce. For `$injector:modulerr`, `p1` contains the whole inner error, often another encoded URL: decode repeatedly until you reach the innermost one.
- `angular.errorHandlingConfig({urlErrorParamsEnabled: false, objectMaxDepth: 10})` drops the URL parameters or changes how deeply objects are printed (default depth 5). If a message has no `?p0=`, check for this call.
- Errors thrown inside a digest, `$apply`, or a link function go to `$exceptionHandler` (logged with `$log.error`), and execution continues. The visible symptom can be only a half-rendered view.

## $injector

### `$injector:unpr` unknown provider

The message ends in a chain: `missingProvider <- missing <- requester`. The missing name is the first one without `Provider`.

Causes, most common first:

1. The module that registers the service is not in the app's dependency array.
2. The script file is not loaded, or the name is misspelled (names are case-sensitive).
3. A second `angular.module('x', [])` call recreated the module and dropped earlier registrations.
4. Minified code without annotation. The name is one or two letters (`eProvider <- e`).
5. `$scope`, `$element`, or `$attrs` injected into a service or factory (`$scopeProvider <- $scope`). They are locals of controllers only.
6. A controller injected by name. Use `$controller` or move the logic into a service.
7. In a `config` block, a service was injected instead of a provider. In a `run` block or service, a provider was injected. The config form prints only `Unknown provider: foo`.

Locate: search for the registration of the missing name, then check its module is reachable from the root module. The chain lists the controller only when it asks for the missing name directly. For deeper gaps, search for who injects the second name in the chain.

Fix: add the module dependency, load the file, or annotate with `$inject` or array syntax.

### `$injector:modulerr` module failed to load

`Failed to instantiate module X due to: <inner error>`. It is a wrapper. Read the innermost error, which is usually one of:

1. `$injector:nomod`: a dependency script is missing (`ngRoute` needs `angular-route.js` and `'ngRoute'` in the dependencies).
2. `$injector:unpr`: a `config` block injects a service or a provider that does not exist.
3. A plain `TypeError` or other exception thrown by a `config` or `run` block, or by a provider constructor.
4. Code registered on the built-in `ng` module. Use your own module.

Locate: the nesting order `A ... B ... C` is the dependency path to the failing module `C`. When the name printed is a function body, that anonymous config function failed.

### `$injector:nomod` module not available

`angular.module('x')` was called without a dependency array and `x` does not exist yet.

1. The file that declares `angular.module('x', [deps])` loads later than the file that uses it (concatenation or glob order).
2. That file is not included at all.
3. The name is misspelled.

Fix the load order: the `*.module.js` file first. Do not add `[]` to the failing call to silence it: that creates or replaces the module.

### `$injector:strictdi` function is not annotated

Thrown only with `ng-strict-di` or `{strictDi: true}`. The message names the function, or prints its signature such as `function($http)`. Check controllers, factories, `config`/`run` blocks, directive factories and inline controllers, route `resolve` functions, and decorators. Fix with `['$http', function ($http) {}]` or `fn.$inject = ['$http']`.

### `$injector:cdep` circular dependency

The chain shows the cycle: `a <- b <- a`. The frequent legacy case is an `$http` interceptor that needs a service which needs `$http`. Fix by extracting the shared part into a third service. When that is not possible, inject `$injector` and call `$injector.get('name')` inside the method that runs later, not in the factory body.

## $rootScope

### `$rootScope:infdig` digest did not stabilize

Ten loops (`digestTtl`) ran and a watch still changed. The message lists the watchers of the last 5 loops with `msg` (expression or function source), `newVal`, and `oldVal`.

1. A template expression, or a `<` or `=` binding, calls a function that returns new objects or arrays: `ng-repeat="g in groupByDay(items)"`, a custom filter building new nested objects, `items="getItems()"`, `$scope.$watch(function () { return {}; }, fn)`. Fix: compute once on data change and bind the property.
2. A value that differs every time: `new Date()`, `Math.random()`, or a new trusted object, as in `ng-include="trustedUrl()"` where the function calls `$sce.trustAsResourceUrl` (1.7+: also `{{trustedUrl()}}` in `img` `src` or `a` `href`).
3. A watch listener changes the watched value, or two watches update each other.
4. URL fight: a `$location` watcher appears in the list, from redirects in `$locationChangeStart` or a router that bounce between two URLs.

`ng-repeat` watches its collection shallowly, so a new array of the same objects is stable. Raising `digestTtl` hides the bug.

### `$rootScope:inprog` digest already in progress

`$apply` or `$digest` was called while one was running. Message: `$apply already in progress` or `$digest already in progress`.

1. A callback wrapped in `$scope.$apply` sometimes runs synchronously (cache hit, jQuery plugin, `.trigger()`).
2. Code calls `.focus()`, `.click()`, or `.trigger()` from a watch or handler, and `ng-focus`/`ng-click` applies again.
3. `$apply` called inside `ng-click`, `$http`, `$timeout`, or a controller.

Locate: the stack contains two `$apply`/`$digest` frames. Inspect the inner (topmost) one. Fix: delete the `$apply`, or replace it with `$scope.$applyAsync(fn)` when the caller can be inside or outside a digest. Do not guard with `$$phase`.

## $compile

### `$compile:ctreq` required controller not found

`Controller 'ngModel', required by directive 'x', can't be found!`

1. The required directive is on a parent but `require` has no prefix. Use `^` (self or ancestors) or `^^` (ancestors only).
2. The element has no `ng-model` (or other required directive).
3. The required directive's module is not loaded, so it never matched. Or the name is wrong (use camelCase directive names).
4. The parent relation breaks because the child is outside the parent in the DOM (modals appended to `body`).

Mark an optional one with `?` or `?^`.

### `$compile:multidir` two directives compete on one element

The message names both directives, their modules, what they both want (`new/isolated scope`, `template`, `transclusion`, or a controller name), and the element. Usual causes: two components or isolate-scope directives on one tag, a component name colliding with a library directive, the same directive registered twice (file included twice), or `replace: true` merging the template root's directive with the host's. Fix: rename, wrap one in its own element, or drop the duplicate registration.

### `$compile:nonassign` `=` binding cannot be written back

Thrown when the directive assigns to an `=` property whose attribute is a call, a calculation, or is absent. Locate with the attribute and directive named in the message. Fix: pass a property path, or change the binding to `<` when the child only reads, or `=?` when the attribute may be omitted.

### `$compile:tplrt` `replace: true` template needs one root element

Causes: two sibling roots, bare text, or a `templateUrl` that returned an HTML error page or `index.html`. Wrap in one element or remove `replace` (deprecated).

## $controller

### `$controller:ctrlreg` controller not registered

1. The file is not loaded, or its module is not a dependency of the app.
2. Name mismatch between `ng-controller`, route `controller`, or directive `controller` and `.controller('Name', ...)`.
3. A global function used as a controller. Global lookup is off by default since 1.3, and its `allowGlobals` switch was removed in 1.7. Register it.

Before 1.5.10 the same mistake throws `ng:areq` (`Argument 'X' is not a function, got undefined`).

## ngRepeat and ngModel

### `ngRepeat:dupes` duplicate keys

The message gives the repeater expression, the duplicate key, and the value. Causes: repeated primitives, `track by` on a non-unique or missing property (all `undefined`), or a server returning a string where an array is expected (characters repeat). Fix: `track by item.id` with a unique id, or `track by $index` for static lists. Keep `track by` last in the expression, after filters.

### `ngModel:numfmt` model is not a number

`input[number]` or `input[range]` got a string, typically from JSON or `localStorage`. Convert where the data enters: `model.qty = Number(model.qty)`. If the model must stay a string, add a directive that pushes a `$formatters` entry returning a number and a `$parsers` entry returning a string.

### `ngModel:datefmt` model is not a Date

`input[date]`, `datetime-local`, `time`, `week`, and `month` need a `Date` object. An ISO string from JSON throws. Convert after loading: `model.day = new Date(model.day)`. A date-only ISO string parses as UTC midnight and can show the previous day; see `ng-model-options="{timezone: 'UTC'}"`.

### `ngModel:nonassign` ng-model target is not assignable

`ng-model` points at a literal, a call, a filter result, or a ternary. Bind a property path, or a getter/setter function with `ng-model-options="{getterSetter: true}"`.

## $sce

### `$sce:insecurl` resource URL blocked

A `templateUrl`, `ng-include`, `iframe src`, script or media source, or JSONP URL is not trusted. Only same-origin (`'self'`) is trusted by default.

1. Templates or embeds from another domain, subdomain, port, or protocol (CDN, `http` vs `https`).
2. A dynamic `iframe`/`embed` URL built from data.
3. `$http.jsonp` with a URL that is not trusted (1.6+).

Fix for one value: `$sce.trustAsResourceUrl(url)` computed once, not from the template. Fix for a source: add it to the list, keeping the pattern narrow. `*` does not cross `: / . ? & ;`; `**` matches anything.

```js
angular.module('app').config(['$sceDelegateProvider', function ($sceDelegateProvider) {
  // Before 1.8.1 this method is resourceUrlWhitelist.
  $sceDelegateProvider.trustedResourceUrlList(['self', 'https://cdn.example.com/templates/**']);
}]);
```

### `$sce:unsafe` value must be trusted first

`ng-bind-html` received a plain string and `ngSanitize` is not loaded. Load `angular-sanitize.js` and depend on `'ngSanitize'`. Use `$sce.trustAsHtml` only for markup you control, never for user input.

## $http and $templateRequest

### `$http:badreq` bad request config

`$http` got a non-object (`$http('/api')`), or `url` is not a string (`undefined` from a missing constant or a config property typo such as `URL`). The message prints the received value.

### `$http:baddata` invalid JSON response

The response declares `Content-Type: application/json` but does not parse: empty-ish text like `OK`, an HTML error page, or a truncated body. The message includes the data and the parse error. Fix the server's body or header, or set `transformResponse` for that request. Before 1.6.4 this is a plain `SyntaxError`; before 1.6.6 JSON-looking text with another content type could throw too.

### `$templateRequest:tpload` template failed to load

Named `$compile:tpload` before 1.7. Check the URL and status in the message. Causes: wrong relative path (relative to the page or `<base href>`, not to the script), build step that did not copy the file or fill `$templateCache`, server rewrite or auth redirect. `ng-include` failures do not log this error: they only emit `$includeContentError`.

## ng

### `ng:areq` argument check failed

`Argument 'X' is <what it got>`. Causes: a controller or directive factory name that resolves to `undefined` (file not loaded; before 1.5.10 also unregistered controllers), an annotation array whose last item is not a function (`Argument 'fn' is not a function, got string`), a bad entry in a dependency array (`Argument 'module' is not a function, got ...`), or `angular.bootstrap` modules not passed as an array.

### `ng:btstrpd` element already bootstrapped

`ng-app` plus `angular.bootstrap` on the same element, bootstrapping twice (test or re-init code), or bootstrapping inside an already compiled app. Remove one. A console line `Tried to load AngularJS more than once` is a related sign: check for a second script tag or a template that returns a full page.

## All other codes

### Core `$compile`

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$compile:baddir` | Directive or component name starts with a non-lowercase letter or has surrounding spaces | Rename |
| `$compile:badrestrict` (1.5.10+) | `restrict` has characters other than `E A C M` | Correct the string |
| `$compile:ctxoverride` | `addPropertySecurityContext` set twice with different contexts | Register once |
| `$compile:infchng` | `$onChanges` keeps triggering itself past `onChangesTtl` (10) | Break the parent/child update loop |
| `$compile:iscp` | Invalid `scope`/`bindings` string such as `'='` with trailing junk or `'<*'` | Use `@`, `&`, `=`, `<`, `=*`, plus optional `?` and alias |
| `$compile:missingattr` (1.6.6+) | Required binding absent with `strictComponentBindingsEnabled(true)` | Pass the attribute or mark `?` |
| `$compile:multilink` | A compiled link function reused without cloning | Call with a clone function, or compile again |
| `$compile:noctrl` | `bindToController` object without `controller` | Add a controller |
| `$compile:nodomevents` | Interpolation or property binding on `on*` or `formaction` | Use `ng-click` and similar |
| `$compile:noslot` | `ng-transclude="name"` for a slot not declared in `transclude` | Declare the slot |
| `$compile:reqslot` | A mandatory transclusion slot was not filled | Provide the element or declare it `'?name'` |
| `$compile:selmulti` | `multiple` on `<select>` is bound dynamically | Two selects with `ng-if` |
| `$compile:srcset` | A `$sce` trusted value was set on `srcset` through `$set` | Pass a plain string |
| `$compile:uterdir` | `x-start` has no sibling `x-end` | Pair them under the same parent |

### Injector, controller, cache, timers, promises

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$injector:itkn` | A dependency name in an annotation is not a string | Check `$inject` and array syntax |
| `$injector:pget` | Provider has no `$get` | Add `this.$get` |
| `$injector:undef` | A factory or `$get` returned `undefined` | Add the `return` |
| `$controller:ctrlfmt` | Controller string is not `Name` or `Name as alias` | Fix the attribute |
| `$controller:noscp` | `controllerAs` used by `$controller` without a `$scope` local (mostly tests) | Pass `{$scope: scope}` |
| `$cacheFactory:iid` | Cache id already taken (`templates` and `$http` are built in) | Use another id or `$cacheFactory.get(id)` |
| `$interval:badprom` | `$interval.cancel` got a promise not returned by `$interval` (for example a `.then` result) | Keep the original promise |
| `$timeout:badprom` | Same for `$timeout.cancel` | Keep the original promise |
| `$q:norslvr` | `$q()` called without a resolver function | Use `$q(function (resolve, reject) {})` or `$q.defer()` |
| `$q:qcycle` | A promise resolved with itself | Return a different value |

### Animation

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$animate:nongcls` | `classNameFilter` regex matches the reserved `ng-animate` class | Remove it from the regex |
| `$animate:notcsel` | `.animation()` name does not start with `.` | Use `'.my-class'` |

### Expressions, filters, forms, directives

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$parse:syntax` | Syntax error in an expression (token and column given) | No `if`, loops, `new`, or function literals in templates |
| `$parse:ueoe` | Expression ends early (unclosed quote or bracket) | Close it; check attribute quoting |
| `$parse:lexerr` | Bad number or string escape | Fix the literal |
| `$parse:lval` | Assignment to a non-assignable target | Assign to a property |
| `$parse:esc` | Internal "cannot escape value" | Should not happen; report |
| `filter:notarray` | `filter` applied to a non-array object | Convert to an array or write a filter |
| `orderBy:notarray` | `orderBy` applied to a non-array object | Convert to an array |
| `linky:notstring` | `linky` applied to a non-string | Convert first |
| `ngModel:constexpr` | `ng-true-value`/`ng-false-value` is not a constant | Use a literal |
| `ngModel:nopromise` | An `$asyncValidators` function did not return a promise | Return `$q.resolve()` / `$q.reject()` |
| `ngOptions:iexp` | Malformed `ng-options` | `label for item in items track by item.id` |
| `ngPattern:noregexp` | `ng-pattern` value is not a RegExp | Pass a RegExp or `/.../` string |
| `ngRef:noctrl` | `ng-ref-read` names no controller on the element | Use the directive name or remove it |
| `ngRef:nonassign` | `ng-ref` target not assignable | Use `$ctrl.ref` |
| `ngRepeat:iexp` | Not `item in collection [track by id]` | Fix the expression |
| `ngRepeat:iidexp` | Left side is not an identifier or `(key, value)` | Fix the expression |
| `ngRepeat:badident` | `as alias` is a reserved or invalid name | Rename |
| `ngTransclude:orphan` | `ng-transclude` in a template without `transclude` | Add `transclude: true` |

### jqLite and utilities

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `jqLite:nosel` | `angular.element('.cls')` without jQuery (tag names only) | Load jQuery before AngularJS, or `element.querySelector` |
| `jqLite:onargs` | `.on()` with a selector or data argument | Bind directly or load jQuery |
| `jqLite:offargs` | `.off()` with a selector | Same |
| `ng:aobj` | Non-object passed to `module.info()` | Pass an object |
| `ng:badname` | A module or service named `hasOwnProperty` | Rename |
| `ng:cpi` | `angular.copy(x, x)` | Use different objects |
| `ng:cpta` | `angular.copy` into a TypedArray destination | Omit the destination |
| `ng:cpws` | `angular.copy` of a `window` or scope | Copy only your data |
| `ng:test` | `getTestability` on an element outside the app | Pass the root element |

### `$location` and route

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$location:badpath` | URL path starts with `//` or backslashes | Normalize the link |
| `$location:ipthprfx` | HTML5 mode URL outside the `<base href>` prefix | Fix `<base>` or the URL |
| `$location:isrcharg` | `$location.search()` first argument is not a string or object | Pass one of those |
| `$location:nobase` | `html5Mode` without `<base href>` | Add it, or `{enabled: true, requireBase: false}` |
| `$location:nostate` | `$location.state()` outside HTML5 mode or without History API | Enable `html5Mode` |
| `$route:norout` | `$route.updateParams` with no current route. The docs page is `$route/norout`, but the code throws `ngRoute:norout`: search logs for both | Call after `$routeChangeSuccess` |

### `$http` JSONP, `$resource`

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$http:badjsonp` | JSONP URL has `JSON_CALLBACK` (removed in 1.6), already has the callback parameter, or has two `?` | Remove it; use `jsonpCallbackParam` |
| `$resource:badargs` | More than 4 arguments to an action | `(params, data, success, error)` |
| `$resource:badcfg` | Array response for an object action or the reverse | Set `isArray` on the action |
| `$resource:badmember` | Invalid `@path` in parameter defaults | Use a dotted identifier path |
| `$resource:badname` | Parameter named `hasOwnProperty` | Rename |

### Sanitize and `$sce`

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$sanitize:elclob` | DOM clobbering detected in the input | Treat input as hostile |
| `$sanitize:noinert` | Browser cannot create an inert document | Unsupported environment |
| `$sanitize:uinput` | Input keeps changing when reparsed (possible mXSS) | Reject the input |
| `$sce:icontext` | `trustAs` with an unknown context | Use `$sce.HTML`, `URL`, `RESOURCE_URL` and similar |
| `$sce:iequirks` | IE older than 8 in quirks mode | Add `<!doctype html>` |
| `$sce:imatcher` | Trusted list entry is not `'self'`, string, or RegExp | Fix the entry |
| `$sce:itype` | `trustAs` given a non-string | Pass a string |
| `$sce:iwcard` | `***` in a URL pattern | Use `*` or `**` |

### `$interpolate` (most need `angular-message-format.js`)

| Code | Meaning / trigger | Fix |
| --- | --- | --- |
| `$interpolate:interr` | An expression threw during `{{ }}` evaluation (core) | Read the inner error |
| `$interpolate:noconcat` | Trusted context with several expressions or text plus expression (core), e.g. `src="{{base}}{{path}}"` on an `iframe` | Build one value in code and trust it |
| `$interpolate:nochgmustache` | Custom start/end symbols with `ngMessageFormat` | Keep `{{ }}` or drop the module |
| `$interpolate:unsafe` | `plural`/`select` used in a trusted context | Compute in code |
| `$interpolate:badexpr` | Missing closing operator | Fix the message syntax |
| `$interpolate:dupvalue` | Repeated `plural`/`select` choice | Remove one |
| `$interpolate:logicbug` | Parser internal error | Report with the message text |
| `$interpolate:reqarg` | `plural` or `select` missing after the comma | Add it |
| `$interpolate:reqcomma` | Comma missing after the keyword | Add it |
| `$interpolate:reqopenbrace` | Choice not followed by `{` | Add the brace |
| `$interpolate:reqendbrace` | Choice message not closed | Add `}` |
| `$interpolate:reqendinterp` | Missing `}}` | Close it |
| `$interpolate:reqother` | No `other` choice | Add `other {...}` |
| `$interpolate:unknarg` | Keyword other than `plural`/`select` | Use a filter for other formats |
| `$interpolate:untermstr` | Unterminated string literal | Close the quote |
| `$interpolate:wantstring` | A string was expected | Quote the value |

## See also

- [Debugging](debugging.md)
- [Error reference pages](https://docs.angularjs.org/error)
