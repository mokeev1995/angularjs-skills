# jqLite and jQuery

Use this when working with `angular.element`, when a jQuery method is missing or behaves differently, or when wrapping a jQuery plugin.

## Which one is in use

`angular.element` **is** jQuery if `window.jQuery` exists when `angular.js` executes; otherwise it is jqLite, AngularJS's small subset. Loading jQuery afterwards changes nothing. Check in the browser: `angular.element === window.jQuery`.

- Order: jQuery, then AngularJS, then plugins and application code. With a bundler, make sure jQuery is on `window` before `angular` is required.
- `ng-jq` (1.4+) on an element *before* the AngularJS script tag overrides the choice: empty forces jqLite, `ng-jq="name"` uses `window[name]`.
- 1.8 supports jQuery 2.1+; the project recommends 3.5.1 or later for security.
- Directive `element` arguments are already wrapped. Do not wrap them again with `$(...)`.

## jqLite methods

`addClass`, `after`, `append`, `attr`, `bind`, `children`, `clone`, `contents`, `css`, `data`, `detach`, `empty`, `eq`, `find`, `hasClass`, `html`, `next`, `on`, `off`, `one`, `parent`, `prepend`, `prop`, `ready`, `remove`, `removeAttr`, `removeData`, `removeClass`, `replaceWith`, `text`, `toggleClass`, `triggerHandler`, `unbind`, `val`, `wrap`.

Added by AngularJS (also on jQuery): `scope()`, `isolateScope()`, `controller(name)`, `injector()`, `inheritedData()`. `scope()` and `isolateScope()` need debug data, which production builds often disable; use them in tests and the console only.

There is **no** `closest`, `is`, `siblings`, `prev`, `each`, `filter`, `not`, `trigger`, `width`, `height`, `offset`, `show`, `hide`, `focus`, `$.ajax`. Use the DOM node `element[0]`.

## Differences from jQuery

| jqLite | jQuery habit that fails |
| --- | --- |
| `find(tagName)` only | `find('.row')` returns nothing |
| `angular.element('<div>')` creates HTML | `angular.element('.row')` throws `jqLite:nosel` |
| `children()`, `next()`, `parent()` | no selector argument |
| `on(events, handler)` | delegation or event data throws `jqLite:onargs`; `'click.ns'` is not a namespace |
| `css()` reads inline styles only | computed values need `getComputedStyle(element[0])` |
| `css('width', 10)` sets nothing | add units: `'10px'` |
| `data('id')` reads stored data only | it does not read `data-id` attributes; use `attr('data-id')` |
| `addClass`, `toggleClass`, `attr` | no function arguments |

To find elements:

```js
var row = element[0].querySelector('.row');              // inside a directive
var el = angular.element(document.querySelector('#app')); // in tests or the console
var body = $document.find('body');                       // tag name
```

Getters read the first element of a collection; `text()` concatenates all.

## data keys

`data()` camelCases `-x` to `X` when storing and reading (1.6+, as jQuery 3): `data('user-id', 1)` is read by `data('userId')`, and `data()` lists `userId`. The same rule applies to `css()` names.

## $destroy on elements

jqLite, or jQuery with AngularJS loaded after it, fires a `$destroy` event on every node removed through `remove()`, `empty()`, `html(value)` or `replaceWith()`, including descendants, and then drops their data and handlers. `detach()` keeps them and fires nothing. Native `removeChild`, `innerHTML =` or a library that bypasses jQuery fire nothing and leave the data behind. So does jqLite's `text(value)` on an element with children; call `empty()` first.

The element event and the scope event are separate: `element.on('$destroy')` does not mean the scope was destroyed, and `scope.$destroy()` leaves the element in place. The order varies: `ng-if` and `ng-switch` destroy the scope first, `ng-repeat` removes the element first, and by the time of the scope event its data is gone. Destroy a widget that keeps state in element data on the element event.

```js
// @example jqlite-destroy-event
describe('$destroy', function () {
  it('fires for DOM APIs of jqLite only', function () {
    var gone = jasmine.createSpy('gone');
    var box = angular.element('<div><i></i></div>');
    var child = box.find('i');
    child.on('$destroy', gone);
    box.detach();
    expect(gone).not.toHaveBeenCalled();
    box.empty();
    expect(gone).toHaveBeenCalled();
    expect(box.data('missing')).toBeUndefined();
    expect(angular.element('<div data-id="5"></div>').data('id')).toBeUndefined();
  });
});
```

## triggerHandler

jqLite has no `trigger`. `triggerHandler(name, extraArgsArray)` calls only handlers bound through jqLite with a synthetic event, on every element of the collection (jQuery: the first only). It does not bubble, does not run native `addEventListener` handlers and does not perform the default action. In tests:

- `ng-click`: `triggerHandler('click')`; for bubbling or checkbox behavior use `element[0].click()` on a node attached to the document.
- `ng-model` text input: `element.val('x').triggerHandler('change')`.
- Custom event object: `triggerHandler({ type: 'keydown', which: 13 })`.

`on` handlers run outside the digest: wrap scope changes in `$apply` (see [scopes-and-digest.md](scopes-and-digest.md)).

## Wrapping a jQuery plugin

One directive per plugin: initialize in `link`, push model changes in, pull widget events out with `$applyAsync`, destroy on the element's `$destroy` event, while the plugin's data still exists.

```js
angular.module('app').directive('appDatepicker', [function () {
  return {
    require: 'ngModel',
    link: function (scope, element, attrs, ngModel) {
      element.datepicker({
        onSelect: function (text) {
          scope.$applyAsync(function () { ngModel.$setViewValue(text); });
        }
      });
      ngModel.$render = function () {
        element.datepicker('setDate', ngModel.$viewValue || null);
      };
      element.on('$destroy', function () { element.datepicker('destroy'); });
    }
  };
}]);
```

- Method names such as `setDate` belong to the plugin; check its installed version.
- If the plugin reads rendered children (options from `ng-repeat`), initialize or refresh after they render, with `scope.$watchCollection` plus `$timeout`.
- If it moves nodes to `body` (dropdowns, modals), its `destroy` must remove them; `element.remove()` will not.
- Do not let both AngularJS and the plugin manage the same child nodes.
- `$applyAsync` is safe when the plugin calls back synchronously from a call made inside a digest, where `$apply` throws `inprog`.

See [custom-inputs.md](custom-inputs.md) for `ngModelController`.

## Self-closing tags (1.8)

jqLite no longer expands `<div/>` to `<div></div>` when it builds nodes from a string, as in `angular.element(str)`, `.append(str)` or `$compile(str)`. The browser then nests the following siblings inside the element, so `'<app-a/><app-b/>'` becomes `app-b` inside `app-a`. jQuery 3.5+ behaves the same. Write explicit end tags.

`angular.UNSAFE_restoreLegacyJqLiteXHTMLReplacement()` (1.8+) restores the old jqLite behavior and reopens an XSS hole. Do not add it; fix the markup.

```js
// @example jqlite-self-closing
describe('self-closing tags', function () {
  it('are not expanded', function () {
    var nodes = angular.element('<div/><span></span>');
    expect(nodes.length).toBe(1);
    expect(nodes.children().length).toBe(1);
  });
});
```

## Pitfalls

- `element.html(userText)` is an XSS sink. Use `text()`, or `ng-bind` and `ng-bind-html`.
- DOM manipulation in controllers or services: move it to a directive or `$postLink`.
- `element.html(tpl)` does not compile directives; call `$compile(element.contents())(scope)`.
- Code that works only because jQuery happens to be loaded breaks when the script order changes.

## See also

- [Directives](directives.md)
- [Components](components.md)
- [Security](security.md)
- [Testing](testing.md)
- [`angular.element` API](https://docs.angularjs.org/api/ng/function/angular.element)
