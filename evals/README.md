# Evals

Eight maintenance tasks for comparing coding agents that work with and without the skills.

## Layout

- `tasks/<id>/prompt.md`: the only text the agent gets.
- `tasks/<id>/workspace/`: the app the agent edits.
- `tasks/<id>/check.mjs`: hidden behavior checks. Prints `{"checks":[{"name","pass","detail"}]}`.
- `tasks/<id>/rubric.md`: yes/no criteria for a human or model judge.
- `lib/app.mjs`: loads a workspace into jsdom with AngularJS 1.8.3, a virtual clock and a fake server.
- `check-all.mjs`: runs all checkers concurrently.

## Run a check

Install the repository's dependencies with `npm ci`, then:

```bash
node evals/tasks/rootscope-leak/check.mjs /path/to/finished-workspace
node evals/check-all.mjs /path/to/finished   # expects /path/to/finished/<task-id>/
```

## Compare with and without the skills

1. Copy each `workspace/` to `<run>/<task-id>/` outside this repository, once per arm and trial. The agent must not see `check.mjs`, `rubric.md`, mutants or reference solutions.
2. Start a fresh agent session in that directory with `prompt.md` as the message. Make the skills available in one arm only. Check that no user-level skill, plugin or memory leaks into the baseline.
3. Keep the model, effort, permissions and time limit the same. Run several trials per task and arm; one trial says little.
4. Run `check-all.mjs` on each run directory.
5. Give a judge the rubric, the diff against the original workspace and the agent's final message. Hide which arm it is.
6. Compare the pass rate and rubric score per task, and also tokens and time.

## Limits

- Everything runs on AngularJS 1.8.3, whatever version a task declares. APIs that were removed or changed after that version cannot be exercised as they would be on the real one.
- Scripts are loaded in `index.html` order. A new file must have a script tag. A solution that adds a build step, a transpiler or a new library other than an official AngularJS module fails.
- `minified-unpr` uses strict DI as a stand-in for the production build and does not run a minifier.
- `httpbackend-spec` runs specs on `tests/jasmine-lite.mjs`, a subset of Jasmine. Read a failure there before blaming the spec.
- `add-component-1.5` relies on fixed element behavior (a text box, an Add button, one remove button per tag).
