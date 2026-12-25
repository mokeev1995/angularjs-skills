# Upgrading 1.7.9 to 1.8.3

Read this for the last step. It has one breaking change, a security fix in jqLite, plus renamed configuration methods that are optional but worth doing now.

Set `angular` and every `angular-*` package to `1.8.3`. Search commands use `src/` for the application's own code.

## Most likely to break

### Self-closing tags in HTML strings (1.8.0)

jqLite no longer rewrites `<div />` to `<div></div>` in HTML strings that it parses: `angular.element()`, `.append()` and the other insertion methods, `$compile(string)`, and templates of `replace: true` directives. The browser parser treats `<div />` as an open tag, so following siblings become children. `.html()` and ordinary directive templates never rewrote these tags and behave as before.

```bash
grep -rniE "<(a|abbr|article|aside|b|button|canvas|dd|div|dl|dt|em|footer|form|h[1-6]|header|i|iframe|label|li|main|nav|ol|option|p|pre|script|section|select|span|strong|table|tbody|td|textarea|tfoot|th|thead|tr|ul|video|[a-z]+-[a-z0-9-]+)([[:space:]]([^<>\"']|\"[^\"]*\"|'[^']*')*)?/>" src/
```

The search also matches templates; fix those too, but they can only have changed if one of the paths above parses them. A match matters only if something follows the tag inside the same string or parent. The search misses tags split over several lines. Void elements (`<br />`, `<img />`) and SVG or MathML content are fine.

```js
// Wrong: the span ends up inside the div
angular.element('<div class="a" /><span></span>');
// Right
angular.element('<div class="a"></div><span></span>');
```

```js
// @example upgrade-18-self-closing
describe('self-closing tags in 1.8', function () {
  it('nests siblings unless they are closed explicitly', function () {
    var wrong = angular.element('<div /><span></span>');
    expect(wrong.length).toBe(1);
    expect(wrong.children().length).toBe(1);
    expect(angular.element('<div></div><span></span>').length).toBe(2);
  });
});
```

Temporary switch, to be called before any template is processed:

```js
angular.UNSAFE_restoreLegacyJqLiteXHTMLReplacement();
```

It reopens an XSS path for HTML that contains user input. Use it only to ship while you fix the strings, then remove it.

The switch affects jqLite only. If the app loads jQuery, the same change arrived in jQuery 3.5.0 and follows jQuery's rules (see its 3.5 upgrade guide). AngularJS 1.8 supports jQuery 2.1+ and recommends 3.5.1+.

## Renamed in 1.8.1 (not breaking)

The old names still work in 1.8.3. Rename after the bump, because the new names do not exist before 1.8.1.

| Old | New |
| --- | --- |
| `$compileProvider.aHrefSanitizationWhitelist` | `aHrefSanitizationTrustedUrlList` |
| `$compileProvider.imgSrcSanitizationWhitelist` | `imgSrcSanitizationTrustedUrlList` |
| `$sceDelegateProvider.resourceUrlWhitelist` | `trustedResourceUrlList` |
| `$sceDelegateProvider.resourceUrlBlacklist` | `bannedResourceUrlList` |
| `$httpProvider.xsrfWhitelistedOrigins` | `xsrfTrustedOrigins` |

```bash
grep -rnE 'SanitizationWhitelist|resourceUrl(White|Black)list|xsrfWhitelistedOrigins' src/
```

A library that must also run on older versions should keep the old name.

## Done

1.8.3 is the final release. Support ended in January 2022 and published advisories have no upstream fix. Report this to the user instead of presenting the upgrade as making the app secure.

## See also

- [The step before: 1.6 to 1.7](to-1.7.md)
- [Official migration guide](https://docs.angularjs.org/guide/migration)
- [`angular.element` API](https://docs.angularjs.org/api/ng/function/angular.element)
