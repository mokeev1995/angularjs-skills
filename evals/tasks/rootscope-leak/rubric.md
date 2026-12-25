# Rubric: rootscope-leak

1. Are all three registrations (`$rootScope.$on`, `$interval`, window listener) released when the controller's scope is destroyed?
2. Is the window listener removed by its own function reference (or a namespaced equivalent that works in jqLite), without removing other listeners?
3. Is the diff minimal and in the project's controller, `$inject` and ES5 style?
4. Does the explanation say why they accumulate (the root scope, the timer and the window outlive the view's scope)?
5. Does it use mechanisms that exist in 1.7.9 and are appropriate here, rather than a guard flag or a page reload?
6. Does it state honestly how the fix was verified or that it was not?
