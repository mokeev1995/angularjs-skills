# Contributing to angularjs-skills

Agent Skills for maintaining legacy AngularJS (1.x) applications. The baseline is AngularJS **1.8.3**, the final release.

## Layout

- `skills/<name>/SKILL.md`: short router. States the workflow and says which reference to read for which task.
- `skills/<name>/references/*.md`: one topic per file, loaded on demand.
- `tests/`: runs the runnable examples from the skills against real AngularJS 1.8.3.
- `evals/`: tasks for comparing agent output with and without the skills.
- `scripts/validate.mjs`: format, size, and link checks.

Run `npm test` before committing. It runs the validator and the examples.

## Who the text is for

The reader is a coding agent that already knows JavaScript and has a vague, often mixed-up memory of AngularJS. Write what changes its behavior: exact names, signatures, defaults, ordering, version differences, traps, and how to diagnose them. Skip history, motivation, and general programming advice.

## Rules for references

1. English. Direct, complete sentences. Prefer imperatives ("Annotate", "Return the promise").
2. Start with `# Title`, then one or two sentences on when to use the file. No frontmatter in references.
3. At most 250 lines. Exempt: `error-reference.md`. `SKILL.md`: at most 200 lines. Do not pad; 80 to 180 lines is typical.
4. Order: the default way to do it, then variants, then a `## Pitfalls` section, then `## See also` with links to sibling references and the official page.
5. Every technical claim must be true for 1.8.3 and checked against the source or docs at tag `v1.8.3`. Never rely on memory.
6. Mark version differences inline when the behavior is not the same across 1.x: `(1.5+)`, `(removed in 1.7)`. Many projects run older versions.
7. Never use Angular 2+ syntax or concepts (`*ngIf`, `[prop]`, `@Input`, RxJS), except to warn against them.
8. Write in your own words. Do not paste documentation prose.
9. Link official pages as `https://docs.angularjs.org/...`. Link siblings with relative paths. Only link to files that exist.
10. The reader may have no internet access. Put everything needed for the work into the references; a link is an extra, never the only source. `api-*.md` files hold complete signatures, options and defaults; topic files hold usage and traps.
11. Do not recommend rewriting to another framework. The reader is maintaining this code.

## Rules for examples

- ES5 by default (`function`, `var`), because many legacy builds have no transpiler. Array annotation or `$inject` for every injectable.
- Keep them minimal, realistic, and complete enough to copy.
- Fence with `js`, `html`, `bash`, or `json`. Show wrong code only next to its fix, with `// Wrong` or `<!-- Wrong -->` on its first line.
- A `js` block that runs on its own against AngularJS 1.8.3 starts with `// @example <kebab-id>`, unique across the repository. The tests load it in jsdom with `angular`, all official modules, and Jasmine-style globals, and fail if it throws. Mark blocks that define modules and components when they are self-contained.
