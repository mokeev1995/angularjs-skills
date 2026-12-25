# Rubric: upgrade-1.5-to-1.6

1. Is each `.success`/`.error` replaced by `then`/`catch` that reads `response.data`, `response.status` and `response.headers` correctly?
2. Are binding-dependent statements moved to `$onInit`, without compatibility switches?
3. Is JSONP migrated with the URL explicitly trusted narrowly (`$sce.trustAsResourceUrl` or a specific trusted list entry) and `jsonpCallbackParam`?
4. Is the hash prefix change handled deliberately, with the effect on existing bookmarks explained?
5. Is the diff limited to the upgrade, in the project's style?
6. Does the report list the breaking changes it handled and say that 1.6.10 itself was or was not installed and run?
