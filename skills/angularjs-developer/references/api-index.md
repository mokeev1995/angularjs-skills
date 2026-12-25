# API index and offline lookup

Use this to find where a name is described, and to look up anything the references do not cover, without internet access. Links to `docs.angularjs.org` in the references are optional extras: no task requires opening them.

## Where each name is described

| Name | Signature and options | Behavior and traps |
| --- | --- | --- |
| `angular.*` functions, `angular.Module`, `$injector`, `$provide` | [api-core.md](api-core.md) | [modules-and-bootstrap.md](modules-and-bootstrap.md), [dependency-injection.md](dependency-injection.md) |
| `angular.element` methods | [jqlite-and-jquery.md](jqlite-and-jquery.md) | the same |
| `$rootScope.Scope` | [api-services.md](api-services.md) | [scopes-and-digest.md](scopes-and-digest.md) |
| `$compile`, `$compileProvider`, `attrs` | [api-services.md](api-services.md) | [directives.md](directives.md), [components.md](components.md) |
| Definition object of a directive or component, lifecycle hooks | [directives.md](directives.md), [components.md](components.md) | the same |
| `$controller`, `$filter`, `$parse`, `$interpolate` | [api-services.md](api-services.md) | [controllers-and-services.md](controllers-and-services.md), [expressions-and-interpolation.md](expressions-and-interpolation.md) |
| `$http`, `$httpProvider`, `$xhrFactory`, `$jsonpCallbacks`, serializers | [api-services.md](api-services.md) | [http.md](http.md) |
| `$q`, `$timeout`, `$interval` | [api-services.md](api-services.md) | [promises-and-async.md](promises-and-async.md) |
| `$location`, `$anchorScroll` | [api-services.md](api-services.md) | [routing-and-location.md](routing-and-location.md) |
| `$sce`, `$sceDelegate`, `$sanitize`, `linky` | [api-services.md](api-services.md), [api-optional-modules.md](api-optional-modules.md) | [security.md](security.md) |
| `$templateRequest`, `$templateCache`, `$cacheFactory`, `$log`, `$locale`, `$document`, `$window`, `$rootElement`, `$exceptionHandler` | [api-services.md](api-services.md) | [debugging.md](debugging.md), [i18n.md](i18n.md) |
| `$animate`, `$animateCss`, `ngAnimate` directives | [api-services.md](api-services.md), [api-optional-modules.md](api-optional-modules.md) | [animations.md](animations.md) |
| `ng-*` directives, CSS classes | [api-directives.md](api-directives.md) | [built-in-directives.md](built-in-directives.md) |
| Input types, `FormController`, `NgModelController`, `ng-model-options` | [api-directives.md](api-directives.md) | [forms-and-validation.md](forms-and-validation.md), [custom-inputs.md](custom-inputs.md) |
| `select`, `ng-options` | [api-directives.md](api-directives.md) | [built-in-directives.md](built-in-directives.md) |
| Filters: `currency`, `date`, `filter`, `json`, `limitTo`, `lowercase`, `number`, `orderBy`, `uppercase` | [filters.md](filters.md) | the same |
| `ngRoute`, `ngCookies` | [api-optional-modules.md](api-optional-modules.md) | [routing-and-location.md](routing-and-location.md) |
| `ngResource` | [api-optional-modules.md](api-optional-modules.md) | [resource.md](resource.md) |
| `ngMessages`, `ngMessageFormat` | [api-optional-modules.md](api-optional-modules.md) | [forms-and-validation.md](forms-and-validation.md), [i18n.md](i18n.md) |
| `ngAria`, `ngTouch`, `ngParseExt`, `ngComponentRouter` | [api-optional-modules.md](api-optional-modules.md) | [accessibility.md](accessibility.md) |
| `ngMock`, `ngMockE2E` | [api-mocks.md](api-mocks.md) | [testing.md](testing.md) |
| `[module:code]` errors | [error-reference.md](error-reference.md) | [debugging.md](debugging.md) |

For a name that is not in the table, search the references:

```bash
grep -rn 'onChangesTtl' skills/angularjs-developer/references
```

Use the directory in which this skill is installed. Directives are written in kebab case (`ng-model-options`), so search for both spellings.

## Read the installed source

The unminified `angular.js` contains the complete official API documentation as comments, for **exactly the version the project runs**. That makes it a better source than the website, which describes 1.8. Find the file:

```bash
find . \( -name 'angular*.js' -o -name 'angular*.d.ts' \) -not -name '*.min.js' -not -path '*/i18n/*' | head -40
```

Look in `node_modules/angular/`, `bower_components/angular/`, `vendor/`, `lib/`, `wwwroot/`. The optional modules are separate files: `angular-route.js`, `angular-mocks.js`.

| To find | Search in the file |
| --- | --- |
| documentation of a service, directive or type | `@name $http`, `@name ngRepeat` |
| documentation of a method | `@name $http#get`, `@name angular.copy`, `@name form.FormController#$setValidity` |
| all public names | `@ngdoc` with the next line `@name` |
| the implementation | `function \$HttpProvider`, `var ngRepeatDirective` |
| what throws an error | the code in quotes: `'infdig'` |
| the version | `@license AngularJS v` on the first lines |

```bash
grep -n '@name \$http' node_modules/angular/angular.js
```

Then read from the line found to the end of the comment. `@param {string=}` marks an optional parameter, `[count=0]` a default. If the comment and the code disagree, trust the code.

Only a minified file is present: read the version from its header, then look for the unminified file in a package cache (`npm pack angular@1.7.8 --offline`, `~/.m2`, `~/.nuget`), an internal registry, or another project on the machine. Otherwise rely on these references, and use the version marks such as `(1.5+)`.

`@types/angular`, if installed, gives signatures without descriptions; it may describe a newer version than the project runs.

## Check behavior by running it

A short experiment settles a question faster than reading. With `angular` and `jsdom` installed:

```bash
node -e "
var w = new (require('jsdom').JSDOM)('', { runScripts: 'outside-only' }).window;
w.eval(require('fs').readFileSync('node_modules/angular/angular.js', 'utf8'));
console.log(w.angular.injector(['ng']).get('\$filter')('date')(0, 'yyyy', 'UTC'));
"
```

Without `jsdom`, write the question as a spec in the project's test runner, or run it in the browser console through `angular.element(document.body).injector()`.

## Third-party libraries

UI-Router, `angular-translate`, UI Bootstrap and others are not part of AngularJS, and these references do not describe their API. Read the installed copy: `README.md`, `CHANGELOG.md`, the `.d.ts` files (UI-Router 1.x documents every method in `node_modules/@uirouter/*/lib/**/*.d.ts`), and the comments in the unminified build. Then look for existing uses in the project and follow them. Do not write such calls from memory: names differ between major versions.

## See also

- [project-triage.md](project-triage.md), [debugging.md](debugging.md), [error-reference.md](error-reference.md)
- [Official API reference](https://docs.angularjs.org/api) (optional)
