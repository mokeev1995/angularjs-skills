# Components

Use this when writing or changing a `.component()` (1.5+), its bindings, lifecycle hooks, `require` or transclusion, or when turning an element directive into a component.

## Definition

```js
angular.module('app').component('userCard', {   // used as <user-card>
  bindings: { user: '<', title: '@', onSave: '&' },
  controller: ['UserService', function (UserService) {
    var vm = this;
    vm.$onInit = function () {};
  }],
  templateUrl: 'user-card.html'                 // refers to $ctrl.user
});
```

| Option | Default | Notes |
| --- | --- | --- |
| `controller` | empty function | constructor, annotated array, or registered name (`'UserCtrl'`, `'UserCtrl as vm'`) |
| `controllerAs` | `$ctrl` | an `as` alias in the `controller` string wins over it |
| `template` | `''` | string, or injectable function with locals `$element`, `$attrs` |
| `templateUrl` | none | string or the same kind of function; annotate it if it injects |
| `bindings` | `{}` | always bound to the controller |
| `transclude` | off | `true`, or an object of slots |
| `require` | none | object; results become controller properties |

A component is always `restrict: 'E'` with an isolate scope. It has no `link`, `compile`, `priority`, `terminal`, `multiElement`, `replace` or `templateNamespace`. Options starting with `$` (router hooks) are copied to the definition object, and to the controller only when it is a plain function.

## Bindings

| Symbol | Receives | Absent attribute | `$onChanges` |
| --- | --- | --- | --- |
| `<` one-way (1.5+) | value of the expression | property is `undefined` | yes |
| `@` | interpolated string; dynamic values need `{{ }}` | property is `undefined` | yes |
| `=` two-way | value, synced in both directions | property is `undefined` | no |
| `&` | function that evaluates the expression in the parent | function returning `undefined` | no |

- `?` (`<?`, `@?`, `=?`, `&?`) makes the attribute optional: nothing is assigned when it is absent, so `&?` lets you test `if (vm.onSave)`.
- `<*` (1.7.1+) and `=*` watch a collection shallowly instead of by reference.
- Rename with `user: '<selectedUser'` (attribute `selected-user`).
- Do not start a binding or attribute name with `data` or `x`. The compiler strips `data-` and `x-`, so `data-items` normalizes to `items` and never matches `dataItems: '<'`.
- `$compileProvider.strictComponentBindingsEnabled(true)` (1.6.6+) makes a missing non-optional attribute throw `$compile:missingattr`.
- Writing to a `=` property whose attribute is not assignable (`value="1 + 1"`) throws `$compile:nonassign`.

### Outputs

Pass data up through `&`. The argument is an object of locals whose names the parent uses in its expression:

```html
<!-- parent --> <user-card on-save="vm.save(user, $reason)"></user-card>
```

Call it as `vm.onSave({ user: copy, $reason: 'edit' })`. `vm.onSave(copy)` passes no `user` to the parent.

### Inputs belong to the parent

`<` only stops *reassignment* from flowing up. Objects and arrays are the parent's own, so `vm.user.name = 'x'` or `vm.items.push(x)` changes the parent's data. Copy in `$onChanges`, edit the copy, and report it through `&`. Reassigning `vm.user` locally lasts until the parent expression yields a different value.

```js
// @example components-bindings
angular.module('componentsBindings', [])
  .component('nameEditor', {
    bindings: { user: '<', onSave: '&' },
    controller: function () {
      var vm = this;
      vm.$onChanges = function (changes) {
        if (changes.user) { vm.draft = angular.copy(vm.user); }
      };
      vm.save = function () { vm.onSave({ user: vm.draft }); };
    },
    template: '<input ng-model="$ctrl.draft.name">'
  });
describe('nameEditor', function () {
  beforeEach(module('componentsBindings'));
  it('edits a copy and ignores mutation of the input', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.user = { name: 'Ann' };
    scope.save = jasmine.createSpy('save');
    var element = $compile('<name-editor user="user" on-save="save(user)"></name-editor>')(scope);
    scope.$digest();
    var ctrl = element.controller('nameEditor');
    ctrl.draft.name = 'Bo';
    ctrl.save();
    expect(scope.user.name).toBe('Ann');
    expect(scope.save).toHaveBeenCalledWith({ name: 'Bo' });
    scope.user.name = 'Cy';          // mutation: no $onChanges
    scope.$digest();
    expect(ctrl.draft.name).toBe('Bo');
    scope.user = { name: 'Di' };     // new reference: $onChanges
    scope.$digest();
    expect(ctrl.draft.name).toBe('Di');
  }));
});
```

## Lifecycle hooks

They are called on any directive controller, not only on components.

| Hook | When | Since |
| --- | --- | --- |
| constructor | before bindings exist (1.6+ default). In 1.5 they already exist. `$compileProvider.preAssignBindingsEnabled(bool)` switches this in 1.5.10 to 1.6.x | |
| `$onChanges(changes)` | first call just before `$onInit`, later after a `<` or `@` value changes | 1.5.3 (first call: 1.5.4) |
| `$onInit()` | bindings and `require` are ready; before pre-link and before child components are created | 1.5.0 |
| `$doCheck()` | once right after `$onInit`, then on every digest pass of the parent scope | 1.5.8 |
| `$postLink()` | after the element and its children are linked | 1.5.3 |
| `$onDestroy()` | the scope *surrounding* the component is destroyed; parent before child | 1.5.3 |

Put initialization in `$onInit`. Older hooks that do not exist are silently never called.

`$onChanges` details:

- `changes` holds only the bindings that changed: test `if (changes.user)`. Each has `currentValue`, `previousValue` and `isFirstChange()` (1.5.4+).
- It compares references and strings. Mutating an array or object never triggers it. Make the parent replace the value, or compare in `$doCheck` and keep that cheap.
- Before 1.7, a literal such as `options="{a: x}"` bound with `<` was deep-watched.
- Later calls run after the digest, followed by another digest. Changing a parent value from inside it can loop until `$compile:infchng`.

`$postLink` does not see children that have a `templateUrl`, or nodes that `ng-if` and `ng-repeat` create later in the digest.

`$onDestroy` belongs to the surrounding scope: it does not run on `element.remove()` or on `element.isolateScope().$destroy()`. For a component compiled by hand, destroy the scope that was passed to `$compile`.

## require

```js
// @example components-require-slots
angular.module('componentsRequire', [])
  .component('appTabs', {
    transclude: true,
    controller: function () {
      var panes = this.panes = [];
      this.add = function (pane) { panes.push(pane); };
      this.remove = function (pane) { panes.splice(panes.indexOf(pane), 1); };
    },
    template: '<ng-transclude></ng-transclude>'
  })
  .component('appPane', {
    require: { tabs: '^^appTabs', form: '?^^form' },
    transclude: { heading: '?paneHeading' },
    bindings: { name: '@' },
    controller: function () {
      var vm = this;
      vm.$onInit = function () { vm.tabs.add(vm); };
      vm.$onDestroy = function () { vm.tabs.remove(vm); };
    },
    template: '<h2 ng-transclude="heading">{{ $ctrl.name }}</h2>'
  });
describe('appPane', function () {
  beforeEach(module('componentsRequire'));
  it('registers with its parent and fills or falls back', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.show = true;
    scope.title = 'from outside';
    var element = $compile('<app-tabs><app-pane name="a"></app-pane>' +
      '<app-pane name="b" ng-if="show"><pane-heading>{{ title }}</pane-heading></app-pane></app-tabs>')(scope);
    scope.$digest();
    var tabs = element.controller('appTabs');
    expect(tabs.panes.length).toBe(2);
    expect(element.find('h2').eq(0).text()).toBe('a');
    expect(element.find('h2').eq(1).text()).toBe('from outside');
    scope.show = false;
    scope.$digest();
    expect(tabs.panes.length).toBe(1);
  }));
});
```

| Prefix | Looks in | Missing controller |
| --- | --- | --- |
| none | own element | `$compile:ctreq` |
| `^` | own element and ancestors | `$compile:ctreq` |
| `^^` | ancestors only | `$compile:ctreq` |
| `?`, `?^`, `?^^` | same as above | `null` |

The name is a directive name in camelCase (`ngModel`, `appTabs`). Each value is a require string, such as `{ ngModel: 'ngModel' }`, or since 1.5.6 omit the name when it equals the key: `{ ngModel: '', appTabs: '^^' }`. Use the object form: a string or array `require` binds nothing to a component's controller.

## Transclusion and slots

- `transclude: true` puts the element's content where the template has `<ng-transclude>`.
- Slots (1.5+): `transclude: { heading: 'paneHeading', actions: '?paneActions' }` maps a slot name to a child element (camelCase in the definition, `<pane-heading>` in HTML). Without `?`, a missing element throws `$compile:reqslot`. Unmatched content goes to the default slot.
- Children of `<ng-transclude>` are fallback content (1.5+; whitespace-only input counts as empty since 1.6).
- Transclusion is evaluated in the **outer** scope. It cannot read the component's `$ctrl` or bindings. To pass data to it, see [directives.md](directives.md).

## Component or directive

Use a component for an element with its own template. Use a directive to add behavior to existing elements (attribute), to work in `compile` or with `priority`/`terminal`, to span `-start`/`-end` elements, to share the outer scope, or to render SVG fragments.

## Converting an element directive

Check each item; a "no" means keep the directive or change the callers first.

- [ ] Used only as an element. A directive without `restrict` also matches attributes (1.3+).
- [ ] No `replace`, `priority`, `terminal`, `multiElement`, `templateNamespace`, or `compile` logic.
- [ ] With `scope: false` or `true`: list every outer name the template and code read, and add bindings. Update all callers.
- [ ] With `scope: {}`: keep the same binding symbols. Changing `=` to `<` breaks callers that expect write-back.
- [ ] Template names change to the `controllerAs` name in use (`$ctrl`, or set the old alias).
- [ ] `require` becomes the object form. The string and array forms bind nothing to the controller.
- [ ] `link` moves into the controller: setup to `$onInit`, DOM work to `$postLink` with `$element`, `$watch` on inputs to `$onChanges` (not for mutated objects), `$destroy` to `$onDestroy`.
- [ ] DOM and scope access from outside (`element.isolateScope()`, tests reading `scope`) is updated to `element.controller('name')`.

## Before 1.5

Use a directive with the same shape:

```js
angular.module('app').directive('userCard', [function () {
  return {
    restrict: 'E',
    scope: {},
    bindToController: { title: '@', onSave: '&', user: '=' },  // object form 1.4+
    controllerAs: '$ctrl',
    controller: function () {},
    templateUrl: 'user-card.html'
  };
}]);
```

In 1.3 write the hash in `scope` and set `bindToController: true`. There is no `<`, no slots and no hooks: bindings are available in the constructor, replace `$onChanges` with `$scope.$watch('$ctrl.user', fn)` and `$onDestroy` with `$scope.$on('$destroy', fn)`. 1.5.0 to 1.5.2 have `$onInit` only; 1.5.3 calls `$onChanges` only for later changes, so also initialize in `$onInit`.

## Pitfalls

- Reading a binding in the constructor gives `undefined` on 1.6+.
- `user="vm.user"` for `<`, `=` and `&` is an expression; `user="{{ vm.user }}"` is wrong there.
- `@` always delivers strings: `count="5"` is `'5'`. Use `<` for numbers, booleans and objects.
- Component names in `.component()` are camelCase; a name with a dash never matches.

## See also

- [Directives](directives.md)
- [Scopes and the digest cycle](scopes-and-digest.md)
- [Controllers and services](controllers-and-services.md)
- [Testing](testing.md)
- [Official component guide](https://docs.angularjs.org/guide/component)
