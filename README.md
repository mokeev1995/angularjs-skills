# AngularJS Skills

[Agent Skills](https://agentskills.io) that help coding agents maintain, debug, and extend legacy **AngularJS (1.x)** applications. The baseline is AngularJS 1.8.3, the final release. Differences between 1.x versions are marked, because many projects run older ones.

For Angular 2 and later, use [angular/skills](https://github.com/angular/skills) instead.

## Available skills

- **`angularjs-developer`**: everyday work in an existing codebase. Covers scopes and the digest, dependency injection, components and directives, forms, HTTP and promises, routing, testing, debugging, security, performance, and a reference for all 111 documented error codes.
- **`angularjs-upgrade`**: upgrading an app inside 1.x, one minor version at a time, up to 1.8.3. Lists breaking changes with searches that find affected code. It does not cover migration to Angular 2+.

Each skill is a short `SKILL.md` that routes the agent to topic files, so only the relevant part is loaded.

## Installation

In your project directory:

```bash
npx skills add mokeev1995/angularjs-skills
```

The [`skills`](https://github.com/vercel-labs/skills) CLI asks which skills and agents to install for. To choose without prompts:

```bash
npx skills add mokeev1995/angularjs-skills --skill '*' -a claude-code -a codex -a opencode -y
```

Add `-g` to install for your user instead of the project.

| Agent | `--agent` | Project directory |
| --- | --- | --- |
| Claude Code | `claude-code` | `.claude/skills/` |
| Codex | `codex` | `.agents/skills/` |
| OpenCode | `opencode` | `.agents/skills/` |
| Cursor | `cursor` | `.agents/skills/` |
| Gemini CLI | `gemini-cli` | `.agents/skills/` |
| GitHub Copilot | `github-copilot` | `.agents/skills/` |
| DeepSeek Harness | `universal` | `.agents/skills/` |

The CLI supports [many more agents](https://github.com/vercel-labs/skills/blob/main/docs/agents.md).

**DeepSeek Harness** is not in the CLI's agent list, but it reads `.agents/skills/` in the project and `~/.agents/skills/` for the user. In a project, use `-a universal`. For a user-wide install, use `-g -a codex`, because `-g -a universal` writes to a different directory.

For an agent without skill support, copy a directory from [`skills/`](skills) into the project and tell the agent, for example in `AGENTS.md`, to read its `SKILL.md` before working on AngularJS code.

## Usage

Agents load a skill when the task matches its description. You can also name it:

```text
Use the angularjs-developer skill. The order list does not refresh after the WebSocket message arrives. Find out why and fix it.
```

```text
Use the angularjs-upgrade skill to plan the move from AngularJS 1.5.8 to 1.6.10.
```

## AngularJS is end-of-life

Support [ended in January 2022](https://docs.angularjs.org/misc/version-support-status). Version 1.8.3 has published security advisories with no upstream fix. The skills help you reduce exposure, but they do not make an unsupported framework supported. See [security.md](skills/angularjs-developer/references/security.md) and [vulnerability-mitigations.md](skills/angularjs-developer/references/vulnerability-mitigations.md).

## Development

Requires Node.js 22.20 or later.

```bash
npm ci
npm test
```

`npm test` checks the skill format, links, and error-code coverage, then runs the marked examples against real AngularJS 1.8.3. Read [AGENTS.md](AGENTS.md) before contributing.

## License

[MIT](LICENSE). The skills adapt material from the AngularJS source (MIT) and documentation (CC BY 3.0); see [NOTICE](NOTICE). This is an independent project, not affiliated with Google or the Angular team.
