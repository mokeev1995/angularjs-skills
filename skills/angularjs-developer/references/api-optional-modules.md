# API: optional official modules

Names, options and defaults of `ngRoute`, `ngResource`, `ngCookies`, `ngSanitize`, `ngMessages`, `ngMessageFormat`, `ngAnimate`, `ngAria`, `ngTouch`, `ngParseExt` and the deprecated Component Router. Use this to look up a member of a module that ships as its own `angular-*` file. `ngMock` is in [api-mocks.md](api-mocks.md).

Each module needs its script (`angular-route.js`, npm package `angular-route`) and its name in the dependency array. Its version must equal the version of `angular`.

## ngRoute

| Member | Behavior |
| --- | --- |
| `$routeProvider.when(path, route)` | Adds a route. All route options are in [routing-and-location.md](routing-and-location.md) |
| `$routeProvider.otherwise(route)` | Object, or a string for `redirectTo` |
| `$routeProvider.caseInsensitiveMatch` | Property, default `false`; the default for routes defined after you set it |
| `$routeProvider.eagerInstantiationEnabled(bool?)` (1.6+) | Default `true`: `$route` starts with the app even if `ng-view` appears later |
| `$route.current` | Active route: its options plus `locals` (resolved values, `$scope`, `$template`), `params` (path and query), `pathParams`, `scope` |
| `$route.routes` | Map of all definitions by path |
| `$route.reload()` | Runs the current route again |
| `$route.updateParams(params)` (1.3+) | Changes parameters in the URL; unknown ones go to the query string |
| `$routeParams` | Path and query parameters of the last completed route |
| `<ng-view onload="expr" autoscroll="expr">` | ECA, 400. `autoscroll`: absent means no scrolling, empty means always |

Events on `$rootScope`: `$routeChangeStart(event, next, current)` (can be prevented), `$routeChangeSuccess(event, current, previous)`, `$routeChangeError(event, current, previous, rejection)`, `$routeUpdate(event, current)`. On the scope of the view: `$viewContentLoaded`.

## ngResource

`$resource(url, paramDefaults?, actions?, options?)` returns a class; see [resource.md](resource.md).

| Action key | Meaning |
| --- | --- |
| `method`, `url`, `params`, `isArray` | the request; `params` values may be functions, or `'@prop'` to read from the body |
| `hasBody` (1.6.4+) | send a body with an unusual method; default `true` for POST, PUT, PATCH |
| `cancellable` (1.5+) | adds `$cancelRequest()` to the returned object |
| `interceptor` | `request`, `requestError` (1.7+), `response`, `responseError` for this action |
| `transformRequest`, `transformResponse`, `cache`, `headers`, `timeout`, `withCredentials`, `responseType` | as in `$http`; `timeout` is a number only |

`$resourceProvider.defaults`: `stripTrailingSlashes: true`, `cancellable: false` and `actions` (`get`, `save`, `query`, `remove`, `delete`). `options` in the call overrides the first two. Instances have `$save`, `$remove` and so on, `$promise`, `$resolved`, `toJSON()`.

## ngCookies

`$cookies.get(key)`, `getObject(key)`, `getAll()`, `put(key, value, options?)`, `putObject(key, value, options?)`, `remove(key, options?)` (all 1.4+). Below 1.4, `$cookies` is a plain object with cookies as properties. `$cookieStore` (`get`, `put`, `remove`) is deprecated and was removed in 1.7.

`options`, and `$cookiesProvider.defaults` with the same keys: `path` (default: the base URL path), `domain`, `expires` (a string or a `Date`; absent means a session cookie), `secure`, `samesite` (`'lax'` or `'strict'`, 1.7.1+). To remove a cookie pass the same `path` and `domain` it was written with.

## ngSanitize

- `$sanitize(html)`: cleaned HTML string. `ng-bind-html` calls it for you.
- `$sanitizeProvider.enableSvg(bool?)`, `.addValidElements(list | {htmlElements, htmlVoidElements, svgElements})`, `.addValidAttrs(list)` (the last two 1.6.10+).
- Filter `linky`: `{{ text | linky:target:attributes }}`, output only through `ng-bind-html`. Turns `http`, `https`, `ftp`, `mailto`, `www.` and email addresses into links. `target` is for example `'_blank'`; `attributes` (1.5+) is an object or `function(url)` returning one: `{rel: 'noopener'}`. A non-string throws `[linky:notstring]`.

## ngMessages

```html
<div ng-messages="form.email.$error" ng-messages-multiple role="alert">
  <p ng-message="required">Enter an address.</p>
  <p ng-message="minlength, maxlength">Wrong length.</p>
  <p ng-message-exp="customKey">...</p>
  <div ng-messages-include="shared-messages.html"></div>
  <p ng-message-default>Check this field.</p>
</div>
```

| Directive | Element form |
| --- | --- |
| `ng-messages="object"` | `<ng-messages for="object">` |
| `ng-messages-multiple`: show all, not only the first | attribute `multiple` |
| `ng-message="key"`, or several with spaces or commas | `<ng-message when="key">` |
| `ng-message-exp="expr"`: a string or an array of keys | `<ng-message-exp when-exp="expr">` |
| `ng-messages-include="url"`: a plain string, not an expression | `<ng-messages-include src="url">` |
| `ng-message-default` (1.7.1+): shown when keys are present but none has a message | `<ng-message-default>` |

Messages are tested in document order, so put the important ones first and included templates last. It works with any object of the form `{key: truthy}`.

## ngMessageFormat

Extends `{{ }}`; there is nothing to inject. `{{ n, plural, offset:1 =0 {none} one {one item} other {# items} }}` and `{{ sex, select, male {He} female {She} other {They} }}`. `other` is mandatory, `#` is the number minus the offset, `\` escapes. The delimiters must be `{{` and `}}`. Examples in [i18n.md](i18n.md).

## ngAnimate

`$animate` itself is described in [api-services.md](api-services.md); `ngAnimate` makes it animate. Usage: [animations.md](animations.md).

- `ng-animate-children`: allows child animations while the parent animates; `"false"` or `"off"` forbids them.
- `ng-animate-swap="expr"` (1.5+; A, 550, new scope): replaces the element with enter and leave whenever the value changes. Nothing is shown while the value is falsy, except `0`.
- `$animateCss(element, options)` (1.4+) returns a runner factory: `start()` returns a promise-like runner, `end()` stops it.

| `$animateCss` option | Meaning |
| --- | --- |
| `event`, `structural` | adds the classes `ng-EVENT` and `ng-EVENT-active` (`structural: true`) or `EVENT` |
| `addClass`, `removeClass`, `from`, `to` | classes and styles to animate |
| `duration`, `delay`, `easing` | in **seconds**; `duration: 0` skips the animation; `delay: true` copies the detected delay |
| `transitionStyle`, `keyframeStyle` | raw CSS, such as `'1s linear all'` |
| `stagger`, `staggerIndex` | seconds between siblings, and the position |
| `applyClassesEarly`, `cleanupStyles`, `skipBlocking` | add classes before measuring; remove the `from` and `to` styles at the end; do not suppress transitions during setup |

## ngAria

`$ariaProvider.config(object)`, every key `true` by default: `ariaHidden`, `ariaChecked`, `ariaReadonly`, `ariaDisabled`, `ariaRequired`, `ariaInvalid`, `ariaValue`, `tabindex`, `bindKeydown`, `bindRoleForClick`. Attributes you write yourself are not overwritten. The attribute `ng-aria-disable` switches it off for one element. See [accessibility.md](accessibility.md).

## ngTouch (deprecated since 1.7)

- `ng-swipe-left`, `ng-swipe-right`: statements with `$event`. A swipe is more than 30 px horizontally and less than 75 px vertically. `ng-swipe-disable-mouse` ignores mouse drags.
- `$swipe.bind(element, {start, move, end, cancel}, pointerTypes?)`: `start`, `move` and `end` receive `({x, y}, event)`, `cancel` receives `(event)`. `pointerTypes` defaults to `['mouse', 'touch', 'pointer']`.
- The `ngClick` override that removed the 300 ms delay is off by default from 1.5 and gone in 1.7. Use `<meta name="viewport" content="width=device-width">`.

## ngParseExt

Package `angular-parse-ext`. Load the module and expressions accept Unicode identifiers, such as `{{ größe }}`. Nothing to call. Available from 1.5.4.

## Component Router (`ngComponentRouter`, deprecated)

Shipped as the npm package `@angular/router@0.2.0`, file `angular1/angular_1_router.js`. It is not maintained. Keep it running; do not start new code on it.

```js
angular.module('app', ['ngComponentRouter'])
  .value('$routerRootComponent', 'myApp')
  .component('myApp', {
    template: '<a ng-link="[\'UserDetail\', {id: 1}]">First</a><ng-outlet></ng-outlet>',
    $routeConfig: [
      { path: '/users', name: 'UserList', component: 'userList', useAsDefault: true },
      { path: '/users/:id', name: 'UserDetail', component: 'userDetail' },
      { path: '/admin/...', name: 'Admin', component: 'adminRoot' }
    ]
  })
  .component('userDetail', {
    bindings: { $router: '<' },
    template: '{{ $ctrl.id }} <button ng-click="$ctrl.back()">Back</button>',
    controller: function () {
      this.$routerOnActivate = function (next, previous) { this.id = next.params.id; };
      this.back = function () { this.$router.navigate(['UserList']); };
    }
  });
```

- `path` ending in `/...` means the component has its own `$routeConfig` and `<ng-outlet>`. Write route names in PascalCase. A definition may also have `redirectTo` or `data`.
- Hooks on the controller: `$routerOnActivate(next, previous)`, `$routerOnReuse`, `$routerCanReuse`, `$routerCanDeactivate`, `$routerOnDeactivate`. A returned promise delays navigation; `false` from a `Can` hook cancels it. `$routerCanActivate` is an injectable function on the component definition, not on the controller.
- Navigation: `$router.navigate([...])`, `navigateByUrl(url)`, `generate([...])` with `navigateByInstruction(instruction)`. Names are relative to the router; with the injected `$rootRouter` give the full path of names.

## Pitfalls

- `$route` instantiates lazily when `eagerInstantiationEnabled(false)` is set: with `ng-view` inside a template loaded later, the first route is missed. Inject `$route` in a run block.
- `ng-message` keys are literal. A variable needs `ng-message-exp`.
- `$animateCss` durations are seconds, `$timeout` delays are milliseconds.

## See also

- [routing-and-location.md](routing-and-location.md), [resource.md](resource.md), [forms-and-validation.md](forms-and-validation.md), [animations.md](animations.md), [accessibility.md](accessibility.md), [security.md](security.md)
- [ngRoute](https://docs.angularjs.org/api/ngRoute), [ngMessages](https://docs.angularjs.org/api/ngMessages)
