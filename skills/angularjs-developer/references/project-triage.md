# Project triage

Use this before the first change in an unfamiliar AngularJS project, or when you need to know which APIs and conventions apply. Run the checks, record the answers, then work the way the project works.

## Version

The installed or served file decides, not the range in a manifest. Check in this order and stop when one answers what the app actually loads:

```bash
# Package manager: declared range, then what is installed and locked
grep -nE '"angular(-[a-z-]+)?" *:' package.json bower.json 2>/dev/null
grep -m1 '"version"' node_modules/angular/package.json bower_components/angular/bower.json 2>/dev/null
grep -nE -A2 '^"?angular@|"(node_modules/)?angular": *\{' yarn.lock package-lock.json 2>/dev/null

# Script tags: CDN URLs and local paths
grep -rnE '<script[^>]+angular' --include='*.html' --include='*.jsp' --include='*.cshtml' --include='*.php' --include='*.erb' . \
  --exclude-dir=node_modules --exclude-dir=bower_components

# Vendored copies, minified or not: the version is in the header comment
find . \( -name node_modules -o -name .git \) -prune -o -name 'angular*.js' -print
grep -rm1 'AngularJS v[0-9]' path/to/angular.min.js
```

- In a running app, evaluate `angular.version.full` in the console. This settles disagreements between files.
- CDN URLs carry the version in the path, such as `ajax.googleapis.com/ajax/libs/angularjs/1.6.4/angular.min.js`.
- A file may have been renamed or bundled into `vendor.js`. Search the bundle for the header text `AngularJS v`, or for `codeName:`, which sits next to the version object.
- Check that `angular` and every `angular-*` module (route, sanitize, mocks and so on) have the same version. Third-party `angular-*` packages (`angular-ui-router`, `angular-translate`) have their own numbering.
- A version above 1.8.3, a suffix, or a scoped `angular` package means a third-party fork or support build. Follow its release notes and do not replace it.

## Build and module system

| Look for | Means | Consequence |
| --- | --- | --- |
| many `<script>` tags, no bundler | globals, order matters | add a new file to the HTML (and to the Karma `files`) after its module declaration |
| `gulpfile.js`, `Gruntfile.js` with concat or uglify | concatenation | check the file globs; `*.module.js` is usually ordered first |
| `webpack.config.js`, `browserify`, `vite.config.js`, `rollup.config.js` | `require` / `import` | a new file must be imported, or the registration never runs |
| `templates.js`, `html2js`, `ngtemplates`, `gulp-angular-templates`, `ngtemplate-loader` | templates precompiled into `$templateCache` | rebuild after editing a template; `templateUrl` must match the cache key |
| `requirejs`, `data-main` | AMD with manual bootstrap | declare dependencies in `define` |

Find how modules are declared and how the app starts:

```bash
grep -rnE "angular\.module\( *['\"][^'\"]+['\"] *, *\[" src app 2>/dev/null   # declarations
grep -rnE "ng-app|ng-strict-di|angular\.bootstrap|strictDi" src app *.html 2>/dev/null
```

Adjust the directories. See [modules-and-bootstrap.md](modules-and-bootstrap.md).

## Router

| Signs | Router |
| --- | --- |
| `ngRoute`, `angular-route`, `$routeProvider`, `ng-view`, `$routeParams` | `ngRoute`: see [routing-and-location.md](routing-and-location.md) |
| `ui.router`, `angular-ui-router` or `@uirouter/angularjs`, `$stateProvider`, `ui-view`, `ui-sref`, `$state.go` | UI-Router |
| `ngComponentRouter`, `ng-outlet`, `ng-link`, `$routeConfig`, `$routerRootComponent` | component router (deprecated, `@angular/router@0.2`) |

UI-Router is a separate library with its own API: named and nested states instead of URL routes, `$transitions` hooks (1.x) or `$stateChange*` events (0.x; off by default in 1.x). Do not apply `$routeProvider`, `$routeChangeStart` or `$routeParams` knowledge to it. The package name does not tell the version: `angular-ui-router` was published for both 0.x and 1.x, `@uirouter/angularjs` for 1.x. Check the installed version and read its `.d.ts` files, README and existing uses in the project; see [Third-party libraries](api-index.md#third-party-libraries).

## Code conventions

```bash
grep -rnE "['\"]ngInject['\"]|@ngInject|\.\\\$inject *=" src app              # annotation style
grep -rnE "ng-annotate|angularjs-annotate" package.json *.config.js gulpfile.js Gruntfile.js
grep -rnE "controllerAs|ng-controller=\"[^\"]+ as |\.component\(" src app
```

- **DI:** inline arrays, `$inject`, a build plugin, or implicit (breaks when minified). Copy the existing style; see [dependency-injection.md](dependency-injection.md).
- **Controllers and views:** `$scope` properties or `controllerAs` (and which alias: `vm`, `$ctrl`, a name); directives or `.component()`. See [controllers-and-services.md](controllers-and-services.md).
- **Language:** ES5 or transpiled (`babel.config.js`, `tsconfig.json`). Do not introduce arrows or `class` into untranspiled code that must run in old browsers.
- **TypeScript:** `@types/angular` (global `angular` namespace, `angular.IScope`, `angular.IHttpService`). Keep its minor version close to the runtime, and type new code the way existing code does. Types can offer APIs the installed runtime lacks.
- **jQuery:** if it loads before AngularJS, `angular.element` is jQuery; if it loads later or not at all, it is jqLite. `ng-jq` (1.4+) overrides. See [jqlite-and-jquery.md](jqlite-and-jquery.md).
- **Hybrid:** `@angular/upgrade` (`UpgradeModule`, `downgradeModule`, `downgradeComponent`) means Angular and AngularJS run together. Apply this skill to the AngularJS side only, and check how it is bootstrapped before looking for `ng-app`.

## Tests

```bash
grep -nE '"(test|lint|build|e2e)[^"]*" *:|karma|jest|vitest|mocha|jasmine|protractor|cypress|playwright|angular-mocks' package.json
ls karma.conf.js jest.config.* protractor*.js 2>/dev/null
```

`angular-mocks` must match the `angular` version. See [testing.md](testing.md).

## Version capabilities

Each row adds to the rows above it.

| Version | Available from here |
| --- | --- |
| 1.2 | `controllerAs`, `track by`, `ng-if`, separate `ngRoute`; `$http().success()` in use |
| 1.3 | `::` one-time binding, `bindToController`, `ng-model-options`, `$validators`, `ngMessages`, `$applyAsync`, `$watchGroup`, `ng-strict-di`; controllers as global functions no longer found by default |
| 1.4 | `module.decorator`, `angular.merge`, `$http` `paramSerializer`, `ng-jq` |
| 1.5 | `.component()`, `<` bindings, `$onInit`, multi-slot transclusion; 1.5.3: `$onChanges` (initial call from 1.5.4), `$onDestroy`, `$postLink`; 1.5.8: `$doCheck`; 1.5.9: `commentDirectivesEnabled`, `cssClassDirectivesEnabled` |
| 1.6 | `.success()` / `.error()` removed, bindings no longer set before the constructor runs, unhandled rejections reported, default hash prefix `!`; 1.6.7: `$injector.loadNewModules`; 1.6.10: `$suspend` |
| 1.7 | pre-assigned bindings cannot be restored; 1.7.1: `ng-ref`; 1.7.3: `ng-prop-*`, `ng-on-*` |
| 1.8 | jqLite and jQuery 3.5 HTML handling change (1.8.0); `trustedResourceUrlList`, `xsrfTrustedOrigins` (1.8.1) |

If the table does not answer, search the installed `angular.js` for the name.

```js
// @example triage-version
describe('runtime version', function () {
  it('is readable from angular.version', function () {
    expect(angular.version.full).toBe('1.8.3');
    expect(angular.version.major).toBe(1);
    expect(angular.version.minor).toBe(8);
  });
});
```

## Recording findings and mixed projects

State the findings in a few lines before changing code, for example: "1.6.4 (bower), gulp concat, ui.router 0.4, inline arrays, `controllerAs vm`, ES5, Karma". Put them in the project's agent or contributor notes only if the user wants that.

When the project mixes styles:

1. Follow the file you are editing.
2. For a new file, follow the newest consistent code in the same feature folder, within what the version supports.
3. Do not convert surrounding code. Mention the inconsistency if it affects the task.

## Pitfalls

- A `package.json` range such as `^1.5.0` says nothing about what is installed. A vendored file or CDN tag can differ from both.
- Several copies can exist (app, tests, old vendor folder). Find which one the HTML and the test config load.
- Tests that run a different version than production hide version bugs.

## See also

- [Modules and bootstrap](modules-and-bootstrap.md)
- [Dependency injection](dependency-injection.md)
- [API index](api-index.md)
- [Official migration guide](https://docs.angularjs.org/guide/migration)
