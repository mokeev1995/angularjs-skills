# Custom inputs and NgModelController

Use this to write a formatter, parser or validator, to build a custom form control or wrap a widget, or to explain why `ng-model` does not update the control or the model. For forms and built-in validators see [forms-and-validation.md](forms-and-validation.md).

## The two pipelines

**View to model** starts when a control calls `ctrl.$setViewValue(value)`:

1. `ng-model-options` may hold the value back (`updateOn`, `debounce`).
2. Commit stops here if the view value is identical to the last committed one.
3. The control becomes dirty.
4. `$parsers` run in array order. A parser that returns `undefined` marks a parse error, stops the chain, and skips all validators.
5. All `$validators` run.
6. If they all pass, `$asyncValidators` run in parallel.
7. The model is written: the parsed value, or `undefined` if invalid (unless `allowInvalid`).
8. `$viewChangeListeners` (and `ng-change`) run, only if the model value changed. `$validate()` also triggers them when it writes the model.

**Model to view** starts when the digest sees a different value or reference in the `ng-model` expression:

1. `$formatters` run in **reverse** array order.
2. If the result differs from `$viewValue`, `$render()` runs and then the validators.

Consequences:

- Parsers never run for model changes from code. Formatters never run for user input.
- `$setViewValue` does not call `$render` and does not change the DOM. To change what is shown, change the model, or call `$setViewValue(value)` and then `$render()`.
- `push` or a property change on the model object is not detected: no formatters, no `$render`, no validation. Assign a new object or array, in both directions.
- While async validators are pending, the model still holds the previous value and `$valid` is `undefined`.
- An invalid value assigned by code stays in the model, but a later `$validate()` that changes validity can clear it.

## Formatters and parsers

In a directive's `link`, `push` adds after the input type's own functions, `unshift` before them.

| Added with | Parser receives | Formatter receives |
| --- | --- | --- |
| `push` | the built-in result (a number for `type="number"`) | the raw model value, before built-ins |
| `unshift` | the raw view string | the built-in result (a string) |

```js
// @example custom-inputs-pipeline
angular.module('inputsMoney', [])
  .directive('appCents', function () {
    return {
      require: 'ngModel',
      link: function (scope, element, attrs, ngModel) {
        ngModel.$parsers.push(function (amount) {
          return amount === null ? null : Math.round(amount * 100);
        });
        ngModel.$formatters.push(function (cents) {
          return ngModel.$isEmpty(cents) ? cents : cents / 100;
        });
      }
    };
  });
describe('appCents', function () {
  beforeEach(module('inputsMoney'));
  it('converts both ways around the number input', inject(function ($compile, $rootScope) {
    $rootScope.cents = 1250;
    var input = $compile('<input type="number" ng-model="cents" app-cents>')($rootScope);
    $rootScope.$digest();
    expect(input.val()).toBe('12.5');
    input.val('3').triggerHandler('change');
    expect($rootScope.cents).toBe(300);
  }));
});
```

## Properties and methods

| Name | Meaning |
| --- | --- |
| `$viewValue` | what the control shows, before parsing (a string for native inputs) |
| `$modelValue` | what ng-model last read or wrote; `undefined` after invalid input |
| `$$rawModelValue` | private: parsed value kept even when invalid; do not depend on it |
| `$render()` | you implement it: copy `$viewValue` into the control |
| `$isEmpty(v)` | override for your value type; `required` uses it |
| `$setValidity(key, v)` | `true` valid, `false` invalid, `undefined` pending, `null` not applicable |
| `$validate()` | rerun validators after something other than the value changes |
| `$setTouched()`, `$setDirty()` | state only; call inside a digest |
| `$processModelValue()` (1.6.7+) | rerun formatters and `$render` for the current model |

## Validator directive

`$validators.name(modelValue, viewValue)` returns a boolean; its key is the name. Let empty values pass, so that `required` owns emptiness. Call `$validate()` when a parameter changes, or the old result stays.

```js
// @example custom-inputs-validator
angular.module('inputsRules', [])
  .directive('appMultipleOf', function () {
    return {
      require: 'ngModel',
      link: function (scope, element, attrs, ngModel) {
        var step;
        ngModel.$validators.multipleOf = function (modelValue) {
          return ngModel.$isEmpty(modelValue) || !step || modelValue % step === 0;
        };
        scope.$watch(attrs.appMultipleOf, function (value) {
          step = value;
          ngModel.$validate();
        });
      }
    };
  });
describe('appMultipleOf', function () {
  beforeEach(module('inputsRules'));
  it('revalidates when the parameter changes', inject(function ($compile, $rootScope) {
    $rootScope.n = 10;
    $rootScope.step = 5;
    $compile('<form name="f"><input type="number" name="n" ng-model="n" app-multiple-of="step"></form>')($rootScope);
    $rootScope.$digest();
    expect($rootScope.f.n.$valid).toBe(true);
    $rootScope.$apply('step = 3');
    expect($rootScope.f.n.$error.multipleOf).toBe(true);
    expect($rootScope.n).toBeUndefined();
    $rootScope.$apply('step = 2');
    expect($rootScope.n).toBe(10);
  }));
});
```

`$validate()` that turns a valid control invalid sets the model to `undefined`, even if code supplied the value; turning valid again restores it. Set `allowInvalid` if the model must survive.

## Async validators

Return a promise: resolve for valid, reject for invalid. Returning anything else throws `[ngModel:nopromise]`. Any rejection counts as invalid, including a server outage, so decide what a failed request means. They run on every committed change, so debounce with `ng-model-options`. Results of superseded runs are ignored, but the requests are not cancelled.

```js
// @example custom-inputs-async
angular.module('inputsAsync', [])
  .directive('appFreeLogin', ['$q', '$http', function ($q, $http) {
    return {
      require: 'ngModel',
      link: function (scope, element, attrs, ngModel) {
        ngModel.$asyncValidators.freeLogin = function (modelValue) {
          if (ngModel.$isEmpty(modelValue)) { return $q.resolve(); }
          return $http.get('/logins', { params: { q: modelValue } }).then(function (response) {
            return response.data.free ? true : $q.reject();
          });
        };
      }
    };
  }]);
describe('appFreeLogin', function () {
  beforeEach(module('inputsAsync'));
  it('waits for the debounce, then the server', inject(function ($compile, $rootScope, $timeout, $httpBackend) {
    $compile('<form name="f"><input name="l" ng-model="login" app-free-login ' +
      'ng-model-options="{ debounce: 300 }"></form>')($rootScope);
    $rootScope.$digest();
    $httpBackend.expectGET('/logins?q=bob').respond({ free: false });
    $rootScope.f.l.$setViewValue('bob');
    expect($rootScope.f.$pending).toBeUndefined();
    $timeout.flush(300);
    expect($rootScope.f.$pending.freeLogin.length).toBe(1);
    expect($rootScope.f.$valid).toBeUndefined();
    $httpBackend.flush();
    expect($rootScope.f.l.$error.freeLogin).toBe(true);
    expect($rootScope.login).toBeUndefined();
  }));
});
```

## Component as a form control

Require `ngModel`, set `$render` in `$onInit`, report changes with `$setViewValue`. Then `required`, `ng-change`, validators and form state work on the component tag. Focus and blur events of inner elements do not reach the host's `ng-touched` handling, so call `$setTouched()` yourself.

```js
// @example custom-inputs-component
angular.module('inputsStars', [])
  .component('appStars', {
    require: { ngModel: 'ngModel' },
    template: '<button type="button" ng-repeat="n in [1, 2, 3]" ng-click="$ctrl.pick(n)" ' +
      'ng-blur="$ctrl.ngModel.$setTouched()" aria-pressed="{{ $ctrl.value === n }}">{{ n }}</button>',
    controller: function () {
      var vm = this;
      vm.$onInit = function () {
        vm.ngModel.$render = function () { vm.value = vm.ngModel.$viewValue; };
      };
      vm.pick = function (n) {
        vm.value = n;
        vm.ngModel.$setViewValue(n, 'click');
      };
    }
  });
describe('appStars', function () {
  beforeEach(module('inputsStars'));
  it('takes part in the form', inject(function ($compile, $rootScope) {
    var el = $compile('<form name="f"><app-stars name="s" ng-model="m.stars" required></app-stars></form>')($rootScope);
    $rootScope.$digest();
    expect($rootScope.f.s.$error.required).toBe(true);
    el.find('button').eq(1).triggerHandler('click');
    expect($rootScope.m.stars).toBe(2);
    expect($rootScope.f.$valid).toBe(true);
  }));
});
```

For an object or array value, pass a copy to `$setViewValue` (mutating and passing the same reference does nothing), and override `$isEmpty` so that `required` rejects `[]`.

## Wrapping a third-party widget

```js
angular.module('app').directive('appPicker', function () {
  return {
    require: 'ngModel',
    link: function (scope, element, attrs, ngModel) {
      var picker = new Picker(element[0]);        // your library
      ngModel.$render = function () {
        picker.set(ngModel.$viewValue || null);
      };
      picker.on('change', function (value) {
        ngModel.$setViewValue(value);             // starts a digest itself if none is running
      });
      picker.on('close', function () {
        scope.$applyAsync(function () { ngModel.$setTouched(); });
      });
      scope.$on('$destroy', function () { picker.destroy(); });
    }
  };
});
```

- Outside a digest, `$setViewValue` calls `$apply` itself; wrapping it is unnecessary. Other scope changes in the callback still need it.
- If `picker.set` fires `change` synchronously, ignore events during `$render`, or the control becomes dirty without user action.
- With `updateOn` lacking `default`, `$setViewValue` only stages the value until one of the listed events fires on the host element.

Give a custom control a role, a focusable element, keyboard handling and a label: see [accessibility.md](accessibility.md).

## Pitfalls

- `ngModel` requires an assignable expression (`[ngModel:nonassign]` otherwise), except with `getterSetter`.
- Reading `$viewValue` or `$modelValue` in `link` is too early: the first `$render` happens in the following digest.
- A component that does not require `ngModel` never receives or reports the value of its `ng-model`, and no error is raised.
- A parser that returns `undefined` for empty input turns "empty" into a parse error. Return `null` or `''`.
- `$setValidity` keys set by hand stay until you clear them.

## See also

- [Forms and validation](forms-and-validation.md)
- [Directives](directives.md)
- [Components](components.md)
- [`NgModelController` API](https://docs.angularjs.org/api/ng/type/ngModel.NgModelController)
