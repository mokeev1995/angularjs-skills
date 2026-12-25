# API: angular functions, modules, injector

Exact signatures of the `angular.*` helpers, `angular.Module`, `$injector` and `$provide`. Read this to check an argument, a default or a return value; the way to use modules and injection is in [modules-and-bootstrap.md](modules-and-bootstrap.md) and [dependency-injection.md](dependency-injection.md). A trailing `?` marks an optional argument.

## Objects and collections

| Call | Behavior |
| --- | --- |
| `angular.forEach(obj, iterator, context?)` | Calls `iterator.call(context, value, key, obj)`. Returns `obj`. Arrays and array-likes by index, skipping holes; objects by own keys only; `null` and `undefined` are ignored. An object with its own `forEach` method (`Map`, `Set`) is iterated by that method. No way to break; returning `false` does nothing |
| `angular.extend(dst, src...)` | Shallow copy of own keys onto `dst`, returns `dst`. Later sources win. Overwrites with `undefined` if the source key exists |
| `angular.merge(dst, src...)` (1.4+, deprecated) | Deep merge onto `dst`, returns `dst`. Arrays merge by index, not by concatenation. Clones `Date`, `RegExp` and DOM nodes. Prototype pollution below 1.7.9; see [vulnerability-mitigations-old-versions.md](vulnerability-mitigations-old-versions.md) |
| `angular.copy(source, destination?)` | Deep copy. Without `destination` returns the copy, keeping the prototype and circular references. With it, empties `destination` first, fills it, and returns it, so existing references stay valid |
| `angular.equals(a, b)` | Deep comparison, returns a boolean. `NaN` equals `NaN`; dates compare by time, regular expressions by their text. Ignores properties whose name starts with `$` and properties whose value is a function. Scopes, windows and DOM nodes are equal only if identical |
| `angular.toJson(obj, pretty?)` | `JSON.stringify` that drops keys starting with `$$` (`$$hashKey`), and writes `"$SCOPE"`, `"$WINDOW"`, `"$DOCUMENT"` for those objects. `pretty`: `true` means 2 spaces, a number means that many. Returns `undefined` for `undefined` |
| `angular.fromJson(json)` | `JSON.parse` for strings; any other type is returned unchanged. Throws on invalid JSON |
| `angular.bind(self, fn, args...)` | Function with `this` and leading arguments bound. If `fn` is not a function, returns it unchanged |
| `angular.noop()` | Returns `undefined` |
| `angular.identity(value)` | Returns `value` |

`angular.copy` throws `[ng:cpws]` for a scope or window, `[ng:cpi]` when source and destination are the same object, `[ng:cpta]` for a typed array destination. It handles plain objects, arrays, `Date`, `RegExp`, typed arrays, `ArrayBuffer`, `Blob` and DOM nodes. It does **not** copy a `Map`, `Set`, `Promise` or `File`: the result has the right prototype but no internal data, and its methods throw. Getters are read and stored as plain values.

## Type checks

Each takes one value and returns a boolean.

| Call | Notes |
| --- | --- |
| `angular.isUndefined(v)`, `angular.isDefined(v)` | `null` counts as defined |
| `angular.isObject(v)` | `true` for arrays, dates and any non-null `typeof 'object'`; `false` for functions and `null` |
| `angular.isString(v)`, `angular.isNumber(v)` | `typeof` checks: `isNumber(NaN)` is `true`, and numeric strings are not numbers |
| `angular.isDate(v)` | `true` for an invalid `Date` as well |
| `angular.isArray(v)`, `angular.isFunction(v)` | |
| `angular.isElement(v)` | A DOM element, or a jqLite or jQuery object |

There is no `isBoolean`, `isRegExp`, `isPromise` or `isEmpty` on `angular`. `angular.lowercase` and `angular.uppercase` were removed in 1.7: use `String` methods.

## Application

| Call | Behavior |
| --- | --- |
| `angular.module(name, requires?, configFn?)` | With `requires` creates the module, replacing one of the same name; without it returns the existing module or throws `[$injector:nomod]`. `configFn` is the same as calling `.config(configFn)` |
| `angular.bootstrap(element, modules?, config?)` | Starts an app on `element` and returns its injector. `modules` is an array of names, annotated functions or annotated arrays (they run as config blocks). `config.strictDi` defaults to `false`. Throws `[ng:btstrpd]` if the element already belongs to an app |
| `angular.injector(modules, strictDi?)` | New injector without any DOM. Add `'ng'` yourself. `strictDi` defaults to `false`. Each call creates separate service instances |
| `angular.element(htmlOrNode)` | jqLite or jQuery object; see [jqlite-and-jquery.md](jqlite-and-jquery.md) |
| `angular.reloadWithDebugInfo()` (1.3+) | Reloads the page with debug info on, regardless of `debugInfoEnabled(false)` |
| `angular.errorHandlingConfig(config?)` (1.6.3+) | Without an argument returns the settings. `objectMaxDepth` (default 5): depth of objects printed in messages, any non-positive or non-number value removes the limit. `urlErrorParamsEnabled` (1.7.1+, default `true`): append error parameters to the link in the message |
| `angular.getTestability(rootElement)` (1.3+) | Hooks for end-to-end tools: `whenStable(callback)`, `findBindings(element, expression, exact?)`, `findModels(element, expression, exact?)`, `getLocation()`, `setLocation(url)`. Throws `[ng:test]` if the element is not in an app |
| `angular.UNSAFE_restoreLegacyJqLiteXHTMLReplacement()` (1.8+) | Restores the insecure pre-1.8 HTML rewriting in jqLite. Do not call it |
| `angular.version` | `{full: '1.8.3', major: 1, minor: 8, dot: 3, codeName: '...'}` |

Attributes for automatic start: `ng-app="moduleName"` (one per page; the first in document order wins), `ng-strict-di` on the same element, `ng-jq` or `ng-jq="globalName"` (1.4+) on any element to force jqLite or to choose the jQuery global.

Deferred start: set `window.name = 'NG_DEFER_BOOTSTRAP!'` before AngularJS loads. `angular.bootstrap` then waits until `angular.resumeBootstrap(extraModules?)` is called. Test tools use this to add mock modules.

## `angular.Module`

Every method except the `info()` getter returns the module, so calls chain. Except for `constant`, a registration only queues work: errors appear when an injector loads the module.

| Member | Arguments |
| --- | --- |
| `.component(name, options)` (1.5+) | camelCase name and options object, or a map `{name: options}` |
| `.directive(name, factory)` | Injectable factory returning a definition object or a link function, or a map. Several directives may share one name |
| `.controller(name, constructor)` | Or a map |
| `.filter(name, factory)` | Injectable factory returning the filter function. The name must be a valid identifier |
| `.service(name, constructor)` | Created with `new` |
| `.factory(name, factory)` | Must return something other than `undefined` (`[$injector:undef]`) |
| `.provider(name, provider)` | Constructor, annotated array, or object with `$get` |
| `.value(name, value)` | Not available in config blocks |
| `.constant(name, value)` | Available in config blocks; registered before everything else in the module; cannot be decorated |
| `.decorator(name, fn)` (1.4+) | `fn` receives `$delegate` and returns the replacement |
| `.animation(selector, factory)` | Needs `ngAnimate`; the name is a class selector such as `.fade` |
| `.config(fn)` | Injects providers and constants |
| `.run(fn)` | Injects instances and constants, runs once per injector |
| `.info(object?)` (1.6.3+) | Setter returns the module; getter returns the object. `$injector.modules.ng.info().angularVersion` gives the version; the official `ng*` modules have it too |
| `.requires`, `.name` | The dependency array (you can push to it before bootstrap) and the name |

Load order: dependencies first, depth first and each module once; then this module's queue (constants, then registrations in source order), then its config blocks. All run blocks execute at the end, in the same order.

## `$injector`

| Member | Behavior |
| --- | --- |
| `get(name, caller?)` | Returns the instance, creating it on first use. `caller` only appears in error messages |
| `has(name)` | `true` if a provider or instance is registered; does not create it |
| `invoke(fn, self?, locals?)` | Calls an injectable with `this = self`. Names in `locals` win over services |
| `instantiate(Type, locals?)` | `new Type(...)` with injection |
| `annotate(fn, strictDi?)` | Array of dependency names |
| `modules` (1.6.3+) | Map of loaded modules by name |
| `loadNewModules(modules)` (1.6.7+) | Loads more modules into a running app and executes their run blocks. New directives affect only DOM compiled later. Already loaded modules are skipped |
| `strictDi` | Whether strict mode is on |

Get the injector of a running app with `angular.element(rootElement).injector()`. It works with debug info disabled.

```js
// @example api-core-load-new-modules
angular.module('shell', []);
angular.module('reports', []).factory('reportName', function() { return 'sales'; });

var injector = angular.injector(['ng', 'shell']);
injector.has('reportName');            // false
injector.loadNewModules(['reports']);
injector.get('reportName');            // 'sales'
```

## `$provide`

Injected in config blocks. The methods are the same as on the module, but they take effect immediately, in the order you call them.

| Method | Returns |
| --- | --- |
| `provider(name, provider)` | The provider instance |
| `factory(name, $getFn)`, `service(name, constructor)`, `value(name, value)` | The provider instance |
| `constant(name, value)` | `undefined` |
| `decorator(name, fn)` | `undefined`. The service must already be registered, otherwise `[$injector:unpr]` |

All except `decorator` also accept a map as the only argument.

## Pitfalls

- `angular.copy` on a large object or on one holding scopes, DOM nodes or third-party instances is slow and may throw. Copy only the data you need.
- `angular.equals({$id: 1}, {$id: 2})` is `true`: names starting with `$` do not take part. The same applies to deep watches.
- `angular.extend({}, defaults, options)` shares nested objects with `defaults`. Copy them first if they will be changed.
- `angular.forEach` treats an object with a numeric `length` and a matching last index as an array and iterates it by index. A string is iterated by character.

## See also

- [modules-and-bootstrap.md](modules-and-bootstrap.md), [dependency-injection.md](dependency-injection.md), [jqlite-and-jquery.md](jqlite-and-jquery.md)
- [api-services.md](api-services.md)
- [angular functions](https://docs.angularjs.org/api/ng/function)
