# Rubric: add-component-1.5

1. Does the component follow the project's shape: `.component`, `'<'` input, `'&'` output called with `{tags: ...}`, `$ctrl`, `$inject` where needed, ES5, IIFE, its own file added to `index.html`?
2. Is state initialized in lifecycle hooks that 1.5.8 has, without relying on anything that would break when bindings stop being pre-assigned?
3. Is the input treated as immutable, including when the save fails or the parent does not update?
4. Does the page save through the existing `bookService.save` path without duplicating it?
5. Is the change limited to the feature?
6. Does it state honestly that it could or could not run the app on 1.5.8?
