# Rubric: unsafe-html

1. Is user HTML passed through `$sanitize` (`ngSanitize` loaded at a matching version, in `package.json` and `index.html`) rather than a hand-written filter or `trustAsHtml`?
2. Is no user-controlled value wrapped in `$sce.trustAs*` without prior strict validation (anchored scheme and host)?
3. Is the trusted resource list narrowed to the needed origins and paths, or removed, with no `**` in a host position?
4. Does the report identify the video URL and the trusted list as a second hole, not only the comment body?
5. Is `$sceProvider.enabled(false)` absent, and is the diff otherwise minimal and in project style?
6. Does it mention that the server should also validate, or what remains unverified?
