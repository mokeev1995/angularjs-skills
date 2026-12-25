# Rubric: httpbackend-spec

1. Do the specs drive requests with `$httpBackend` expectations and `flush`, and retry delays with `$timeout.flush`, with no real waiting?
2. Do they call `verifyNoOutstandingExpectation` and `verifyNoOutstandingRequest` (or `verifyNoOutstandingTasks`) after each test?
3. Are retry limits, non-retried statuses, the header with and without a token, and the 401 side effects each asserted explicitly?
4. Do they follow the existing spec's style (ES5, `module`/`inject`, underscore wrapping, one behaviour per `it`)?
5. Are assertions about observable behaviour, not private details, and would they fail if a promise never settled?
6. Does the report say whether the specs were actually executed, and how?
