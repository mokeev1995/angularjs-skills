---
name: angularjs-developer
description: Maintain, debug, test and extend legacy AngularJS (Angular 1.x) applications. Use when code contains angular.module, ng-app, ng-controller, ng-repeat, ng-model, $scope, $rootScope, $http, .controller(), .directive(), .component(), .factory() or other ng- templates; when package.json or bower.json depends on "angular" or angular-* modules; or for errors such as "[$injector:unpr]", "[$injector:modulerr]", "[$rootScope:infdig]", "[$rootScope:inprog]" or "[$compile:...]". Covers digest and scopes, DI, directives and components, forms, HTTP and promises, routing, testing, security and performance. Not for Angular 2+ (@angular/core, TypeScript @Component, Angular CLI).
license: MIT
metadata:
  author: angularjs-skills contributors
  version: '1.0'
---

# AngularJS 1.x maintenance

AngularJS and Angular are different frameworks with different APIs. This skill covers AngularJS only, with 1.8.3 (the final release) as the baseline. Older projects are common.

## Is this AngularJS?

| AngularJS (1.x): use this skill | Angular (2+): do not use this skill |
| --- | --- |
| `"angular"` in `package.json` or `bower.json`, or a vendored `angular.js` / `angular.min.js` | `"@angular/core"` in `package.json` |
| `angular.module(...)`, `$scope`, `$http` | `@Component`, `@NgModule`, `bootstrapApplication` |
| `ng-app`, `ng-if`, `ng-repeat`, `ng-click` in HTML | `angular.json` (Angular CLI workspace) |

A hybrid app that uses `@angular/upgrade` contains both. Apply this skill only to its AngularJS parts.

## Workflow

### 1. Triage before advising

Find these in the repository:

- **Version:** the installed `node_modules/angular/package.json`, the lock file, `bower.json`, or the header comment of the vendored `angular.js`. In a running app, `angular.version.full`.
- **Modules and build:** script tags, concatenation, Browserify, webpack or another bundler; where `angular.module('x', [...])` declares each module; `ng-app` or `angular.bootstrap`.
- **Router:** `ngRoute` (`$routeProvider`, `ng-view`), `ui.router` (`$stateProvider`, `ui-view`), the component router, or none.
- **DI style:** inline array, `$inject`, `ng-annotate` / a build plugin (`'ngInject'`), or unannotated. Check for `ng-strict-di`.
- **Tests:** Karma, Jest or another runner; `angular-mocks`; end-to-end tool; the scripts that run them.
- **jQuery:** loaded before AngularJS or not. It changes what `angular.element` returns.

### 2. Follow the project and keep the change small

Match the existing language level (ES5 or transpiled), file layout, naming, controller style (`$scope` or `controllerAs`) and component or directive style. Change what the task needs.

### 3. Check that the API exists in this version

For example, `.component()` needs 1.5+, `$onDestroy` 1.5.3+, and `$scope.$suspend()` 1.6.10+. If unsure, search the installed `angular.js` for the name.

### 4. Stay in AngularJS

Do not use Angular 2+ template syntax or concepts. Do not rewrite, convert to TypeScript, migrate the router or upgrade AngularJS unless the user asks. Report such opportunities instead.

### 5. Verify

Run the project's own tests, lint and build. If none cover the change, say so and state how you checked it, or that you did not.

## Rules that prevent the common mistakes

1. **Annotate every injectable** so that minification cannot break it: `['$http', function ($http) {}]` or `Fn.$inject = ['$http']`. This includes `config` and `run` blocks, directive factories and controllers, `resolve` functions, and decorators.
2. **Trigger a digest from non-AngularJS callbacks.** DOM `addEventListener` and jQuery handlers, `setTimeout`, WebSockets, native promises and third-party libraries do not update the view by themselves. Use `$scope.$apply(fn)`, or `$scope.$applyAsync(fn)` if the callback can also run during a digest. Do not guard with `$scope.$$phase`.
3. **Clean up in `$onDestroy` or on `$destroy`:** `$rootScope.$on` listeners, `$interval` and `$timeout`, listeners on `window` or `document`, and third-party widgets.
4. **Bind through an object, not an inherited primitive.** `ng-if`, `ng-repeat`, `ng-include` and others create child scopes, so `ng-model="name"` writes to the child. Use `ng-model="$ctrl.name"` (`controllerAs`) or `ng-model="form.name"`.
5. **Give `ng-repeat` a `track by` with a unique, stable key** for data that is reloaded: `item in items track by item.id`.
6. **`$http` resolves with a response object**; the data is `response.data`. `.success()` and `.error()` were removed in 1.6. Use `.then()` and `.catch()`.
7. **Keep `angular` and every `angular-*` package on the same exact version.**
8. **Never pass user-controlled data to `$sce.trustAsHtml`** or the other `trustAs*` methods to silence an error. Bind HTML with `ng-bind-html` and load `ngSanitize`. Never build templates or expressions from user input.
9. **AngularJS is end-of-life** (support ended January 2022) and 1.8.3 has published advisories with no upstream fix. Do not claim that upgrading to 1.8.3 makes an app secure. Read [security.md](references/security.md) before security-related work, and [vulnerability-mitigations.md](references/vulnerability-mitigations.md) to handle a CVE or scanner report.

## Symptom to reference

| Symptom | Read |
| --- | --- |
| View does not update, or updates only after a click | [scopes-and-digest.md](references/scopes-and-digest.md) |
| `[$rootScope:infdig]`, `[$rootScope:inprog]` | [scopes-and-digest.md](references/scopes-and-digest.md) |
| `ng-model` value never reaches the controller | [scopes-and-digest.md](references/scopes-and-digest.md), [forms-and-validation.md](references/forms-and-validation.md) |
| Handlers run twice, memory grows after navigation | [scopes-and-digest.md](references/scopes-and-digest.md), [performance-and-production.md](references/performance-and-production.md) |
| `[$injector:unpr]` Unknown provider | [dependency-injection.md](references/dependency-injection.md) |
| `[$injector:modulerr]`, `[$injector:nomod]`, raw `{{ }}` on the page | [modules-and-bootstrap.md](references/modules-and-bootstrap.md), [debugging.md](references/debugging.md) |
| Works in development, breaks when minified | [dependency-injection.md](references/dependency-injection.md) |
| `[ngRepeat:dupes]` | [built-in-directives.md](references/built-in-directives.md) |
| `[$compile:ctreq]`, `[$compile:nonassign]`, directive does nothing | [directives.md](references/directives.md) |
| `[$sce:insecurl]`, `[$sce:unsafe]` | [security.md](references/security.md) |
| "Possibly unhandled rejection" | [promises-and-async.md](references/promises-and-async.md) |
| Route does not match, unexpected `#!` in URLs | [routing-and-location.md](references/routing-and-location.md) |
| "Unexpected request", "No pending request to flush" in tests | [testing.md](references/testing.md) |
| Any other `[module:code]` error | [error-reference.md](references/error-reference.md) |

## References by topic

Read only what the task needs. The references are complete enough to work without internet access; links to `docs.angularjs.org` are optional. For anything missing, read the comments in the installed unminified `angular.js` as described in [api-index.md](references/api-index.md).

- [project-triage.md](references/project-triage.md): identifying version, build, router and conventions.
- [modules-and-bootstrap.md](references/modules-and-bootstrap.md): modules, config and run blocks, bootstrapping, load order.
- [dependency-injection.md](references/dependency-injection.md): annotation, providers and recipes, decorators.
- [scopes-and-digest.md](references/scopes-and-digest.md): scope hierarchy, watchers, digest, events, cleanup.
- [expressions-and-interpolation.md](references/expressions-and-interpolation.md): expression syntax, one-time binding, interpolation.
- [controllers-and-services.md](references/controllers-and-services.md): controllers, `controllerAs`, services and factories.
- [components.md](references/components.md): `.component()`, bindings, lifecycle hooks, transclusion.
- [directives.md](references/directives.md): directive definition, compile and link, `require`, isolate scope.
- [built-in-directives.md](references/built-in-directives.md): behavior and traps of `ng-*` directives.
- [filters.md](references/filters.md): built-in and custom filters.
- [jqlite-and-jquery.md](references/jqlite-and-jquery.md): `angular.element`, DOM work, jQuery plugins.
- [animations.md](references/animations.md): `ngAnimate`.
- [accessibility.md](references/accessibility.md): `ngAria` and accessible templates.
- [i18n.md](references/i18n.md): locales, `ngPluralize`, `ngMessageFormat`.
- [http.md](references/http.md): `$http`, interceptors, caching, XSRF.
- [promises-and-async.md](references/promises-and-async.md): `$q`, `$timeout`, `async`/`await` with the digest.
- [resource.md](references/resource.md): `ngResource`.
- [routing-and-location.md](references/routing-and-location.md): `ngRoute`, `$location`.
- [forms-and-validation.md](references/forms-and-validation.md): form state, validators, `ngMessages`, `ngModelOptions`.
- [custom-inputs.md](references/custom-inputs.md): `ngModelController`, formatters and parsers.
- [testing.md](references/testing.md): `ngMock`, `$httpBackend`, component and directive tests.
- [debugging.md](references/debugging.md): diagnosing in the browser.
- [error-reference.md](references/error-reference.md): error codes with causes and fixes.
- [security.md](references/security.md): SCE, sanitizing, CSP, known advisories.
- [vulnerability-mitigations.md](references/vulnerability-mitigations.md): options per CVE at 1.8.3, hardening module, source patch.
- [vulnerability-mitigations-old-versions.md](references/vulnerability-mitigations-old-versions.md): extra advisories and guards below 1.8.0, jQuery.
- [performance-and-production.md](references/performance-and-production.md): digest cost, watcher count, production settings.

Exact signatures, options and defaults:

- [api-core.md](references/api-core.md): `angular.*` functions, `angular.Module`, `$injector`, `$provide`.
- [api-services.md](references/api-services.md): every `ng` service and provider.
- [api-directives.md](references/api-directives.md): every `ng` directive, input types and formats, form controllers, CSS classes.
- [api-optional-modules.md](references/api-optional-modules.md): `ngRoute`, `ngResource`, `ngCookies`, `ngSanitize`, `ngMessages`, `ngAnimate`, `ngAria`, `ngTouch`, Component Router.
- [api-mocks.md](references/api-mocks.md): `ngMock`, and `ngMockE2E` for running without a server.
- [api-index.md](references/api-index.md): which file describes a name, and how to find anything else in the installed source.

## Upgrading within 1.x

For a version upgrade (for example 1.5 to 1.8), use the separate `angularjs-upgrade` skill. If it is not installed, tell the user: it contains the breaking changes of each version. Go one minor version at a time.
