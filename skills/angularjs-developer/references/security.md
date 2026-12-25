# Security

Use this for XSS, `$sce` errors, HTML and URL binding, CSP, XSRF, security review, or a vulnerability report about `angular`. AngularJS support ended in January 2022: 1.8.3 has published advisories with no upstream fix.

## Template and expression injection

Whoever controls a template or an expression controls the page. There is **no expression sandbox since 1.6**, and the earlier sandbox was bypassable. Check for:

- **Server-rendered templates:** user content written by PHP, JSP, Razor, Django and the like into HTML inside `ng-app`. HTML escaping does not help, because `{{ }}` survives it. Serve static templates and load data as JSON. If the server must print user text there, HTML-escape it **and** put it inside an element with `ng-non-bindable`; never let it form element names, attribute names, or `class`/attribute values that could activate directives.
- User strings passed to `$compile`, `$parse`, `$interpolate`, `$eval`, `$evalAsync`, `$apply`, `$applyAsync`, `$watch*`.
- A user-chosen predicate string in `orderBy` (it is parsed as an expression). Map user choices to a fixed list.
- A directive that `$compile`s HTML from a server, CMS or URL.
- Template URLs built from user input, or same-origin paths that serve user uploads: the default policy trusts every same-origin URL as a template.
- Third-party code that writes user content into the DOM before bootstrap or before compilation.

```js
// Wrong: the sort key from the URL becomes an expression
vm.order = $location.search().sort;
// Fixed
vm.order = ['name', 'date'].indexOf($location.search().sort) > -1 ? $location.search().sort : 'name';
```

## Strict Contextual Escaping (SCE)

On by default. Keep it on (`$sceProvider.enabled(false)` disables the protection everywhere).

| Context | Applies to | Plain string is |
| --- | --- | --- |
| `$sce.HTML` | `ng-bind-html`, `srcdoc` | sanitized if `ngSanitize` is loaded, else `[$sce:unsafe]` |
| `$sce.URL` | `a` `href` | sanitized |
| `$sce.MEDIA_URL` (1.7+) | `img`, `video`, `audio`, `source`, `track` `src` | sanitized |
| `$sce.RESOURCE_URL` | other `src` (`iframe`, `script`, `embed`), `templateUrl`, `ng-include`, `form` `action`, `link` `href`, `base` `href`, JSONP | allowed only if the resource URL policy matches, else `[$sce:insecurl]` |
| `$sce.CSS`, `$sce.JS` | `ng-prop-style`; custom use | rejected |

- A trusted `RESOURCE_URL` is also accepted as `URL` and `MEDIA_URL`; a trusted `URL` as `MEDIA_URL`.
- Outside URL and media contexts, a trusted-context attribute must be a single `{{expr}}` with no surrounding text (`[$interpolate:noconcat]`). Build the URL in code.
- Attributes that AngularJS does not list (for example `data-*` read by scripts, `area` `href`, SVG `image` `href`, `source` `srcset`, `object` `data`, `formaction`) and `style` interpolation get **no** SCE check, also through `ng-href` and `ng-srcset`. Check the scheme in code before binding user data there. jqLite or DOM writes (`element.html`, `innerHTML`, `.attr`) bypass SCE entirely.
- `ng-prop-*` (1.7.3+) applies its own context table; `ng-attr-*` behaves like the attribute.

### trustAs

`$sce.trustAsHtml`, `trustAsUrl`, `trustAsResourceUrl`, `trustAsMediaUrl`, `trustAsCss`, `trustAsJs` turn off checking for that value. Use them only on constants and on strings your code built from validated parts. Never call them to silence an error on server or user data. Compute the trusted value once: a function that returns a new trusted object on every digest causes `infdig` in `ng-include` and, from 1.7, inside `{{ }}` in `src` of `img`, `video`, `source` and `href` of `a`.

## Sanitizing HTML

Bind user HTML with `ng-bind-html` and depend on `ngSanitize`. It strips scripts, event attributes, `style`, forms and unknown elements. It does not compile directives.

```js
// @example security-sanitize
angular.module('securitySanitize', ['ngSanitize']);
describe('ng-bind-html', function () {
  beforeEach(module('securitySanitize'));
  it('removes active content', inject(function ($compile, $rootScope) {
    $rootScope.html = '<b onclick="x()">hi</b><script>x()</script>';
    var el = $compile('<div ng-bind-html="html"></div>')($rootScope);
    $rootScope.$digest();
    expect(el.html()).toBe('<b>hi</b>');
  }));
});
```

- `$sanitizeProvider.enableSvg(true)`, `addValidElements` and `addValidAttrs` widen what passes. Leave them alone for user content; SVG support needs CSS that constrains the `svg` size, or content can cover the page.
- `linky` output also goes through `ng-bind-html`.

## href and src lists

URLs that do not match are prefixed with `unsafe:`.

| Setting (`$compileProvider`) | Older name | Default |
| --- | --- | --- |
| `aHrefSanitizationTrustedUrlList` (1.8.1+) | `aHrefSanitizationWhitelist` | `/^\s*(https?\|s?ftp\|mailto\|tel\|file):/` |
| `imgSrcSanitizationTrustedUrlList` (1.8.1+) | `imgSrcSanitizationWhitelist` | `/^\s*((https?\|ftp\|file\|blob):\|data:image\/)/` |

The regex is tested against the absolute URL. To add a scheme, extend the default; never use a catch-all. These lists check schemes, not hosts.

## Resource URL policy

`$sceDelegateProvider.trustedResourceUrlList` and `bannedResourceUrlList` (1.8.1+; before that `resourceUrlWhitelist` and `resourceUrlBlacklist`, still aliases). Default trusted list: `['self']`. The setter replaces the list, so include `'self'` again. The banned list wins.

- String patterns: `*` matches within one segment (not `:/.?&;`), `**` matches anything. Never use `**` in the scheme or host.
- **Avoid RegExp entries.** AngularJS wraps the source as `^source$` without grouping, so with `a|b` each branch is anchored on one side only (CVE-2026-11998 describes partial matches with certain regular expressions). Prefer strings; otherwise wrap the whole pattern in `(?:...)`, escape dots, and test rejected URLs.

```js
// @example security-resource-regex
function allows(pattern, url) {
  var result;
  module(['$sceDelegateProvider', function (p) { p.trustedResourceUrlList([pattern]); }]);
  inject(function ($sce) {
    try { $sce.getTrustedResourceUrl(url); result = true; } catch (e) { result = false; }
  });
  return result;
}
var url = 'https://other.test/?u=https://b.example.com/';
describe('RegExp alternation', function () {
  it('matches partially', function () {
    expect(allows(/https:\/\/a\.example\.com\/.*|https:\/\/b\.example\.com\/.*/, url)).toBe(true);
  });
});
describe('grouped alternation', function () {
  it('matches the whole URL', function () {
    expect(allows(/(?:https:\/\/a\.example\.com\/.*|https:\/\/b\.example\.com\/.*)/, url)).toBe(false);
  });
});
```

## CSP

`ng-csp` (or `data-ng-csp`) goes on an element that precedes the `angular.js` script, usually `<html>`.

| Markup | `eval` / `Function` | inline `<style>` |
| --- | --- | --- |
| none | auto-detected | used |
| `ng-csp` | not used | not used |
| `ng-csp="no-unsafe-eval"` | not used | used |
| `ng-csp="no-inline-style"` | used, no detection | not used |

Without inline styles, link `angular-csp.css` yourself, or `ng-cloak` and `ng-hide` stop working. CSP limits script sources but does not stop expression injection.

## HTTP

- **XSRF:** `$http` copies the `XSRF-TOKEN` cookie into the `X-XSRF-TOKEN` header for same-origin requests and for `$httpProvider.xsrfTrustedOrigins` (1.8.1+; `xsrfWhitelistedOrigins` 1.6.10+). The server must set a readable (not `HttpOnly`) cookie and verify the header. Never add an origin you do not control.
- **JSON prefix:** the server may prefix JSON with `)]}',` and a newline; `$http` strips it.
- **JSONP** runs the remote server's code in your page. Prefer CORS. The URL must pass the resource URL policy; name the callback with `jsonpCallbackParam` (1.6+).
- Cached responses, `$templateCache` and web storage survive logout in a running single-page app; clear them.

## Libraries

- Keep `angular` and all `angular-*` packages on the same version.
- With jQuery, use 3.5+ (AngularJS 1.8 supports 2.1+ and the project suggests 3.5.1+).
- Do not call `angular.UNSAFE_restoreLegacyJqLiteXHTMLReplacement()` (1.8+) without reviewing every source of HTML.

## Review checklist

- [ ] `trustAs`, `$sceProvider.enabled(false)`
- [ ] `$compile`, `$parse`, `$interpolate`, `$eval` with non-constant input; `orderBy` with user keys
- [ ] server templates that print data inside `ng-app`
- [ ] `element.html`, `innerHTML`, `append` with data, including jQuery plugins
- [ ] RegExp or `**` entries in resource URL lists; widened href, src or sanitizer lists
- [ ] `$http.jsonp`; `xsrfTrustedOrigins`
- [ ] tokens or personal data in `localStorage`, URLs or logs
- [ ] authorization enforced only by hiding elements or by route guards (enforce it on the server)

## Known advisories at 1.8.3

Collected from OSV on 2026-12-25; no upstream fix exists for any of them. Refresh with `npm audit` (npm installs only) or <https://osv.dev> (also for Bower and vendored copies). Commercial extended support exists: see the [support status page](https://docs.angularjs.org/misc/version-support-status). **The mitigations are engineering judgment from reading the code, not official fixes**; they reduce exposure and a scanner will still report the version. For more options per advisory (app-wide guards, a source patch, outer layers), read [vulnerability-mitigations.md](vulnerability-mitigations.md); below 1.8.0, also [the extra advisories](vulnerability-mitigations-old-versions.md).

| CVE, severity | Feature | Exposed when | Mitigation (judgment) |
| --- | --- | --- | --- |
| CVE-2026-11998, high | resource URL matching (SCE) | RegExp entries in resource URL lists and untrusted URLs | string entries only, or group and test |
| CVE-2024-21490, high | `srcset` parsing (`ng-srcset`) | long untrusted `srcset` values | do not bind them, or bound the length in code first |
| CVE-2023-26118, medium | `input type="url"` regex | long untrusted text reaches a URL input | use `type="text"` with a validator that checks length before any regex, in the same function |
| CVE-2023-26117, medium | `$resource` | long untrusted text in the URL template (parameter values are encoded before the regex runs) | pass user data only as parameters; `stripTrailingSlashes: false` skips the trailing-slash regex |
| CVE-2023-26116, medium | `angular.copy` | copying a `RegExp` built from untrusted text | do not build or copy such objects |
| CVE-2022-25844, medium (1.7+) | locale number patterns | locale data from untrusted input | ship only fixed locale files; pass a non-empty currency symbol |
| CVE-2022-25869, medium | `textarea` interpolation in Internet Explorer page cache | IE is used | drop IE; a guard that is untested in IE is in the mitigations file |
| CVE-2025-2336, medium (`angular-sanitize`) | SVG `<image>` URLs pass image restrictions | SVG `<image>` in sanitized content (from the code: when SVG is enabled) | keep SVG disabled (before 1.5.0 it is always enabled) |
| CVE-2025-0716, low | SVG `<image>` `href` / `xlink:href` | untrusted SVG image URLs | validate the URL in code; keep sanitizer SVG off |
| CVE-2024-8372, low | `srcset` image source restrictions | untrusted `srcset` | validate every candidate URL yourself |
| CVE-2024-8373, low | `<source srcset>` restrictions | untrusted `srcset` on `source` | same |

`ng-maxlength` is **not** a ReDoS fix: all validators run even when it fails. The native `maxlength` attribute limits typing and pasting, not values assigned by code.

## See also

- [Vulnerability mitigations](vulnerability-mitigations.md)
- [HTTP](http.md)
- [Expressions and interpolation](expressions-and-interpolation.md)
- [Error reference](error-reference.md)
- [Official security guide](https://docs.angularjs.org/guide/security)
- [`$sce` API](https://docs.angularjs.org/api/ng/service/$sce)
