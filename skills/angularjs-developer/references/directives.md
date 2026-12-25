# Directives

Use this when writing or debugging a `.directive()`: definition options, compile and link order, `require`, transclusion, manual `$compile` or DOM events. For `.component()`, bindings and lifecycle hooks, read [components.md](components.md) first.

## Definition

```js
angular.module('app').directive('appTooltip', ['$document', function ($document) {
  return {
    restrict: 'A',
    scope: false,
    link: function (scope, element, attrs, controllers, transclude) {}
  };
}]);
```

The factory runs once per injector, on first use. Per-instance state belongs in `link` or the controller.

| Option | Default | Notes |
| --- | --- | --- |
| `restrict` | `'EA'` (`'A'` before 1.3) | any of `E`, `A`, `C`, `M` |
| `scope` | `false` | `false` share, `true` new child, `{}` isolate |
| `bindToController` | `false` | `true` (1.3+) or a bindings object (1.4+); needs a `controller`, and before 1.5.10 also `controllerAs` |
| `controller`, `controllerAs` | none | locals `$scope`, `$element`, `$attrs`, `$transclude` |
| `require` | own name if it has a controller | string, array or object |
| `priority` | `0` | higher compiles first |
| `terminal` | `false` | stop lower priorities and child compilation |
| `transclude` | `false` | `true`, `'element'` or a slot object |
| `template`, `templateUrl` | none | string or `function (tElement, tAttrs)`; not injectable, no scope |
| `templateNamespace` | `'html'` | `'svg'` or `'math'` for template roots |
| `multiElement` | `false` | allows `name-start` / `name-end` |
| `replace` | `false` | deprecated |
| `compile`, `link` | none | `link` is **ignored** when `compile` is defined |

A factory that returns a function defines only the post-link function.

## Order of execution

For an element and its children:

1. `compile(tElement, tAttrs)`, once per template, highest priority first. Return a post-link function or `{ pre: fn, post: fn }`.
2. Per instance: controllers are constructed, bound, then `$onChanges` and `$onInit`.
3. Pre-link, highest priority first. Children are not linked yet; do not change the DOM.
4. Children go through steps 2 to 6.
5. Post-link, in **reverse** priority order. `link: fn` is post-link.
6. `$postLink`.

So parents get controller and pre-link before children, and post-link after them. Under `ng-repeat`, `compile` runs once and linking once per item. Never attach data-bound watchers or scope references in `compile`.

```js
// @example directives-order
angular.module('directivesOrder', [])
  .value('calls', [])
  .directive('appNode', ['calls', function (calls) {
    return {
      controller: ['$attrs', function ($attrs) { calls.push('ctrl ' + $attrs.appNode); }],
      compile: function (tElement, tAttrs) {
        calls.push('compile ' + tAttrs.appNode);
        return {
          pre: function (scope, element, attrs) { calls.push('pre ' + attrs.appNode); },
          post: function (scope, element, attrs) { calls.push('post ' + attrs.appNode); }
        };
      }
    };
  }]);
describe('directive phases', function () {
  beforeEach(module('directivesOrder'));
  it('nests pre and post', inject(function ($compile, $rootScope, calls) {
    $compile('<div app-node="a"><div app-node="b"></div></div>')($rootScope);
    expect(calls).toEqual(['compile a', 'compile b', 'ctrl a', 'pre a',
      'ctrl b', 'pre b', 'post b', 'post a']);
  }));
});
```

### templateUrl is asynchronous

Even with a cached template, compilation of that element waits for a digest. Parents and siblings carry on, so a parent's post-link and `$postLink` cannot find the template's nodes. Let the child notify the parent through `require`. In tests, provide the template and call `$digest()`.

Only one directive per element may have a template, only one may transclude (`ng-if` and `ng-repeat` excepted, but not `ng-include` or `ng-switch-when`: wrap a transcluding component instead), and an isolate scope cannot share an element with another isolate or `scope: true` directive. Violations throw `$compile:multidir`.

## Scope options

- `scope: false`: you read and write the surrounding scope. Two instances share names, so keep state in the closure or on a new object.
- `scope: true`: one child scope shared by all `true` directives on the element.
- `scope: {}`: isolate, with binding symbols `< @ = &` (see [components.md](components.md)). It applies to the directive's template and link functions. Without a `template` or `templateUrl`, the element's children still see the **outer** scope; so do other directives and `ng-*` attributes on the same element.
- `bindToController`: properties land on the controller instead of the scope. Set `controllerAs` to use them in the template, and read them from `$onInit`, not the constructor (1.6+).

## require

| Prefix | Looks in | Missing |
| --- | --- | --- |
| `name` | same element | throws `$compile:ctreq` |
| `^name` | same element, then ancestors | throws |
| `^^name` | ancestors only | throws |
| `?name`, `?^name`, `?^^name` | as above | `null` |

A string gives the 4th link argument, an array gives an array, an object gives an object. With `bindToController` and an object `require`, the controllers are also set on the directive's controller before `$onInit`. A directive can be required only if it has a `controller`; publish its API there with `this.fn = ...`.

```js
angular.module('app').directive('appItem', function () {
  return {
    require: ['appItem', '^^appList'],
    controller: function () {},
    link: function (scope, element, attrs, ctrls) {
      var self = ctrls[0];
      var list = ctrls[1];
      list.register(self);
      scope.$on('$destroy', function () { list.unregister(self); });
    }
  };
});
```

Deregister on `$destroy`: items come and go with `ng-if` and `ng-repeat`.

## Attributes

Names are normalized: strip `x-` or `data-`, then camelCase across `-`, `:` and `_`. `data-app-tooltip`, `app:tooltip` and `app-tooltip` all match `appTooltip`. `attrs.maxItems` reads `max-items`; `attrs.$attr.maxItems` gives the original name.

| Need | Use |
| --- | --- |
| literal string | `attrs.label` |
| interpolated `title="Hi {{ name }}"` | `attrs.$observe('title', fn)`; inside an isolate or for a template prefer `'@'` |
| expression `max="vm.limit"`, once | `scope.$eval(attrs.max)` |
| expression, tracked | `scope.$watch(attrs.max, fn)` |

- `$observe` calls `fn` on the next digest and then on each change, and returns a deregistration function. In a controller, or in the pre-link of a directive with priority above 100, the attribute may still hold the raw `{{ }}` text.
- `$watch(attrs.title)` on an interpolated value watches the wrong thing: the attribute holds the result string, which is then parsed as an expression.
- In an isolate directive, `scope.$eval(attrs.x)` evaluates against the isolate scope. Declare a binding instead.
- `attrs.$set(name, value)` changes the attribute and notifies `$observe` callbacks. `$addClass` and `$removeClass` go through `$animate` and notify nobody.

## Transclusion

With `transclude`, the content is removed, compiled, and linked on demand against a new scope that inherits from the **outer** scope. That scope is destroyed with the directive's own scope (1.3+). Insert it with `ng-transclude`, or call `$transclude` (5th link argument, or injected into the controller):

```text
$transclude([scope], cloneAttachFn, [futureParentElement], [slotName])
$transclude.isSlotFilled(slotName)   // 1.5+
```

Always pass `cloneAttachFn(clone, transcludedScope)` and insert `clone` there. Each call creates a new scope; when you remove a clone yourself, destroy that scope too. Set values on `transcludedScope` to give the content data:

```js
// @example directives-transclude
angular.module('directivesTransclude', [])
  .directive('appEach', function () {
    return {
      transclude: true,
      scope: { items: '<' },
      link: function (scope, element, attrs, ctrl, $transclude) {
        var rows = [];
        scope.$watchCollection('items', function (items) {
          rows.forEach(function (row) {
            row.clone.remove();
            row.scope.$destroy();
          });
          rows = [];
          angular.forEach(items, function (item) {
            $transclude(function (clone, rowScope) {
              rowScope.item = item;
              element.append(clone);
              rows.push({ clone: clone, scope: rowScope });
            });
          });
        });
      }
    };
  });
describe('appEach', function () {
  beforeEach(module('directivesTransclude'));
  it('renders outer content per item', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.unit = 'px';
    scope.sizes = [1, 2];
    var element = $compile('<div app-each items="sizes"><b>{{ item }}{{ unit }};</b></div>')(scope);
    scope.$digest();
    expect(element.text()).toBe('1px;2px;');
    scope.sizes = [3];
    scope.$digest();
    expect(element.text()).toBe('3px;');
  }));
});
```

`transclude: 'element'` takes the whole element, including lower-priority directives. `element` is then a comment node: insert with `element.after(clone)`. Slots and fallback content are described in [components.md](components.md).

## priority and terminal

Built-in values are listed in [built-in-directives.md](built-in-directives.md). `terminal: true` still runs directives of the same priority, but skips lower ones and the element's children, including `{{ }}`. Do not rely on the order of equal priorities.

## Manual $compile

Prefer a template with `ng-if` or `ng-include`. When you must create DOM at runtime: new scope, insert, link, and destroy **both** later.

```js
var childScope = scope.$new();
var popup = angular.element('<app-popup item="item"></app-popup>');
$document.find('body').append(popup);   // insert first if require or layout matters
$compile(popup)(childScope);
var stopListening = scope.$on('$destroy', close);

function close() {
  stopListening();                      // else each popup leaves a listener on scope
  childScope.$destroy();                // watchers, $onDestroy, scope listeners
  popup.remove();                       // nodes, jqLite data and handlers
}
```

Outside a digest, call `childScope.$digest()` or wrap in `$apply`. Do not compile already compiled DOM again (handlers and watchers double): in your own link function compile only new nodes. Never concatenate user data into the template; put it on the scope.

## DOM events

```js
angular.module('app').directive('appDropdown', ['$document', function ($document) {
  return function postLink(scope, element) {
    function onDocClick(event) {
      if (!element[0].contains(event.target)) {
        scope.$apply(function () { scope.open = false; });
      }
    }
    $document.on('click', onDocClick);
    scope.$on('$destroy', function () { $document.off('click', onDocClick); });
  };
}]);
```

Handlers on the directive's own element are removed with it. Handlers on `$document`, `$window` or other nodes are yours to remove. See [scopes-and-digest.md](scopes-and-digest.md) for `$apply` and `$applyAsync`.

## Pitfalls

- "Directive does nothing": the module is not loaded, the registered name is not camelCase of the attribute, `restrict` excludes the usage, or a `terminal` directive (such as `ng-non-bindable`) blocks it.
- `replace: true` merges attributes badly and needs exactly one root (`$compile:tplrt`). Do not add it. Removing it changes the DOM, so check CSS and selectors.
- A `link` function next to `compile` never runs.
- An error thrown in a link function goes to `$exceptionHandler`; the rest of the page still links. A missing `require`, or an error in a controller constructor or `$postLink`, aborts linking of everything after it.

## See also

- [Components](components.md)
- [Built-in directives](built-in-directives.md)
- [jqLite and jQuery](jqlite-and-jquery.md)
- [Custom inputs](custom-inputs.md)
- [Official directive guide](https://docs.angularjs.org/guide/directive)
- [`$compile` API](https://docs.angularjs.org/api/ng/service/$compile)
