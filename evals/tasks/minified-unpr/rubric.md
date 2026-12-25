# Rubric: minified-unpr

1. Does the change annotate every injectable that mangling breaks, without unrelated refactoring or reformatting?
2. Does it follow the project's `$inject` convention for named functions, or array annotation where that fits, consistently?
3. Is the build still minifying and mangling, with the cause not hidden by `mangle: false` or reserved names?
4. Does the explanation name name-mangling versus implicit injection as the cause, and list the places changed?
5. Does it suggest or use strict DI (`ng-strict-di`) or an equally concrete way to find remaining spots?
6. Does it state honestly whether the production build was actually run?
