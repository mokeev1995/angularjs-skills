# API index

Use this to find the official page for a public name. Page URL: `https://docs.angularjs.org/api/<module>/<path>`, where `<path>` is the second segment onward as listed under each module (for example `ng` + `function/angular.copy`). Linked rows are the most used. "Deprecated" means avoid in new code.

## `ng`

Core, loaded automatically.

| Page | Purpose |
| --- | --- |
| `function/angular.module` | create or get a module |
| [type/angular.Module](https://docs.angularjs.org/api/ng/type/angular.Module) | registration methods: component, factory, config, run |
| `function/angular.bootstrap` | start an app manually |
| `function/angular.element` | jqLite or jQuery wrapper |
| `function/angular.injector` | create a standalone injector |
| `function/angular.copy` | deep copy |
| `function/angular.equals` | deep comparison, skips $ properties |
| `function/angular.extend` | shallow merge into destination |
| `function/angular.merge` | Deprecated. deep merge |
| `function/angular.forEach` | iterate arrays and objects |
| `function/angular.bind` | bind this and arguments |
| `function/angular.noop` | empty function |
| `function/angular.identity` | return first argument |
| `function/angular.toJson` | serialize, drops $$ properties |
| `function/angular.fromJson` | parse JSON |
| `function/angular.isArray` | type check |
| `function/angular.isDate` | type check |
| `function/angular.isDefined` | not undefined |
| `function/angular.isElement` | DOM or wrapped element check |
| `function/angular.isFunction` | type check |
| `function/angular.isNumber` | type check, includes NaN |
| `function/angular.isObject` | object check, excludes null |
| `function/angular.isString` | type check |
| `function/angular.isUndefined` | undefined check |
| `object/angular.version` | loaded version |
| `function/angular.errorHandlingConfig` | configure error messages |
| `function/angular.reloadWithDebugInfo` | reload with debug data enabled |
| `function/angular.UNSAFE_restoreLegacyJqLiteXHTMLReplacement` | restore unsafe pre-1.8 jqLite HTML handling |
| [directive/ngApp](https://docs.angularjs.org/api/ng/directive/ngApp) | auto-bootstrap a module |
| `directive/ngJq` | choose jQuery or jqLite |
| [service/$rootScope](https://docs.angularjs.org/api/ng/service/$rootScope) | root scope |
| [type/$rootScope.Scope](https://docs.angularjs.org/api/ng/type/$rootScope.Scope) | watch, digest, events, destroy |
| `provider/$rootScopeProvider` | digest TTL |
| [service/$compile](https://docs.angularjs.org/api/ng/service/$compile) | compile and link; directive definition options |
| [provider/$compileProvider](https://docs.angularjs.org/api/ng/provider/$compileProvider) | register directives and components, debug info |
| `type/$compile.directive.Attributes` | attrs object, $observe, $set |
| [service/$controller](https://docs.angularjs.org/api/ng/service/$controller) | instantiate controllers |
| `provider/$controllerProvider` | register controllers |
| [service/$http](https://docs.angularjs.org/api/ng/service/$http) | HTTP requests |
| [provider/$httpProvider](https://docs.angularjs.org/api/ng/provider/$httpProvider) | defaults, interceptors, XSRF origins |
| `service/$httpBackend` | low-level request backend |
| `service/$httpParamSerializer` | default params serializer |
| `service/$httpParamSerializerJQLike` | jQuery-style params serializer |
| `service/$xhrFactory` | create XMLHttpRequest objects |
| `service/$jsonpCallbacks` | JSONP callback registry |
| [service/$q](https://docs.angularjs.org/api/ng/service/$q) | promises |
| `provider/$qProvider` | unhandled rejection reporting |
| [service/$timeout](https://docs.angularjs.org/api/ng/service/$timeout) | delayed call with digest |
| [service/$interval](https://docs.angularjs.org/api/ng/service/$interval) | repeated call with digest |
| [service/$location](https://docs.angularjs.org/api/ng/service/$location) | read and change the URL |
| [provider/$locationProvider](https://docs.angularjs.org/api/ng/provider/$locationProvider) | HTML5 mode and hash prefix |
| [service/$sce](https://docs.angularjs.org/api/ng/service/$sce) | strict contextual escaping, trustAs |
| [provider/$sceProvider](https://docs.angularjs.org/api/ng/provider/$sceProvider) | enable or disable SCE |
| [provider/$sceDelegateProvider](https://docs.angularjs.org/api/ng/provider/$sceDelegateProvider) | trusted resource URL lists |
| `service/$sceDelegate` | backs $sce |
| [service/$parse](https://docs.angularjs.org/api/ng/service/$parse) | compile expressions to functions |
| `provider/$parseProvider` | literals and identifier characters |
| [service/$interpolate](https://docs.angularjs.org/api/ng/service/$interpolate) | compile {{ }} strings |
| `provider/$interpolateProvider` | change interpolation symbols |
| [service/$filter](https://docs.angularjs.org/api/ng/service/$filter) | call filters from code |
| [provider/$filterProvider](https://docs.angularjs.org/api/ng/provider/$filterProvider) | register filters |
| [service/$templateCache](https://docs.angularjs.org/api/ng/service/$templateCache) | preloaded templates |
| `service/$templateRequest` | fetch and cache templates |
| `provider/$templateRequestProvider` | template request options |
| `service/$cacheFactory` | create caches |
| `type/$cacheFactory.Cache` | cache object methods |
| `service/$exceptionHandler` | central uncaught error hook |
| [service/$log](https://docs.angularjs.org/api/ng/service/$log) | logging |
| `provider/$logProvider` | toggle debug logging |
| `service/$window` | injectable window |
| `service/$document` | wrapped document |
| `service/$rootElement` | application root element |
| `service/$locale` | locale formats and pluralization |
| `service/$anchorScroll` | scroll to hash target |
| `provider/$anchorScrollProvider` | disable automatic scrolling |
| `service/$animate` | DOM changes with animation hooks |
| `provider/$animateProvider` | register and filter animations |
| `service/$animateCss` | core stub of CSS animator |
| [directive/ngController](https://docs.angularjs.org/api/ng/directive/ngController) | attach controller |
| [directive/ngRepeat](https://docs.angularjs.org/api/ng/directive/ngRepeat) | repeat template per item |
| [directive/ngIf](https://docs.angularjs.org/api/ng/directive/ngIf) | add or remove content |
| `directive/ngSwitch` | choose content by value |
| [directive/ngShow](https://docs.angularjs.org/api/ng/directive/ngShow) | show when truthy |
| `directive/ngHide` | hide when truthy |
| [directive/ngInclude](https://docs.angularjs.org/api/ng/directive/ngInclude) | load template with new scope |
| `directive/ngInit` | initialize scope values |
| [directive/ngTransclude](https://docs.angularjs.org/api/ng/directive/ngTransclude) | insert transcluded content |
| `directive/ngNonBindable` | skip compilation |
| `directive/ngCloak` | hide uncompiled template |
| `directive/ngBind` | bind text |
| `directive/ngBindTemplate` | bind text with several {{ }} |
| [directive/ngBindHtml](https://docs.angularjs.org/api/ng/directive/ngBindHtml) | bind sanitized HTML |
| [directive/ngClass](https://docs.angularjs.org/api/ng/directive/ngClass) | conditional CSS classes |
| `directive/ngClassOdd` | classes for odd repeat rows |
| `directive/ngClassEven` | classes for even repeat rows |
| `directive/ngStyle` | inline styles from object |
| `directive/ngRef` | publish controller or element (1.7.1+) |
| `directive/ngProp` | bind a DOM property (1.7.3+) |
| `directive/ngOn` | listen to any DOM event (1.7.3+) |
| `directive/ngPluralize` | plural-aware messages |
| `directive/ngCsp` | CSP-compatible mode |
| `directive/a` | prevents navigation on empty href |
| `directive/ngHref` | href with interpolation |
| `directive/ngSrc` | src with interpolation |
| `directive/ngSrcset` | srcset with interpolation |
| `directive/ngDisabled` | toggle disabled |
| `directive/ngChecked` | toggle checked, one way |
| `directive/ngReadonly` | toggle readonly |
| `directive/ngSelected` | toggle selected |
| `directive/ngOpen` | toggle details open |
| `directive/ngClick` | click handler |
| `directive/ngDblclick` | double click handler |
| `directive/ngMousedown` | mousedown handler |
| `directive/ngMouseup` | mouseup handler |
| `directive/ngMouseover` | mouseover handler |
| `directive/ngMouseenter` | mouseenter handler |
| `directive/ngMouseleave` | mouseleave handler |
| `directive/ngMousemove` | mousemove handler |
| `directive/ngKeydown` | keydown handler |
| `directive/ngKeyup` | keyup handler |
| `directive/ngKeypress` | keypress handler |
| `directive/ngSubmit` | form submit handler |
| `directive/ngFocus` | focus handler |
| `directive/ngBlur` | blur handler |
| `directive/ngCopy` | copy handler |
| `directive/ngCut` | cut handler |
| `directive/ngPaste` | paste handler |
| [directive/form](https://docs.angularjs.org/api/ng/directive/form) | form with validation state |
| `directive/ngForm` | nested form grouping |
| [type/form.FormController](https://docs.angularjs.org/api/ng/type/form.FormController) | form state and methods |
| `directive/input` | input element bindings |
| [directive/ngModel](https://docs.angularjs.org/api/ng/directive/ngModel) | two-way binding for controls |
| [type/ngModel.NgModelController](https://docs.angularjs.org/api/ng/type/ngModel.NgModelController) | formatters, parsers, validators, view value |
| [directive/ngModelOptions](https://docs.angularjs.org/api/ng/directive/ngModelOptions) | debounce, update triggers, getter-setter |
| `type/ModelOptions` | resolved model options object |
| `directive/ngChange` | run on user-driven change |
| `directive/ngValue` | non-string value for radio, option |
| `directive/ngList` | delimited string to array |
| [directive/select](https://docs.angularjs.org/api/ng/directive/select) | select element binding |
| `directive/ngOptions` | generate options from collection |
| `type/select.SelectController` | internal select controller |
| `directive/textarea` | textarea bindings |
| `directive/script` | inline ng-template scripts |
| `directive/ngRequired` | conditional required validator |
| `directive/ngPattern` | regex validator |
| `directive/ngMinlength` | minimum length validator |
| `directive/ngMaxlength` | maximum length validator |
| `input/input[text]` | text input |
| `input/input[number]` | numeric model |
| `input/input[email]` | email validation |
| `input/input[url]` | URL validation |
| `input/input[checkbox]` | boolean or custom values |
| `input/input[radio]` | one-of-many choice |
| `input/input[range]` | slider |
| `input/input[date]` | Date model, date |
| `input/input[datetime-local]` | Date model, date and time |
| `input/input[time]` | Date model, time |
| `input/input[week]` | Date model, week |
| `input/input[month]` | Date model, month |
| [filter/filter](https://docs.angularjs.org/api/ng/filter/filter) | select array items by criteria |
| [filter/orderBy](https://docs.angularjs.org/api/ng/filter/orderBy) | sort collection |
| [filter/date](https://docs.angularjs.org/api/ng/filter/date) | format date |
| `filter/currency` | format money |
| `filter/number` | format number |
| `filter/limitTo` | take part of array or string |
| `filter/json` | serialize for debugging |
| `filter/lowercase` | lowercase string |
| `filter/uppercase` | uppercase string |

`angular.getTestability(rootElement)` is public but has no page: it returns the `$$testability` service that end-to-end tools use to wait for the app.

## `auto`

Injector internals, always available.

| Page | Purpose |
| --- | --- |
| [service/$provide](https://docs.angularjs.org/api/auto/service/$provide) | register providers, decorators, constants |
| [service/$injector](https://docs.angularjs.org/api/auto/service/$injector) | resolve, invoke, annotate |

## `ngRoute`

`angular-route`.

| Page | Purpose |
| --- | --- |
| [provider/$routeProvider](https://docs.angularjs.org/api/ngRoute/provider/$routeProvider) | define routes |
| [service/$route](https://docs.angularjs.org/api/ngRoute/service/$route) | current route, reload, events |
| `service/$routeParams` | current URL parameters |
| [directive/ngView](https://docs.angularjs.org/api/ngRoute/directive/ngView) | render current route |

## `ngResource`

`angular-resource`.

| Page | Purpose |
| --- | --- |
| [service/$resource](https://docs.angularjs.org/api/ngResource/service/$resource) | REST resource classes |
| `provider/$resourceProvider` | default actions, slashes, cancellable |

## `ngCookies`

`angular-cookies`.

| Page | Purpose |
| --- | --- |
| [service/$cookies](https://docs.angularjs.org/api/ngCookies/service/$cookies) | read and write cookies |
| `provider/$cookiesProvider` | default cookie options |

## `ngSanitize`

`angular-sanitize`.

| Page | Purpose |
| --- | --- |
| [service/$sanitize](https://docs.angularjs.org/api/ngSanitize/service/$sanitize) | strip dangerous HTML |
| `provider/$sanitizeProvider` | allow extra elements, attributes |
| `filter/linky` | turn URLs in text into links |

## `ngMessages`

`angular-messages`.

| Page | Purpose |
| --- | --- |
| [directive/ngMessages](https://docs.angularjs.org/api/ngMessages/directive/ngMessages) | show messages for error object |
| `directive/ngMessage` | message for one key |
| `directive/ngMessageExp` | message with dynamic key |
| `directive/ngMessageDefault` | fallback message (1.7.1+) |
| `directive/ngMessagesInclude` | reuse message template |

## `ngMessageFormat`

`angular-message-format`: plural and gender syntax in `{{ }}`. Page: `ngMessageFormat`.

## `ngAnimate`

`angular-animate`.

| Page | Purpose |
| --- | --- |
| [service/$animate](https://docs.angularjs.org/api/ngAnimate/service/$animate) | animation-aware DOM operations |
| `service/$animateCss` | trigger CSS keyframes and transitions |
| `directive/ngAnimateChildren` | animate nested elements too |
| `directive/ngAnimateSwap` | animate content replacement |

## `ngAria`

`angular-aria`: adds ARIA attributes.

| Page | Purpose |
| --- | --- |
| `service/$aria` | ARIA attribute configuration |
| `provider/$ariaProvider` | toggle individual ARIA attributes |

## `ngTouch`

`angular-touch`: swipe support. Whole module deprecated (1.7+).

| Page | Purpose |
| --- | --- |
| `directive/ngSwipeLeft` | left swipe handler |
| `directive/ngSwipeRight` | right swipe handler |
| `service/$swipe` | low-level swipe events |

## `ngParseExt`

`angular-parse-ext`: Unicode identifiers in expressions. Page: `ngParseExt`.

## `ngMock`

`angular-mocks`, tests only.

| Page | Purpose |
| --- | --- |
| `object/angular.mock` | mock namespace |
| [function/angular.mock.module](https://docs.angularjs.org/api/ngMock/function/angular.mock.module) | register modules in tests |
| [function/angular.mock.inject](https://docs.angularjs.org/api/ngMock/function/angular.mock.inject) | inject services into tests |
| `function/angular.mock.module.sharedInjector` | one injector across specs |
| `function/angular.mock.dump` | debug serialization |
| `function/browserTrigger` | simulate browser events |
| [service/$httpBackend](https://docs.angularjs.org/api/ngMock/service/$httpBackend) | fake HTTP backend |
| [service/$componentController](https://docs.angularjs.org/api/ngMock/service/$componentController) | instantiate component controllers |
| `service/$controller` | controller with preset properties |
| [service/$timeout](https://docs.angularjs.org/api/ngMock/service/$timeout) | flush deferred tasks (deprecated methods, 1.7.3+) |
| `service/$interval` | flush intervals |
| `service/$flushPendingTasks` | run pending deferred tasks (1.7.3+) |
| `service/$verifyNoPendingTasks` | assert no pending tasks (1.7.3+) |
| `service/$exceptionHandler` | collected errors |
| `provider/$exceptionHandlerProvider` | rethrow or log mode |
| `service/$log` | inspect logged messages |
| `service/$animate` | queue and flush animations |
| `type/$rootScope.Scope` | count watchers and child scopes |
| `type/angular.mock.TzDate` | Date with fixed timezone |

## `ngMockE2E`

`angular-mocks`, backend-less development and end-to-end tests.

| Page | Purpose |
| --- | --- |
| `service/$httpBackend` | fake backend for running app |

## `ngComponentRouter`

Deprecated component router (`$rootRouter`, `ng-outlet`): not covered by this skill. Page: `ngComponentRouter`.

## See also

- [Built-in directives](built-in-directives.md)
- [Filters](filters.md)
- [Error reference](error-reference.md)
- [API reference root](https://docs.angularjs.org/api)
