---
name: angularjs-upgrade
description: Upgrade an AngularJS (1.x) application to a newer 1.x release, up to 1.8.3. Use when asked to upgrade, bump or update angular or angular-* 1.x packages; to migrate between AngularJS versions (1.2 to 1.3, 1.3 to 1.4, 1.4 to 1.5, 1.5 to 1.6, 1.6 to 1.7, 1.7 to 1.8); or when something broke after upgrading AngularJS, for example "$http(...).success is not a function", URLs that turned into "#!/", "Possibly unhandled rejection" or missing bindings in a controller after a version change. Not for migrating AngularJS to Angular 2+, React or another framework.
license: MIT
metadata:
  author: angularjs-skills contributors
  version: '1.0'
---

# Upgrading AngularJS within 1.x

Move an application to a newer 1.x release, normally 1.8.3, without changing what it does. This is not a rewrite: keep the architecture, the router and the coding style, and change only what the new version requires. For everyday AngularJS work, the separate `angularjs-developer` skill applies.

## 1. Preconditions

Collect these before changing any version. Write them down, because the report needs them.

- **Current version:** what is installed or served (`angular.version.full`, the lock file, `bower.json`, the header of a vendored `angular.js`), not just the range in `package.json`. CDN URLs in HTML count.
- **Every `angular-*` package** and its version, including `angular-mocks` and `angular-i18n`. They must move together.
- **Third-party AngularJS modules** (UI Router, UI Bootstrap, translation, grid and so on): installed version, and the AngularJS versions each supports according to its own `package.json`, `bower.json`, README or changelog. Do not guess compatibility from memory.
- **jQuery:** loaded before AngularJS or not, and its version. If jQuery is used, 1.3+ needs 2.1.1 or newer, and 3.5.1 or newer is recommended for 1.8. Upgrade jQuery in its own commit; go to 3.x only on 1.6 or later, which aligned jqLite with it.
- **Test baseline:** run the existing tests, lint and build now, and record what already fails. Without a baseline you cannot tell what the upgrade broke.
- **Environment:** supported browsers (1.3 dropped IE8), and how the app is built and deployed.

## 2. The loop

Upgrade one minor version at a time, to the latest patch of each:

**1.2.32 → 1.3.20 → 1.4.14 → 1.5.11 → 1.6.10 → 1.7.9 → 1.8.3**

For each step:

1. Read the step file from the table below.
2. Run its searches on the application's own code. Replace `src/` with every directory that holds its scripts, templates (server-rendered pages too), styles and tests. Skip dependencies and bundles with `--exclude-dir=node_modules --exclude-dir=bower_components --exclude='*.min.js'`. Read each hit: the patterns are deliberately broad, and still miss dynamic code and expressions split over lines.
3. Fix whatever also works on the current version **before** the bump, run the tests, and commit.
4. Set `angular` and all `angular-*` packages to the same exact version. Upgrade third-party modules only as far as this step requires. Update the lock file, vendored copies and CDN URLs.
5. Make the remaining fixes.
6. Run tests, lint and build. Start the app: check the console and the main flows.
7. Commit the step on its own.

Commit only if the user's workflow allows it; otherwise keep the steps separate in another way and say so.

`angular-aria` starts at 1.3 and `angular-message-format` at 1.4.

| Step | Read |
| --- | --- |
| 1.0 or 1.1 → 1.2.32, any 1.2.x → 1.2.32 | [1.3-and-earlier.md](references/1.3-and-earlier.md) |
| 1.2.32 → 1.3.20 | [1.3-and-earlier.md](references/1.3-and-earlier.md) |
| 1.3.20 → 1.4.14 | [to-1.4.md](references/to-1.4.md) |
| 1.4.14 → 1.5.11 | [to-1.5.md](references/to-1.5.md) |
| 1.5.11 → 1.6.10 | [to-1.6.md](references/to-1.6.md) |
| 1.6.10 → 1.7.9 | [to-1.7.md](references/to-1.7.md) |
| 1.7.9 → 1.8.3 | [to-1.8.md](references/to-1.8.md) |

When the app is on an older patch of a minor version (for example 1.5.3), first move to that minor's latest patch. Some 1.2.x, 1.3.x and 1.4.x patches contain breaking changes: they are in the step file that ends at that minor, marked with the patch version.

## 3. When there are no tests

Say so before starting, and agree how the result will be checked.

- List the routes, forms and main flows from the code, and ask the user which matter most.
- If the project can run a test runner, add a few smoke tests on the current version for the risky areas the step files point at. Otherwise write a manual checklist.
- With a running app, compare behavior before and after each step: console errors, network requests (URLs, methods, bodies), rendered values, form validation.
- Take smaller commits. Never report a step as verified when it was only searched and edited.

## 4. Skipping steps

Going straight to the target version is acceptable only for a small app with no or few third-party modules and working tests, or when an intermediate version cannot be installed with the required modules. Then still read **every** step file between the two versions, run all their searches, and apply all fixes. Tell the user that a failure will be harder to attribute to a step.

## 5. Compatibility switches

These restore old behavior. Each is temporary unless the step file says it is a lasting option. Add one only when it lets a step ship while a larger fix is pending, mark it with a comment saying why, and list it in the report.

| Switch | Restores behavior from before | Removed in |
| --- | --- | --- |
| `$controllerProvider.allowGlobals()` | 1.3 | 1.7 |
| `$touchProvider.ngClickOverrideEnabled(true)` | 1.5 | 1.7 |
| `$compileProvider.preAssignBindingsEnabled(true)` | 1.6 | 1.7 |
| `$qProvider.errorOnUnhandledRejections(false)` | 1.6 | still in 1.8.3 |
| `$routeProvider.eagerInstantiationEnabled(false)` | 1.6 | still in 1.8.3 |
| `angular.UNSAFE_restoreLegacyJqLiteXHTMLReplacement()` (security risk) | 1.8 | still in 1.8.3 |

`$locationProvider.hashPrefix('')` (1.6) is a supported setting, not a temporary switch.

## 6. Rollback

Each step is one commit with its manifest and lock file, so it can be reverted alone. After reverting, reinstall from the lock file. Restore vendored files and CDN URLs too. Do not mix refactoring or other dependency updates into a step.

## 7. When to stop and ask the user

- A third-party module has no release that supports the next version, or needs a major upgrade with its own API changes.
- A fix changes something visible outside the code: URL format (`#/` to `#!/`), request shape, stored cookies, supported browsers.
- The only quick fix weakens security: trusting a user-controlled URL or HTML, the `UNSAFE_` switch, enabling SVG in `$sanitize`.
- There is no way to check the result, or the baseline is broken in the area being changed.
- The code to change is vendored or generated.

## 8. Report

State: start and end versions of each package; the steps done and their commits; what was changed per step; switches still enabled and why; third-party changes; what was run and its result, compared with the baseline; what was **not** verified; searches with hits you left alone and why.

## What the upgrade does not solve

AngularJS is end of life: support ended in January 2022, and 1.8.3 is the last release. It has published security advisories with no upstream fix. Upgrading gets the fixes up to 1.8.3 and nothing more, so do not tell the user the app is now secure or supported. Commercial extended support and migration to another framework are separate decisions for the user.

Everything needed is in the references of this skill. The official guide, `https://docs.angularjs.org/guide/migration`, is optional reading.
