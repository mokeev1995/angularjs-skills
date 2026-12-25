# Rubric: infdig-grouping

1. Is the fix limited to how the grouped data is produced and consumed, without rewriting unrelated code?
2. Does the explanation say that the watched function returns new objects on every digest, so dirty checking never settles?
3. Is the grouping recomputed at defined points or with a cheap, correct change detection, and not cached in a way that goes stale?
4. Does it avoid masking the problem (raising the TTL, `::` one-time binding, an unexplained deep watch of a large list)?
5. Does it follow the project's ES5, `$inject` and `vm` conventions and keep the markup classes?
6. Does it state honestly what was run and what was not?
