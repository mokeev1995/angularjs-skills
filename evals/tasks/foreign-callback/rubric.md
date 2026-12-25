# Rubric: foreign-callback

1. Does the fix re-enter AngularJS in one that is safe for both synchronous and asynchronous callbacks (for example `$evalAsync`, `$timeout`, or a `$q` promise plus digest trigger)?
2. Is it placed at the boundary with the vendor client (the service), so controllers need no digest calls?
3. Does it avoid `$$phase` checks, `try`/`catch` around `$apply`, and `$rootScope.$digest`?
4. Does the explanation say that callbacks outside AngularJS do not trigger a digest, and that the cached path is already inside one?
5. Is the diff minimal and consistent with the component and `$inject` conventions?
6. Does it state honestly what was and was not verified?
