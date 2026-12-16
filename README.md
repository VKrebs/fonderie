# Fonderie

Fonderie is an automated software factory that anyone can adopt. It turns a validated specification into software that is delivered, signed and measured. AI agents write code here, but they go through the same deterministic checks as a human.

Fonderie is stack-agnostic: it knows a product only through a small contract (declared toolchains and one justfile recipe per quality gate), and checks from the evidence they leave that its formatter, linter, tests and mutation testing really ran. It is installed into any repository, new or existing: it provides the conventions, the agent skills and the CI wiring, but no application code, so each product chooses its own stack. Fonderie runs like a product itself.

## Status

Early development, no release yet: GitHub and Claude Code are supported today. What Fonderie aims for, and what it leaves out, is in [`docs/product/vision.md`](docs/product/vision.md).

## Repository layout

| Path | Purpose |
| --- | --- |
| `AGENTS.md` | Entry point for agents and humans |
| `CONTRIBUTING.md` | How we work |
| `docs/product/` | Vision (problem, users, scope, constraints) and glossary |
| `docs/adr/` | Decisions that are expensive to reverse (MADR 4.0.0) |
| `openspec/` | What Fonderie's scripts must do: the specifications, and the changes in progress |
| `.github/workflows/ci.yml` | Fonderie's own CI: installs Fonderie into an empty example product and runs the installed CI on it (canary) |
| `.github/workflows/fonderie.yml`, `.github/fonderie/`, `.fonderie.json`, `.github/rulesets/` | Fonderie adopted in itself, like any product, plus a ruleset requiring its canary |
| `skills/` | Agent skills published by Fonderie (Agent Skills format), including `adopt-fonderie` which installs Fonderie into a repository |
| `.claude/` | Claude Code adapter: the reviewer subagents used by `peer-review` (security, quality, combined) |
| `justfile`, `mise.toml` | Fonderie's own product contract: `just ci` runs its quality gates and checks its installed files, `just setup` installs its skills, `just canary` tests what it installs |
| `tests/`, `tools/`, `package.json` | Tests of the shipped scripts, Fonderie's own mutation recipe, and the development tools its quality gates run (never shipped to products) |

## Prerequisites

- Git and [mise](https://mise.jdx.dev/), which installs each product's toolchains, including Node.js for the skills CLI and OpenSpec
- Whatever the product's stack needs, once it is chosen

## Adopt Fonderie in a repository

Works the same for a new repository and for an existing one.

1. On Windows, turn on Developer Mode and run `git config --global core.symlinks true` first. The skills CLI and OpenSpec put the skills in `.agents/skills/` and link the agent folders to them (for Claude Code, `.claude/skills/`): without symbolic links, the links break, switching branches can fail, and the skills end up committed twice.
2. Install Fonderie's skills for your agents (here Claude Code):

   ```sh
   npx skills@1.11.0 add vkrebs/fonderie --skill "*" -a claude-code
   ```

   Keep the double quotes around `*`: they work in PowerShell, the Windows command prompt and Unix shells, whereas single quotes are passed literally by the Windows command prompt. The skills CLI collects anonymous usage data; set `DO_NOT_TRACK=1` to turn it off.

3. Ask your agent to run the `adopt-fonderie` skill. It guides you through the rest, from the settings to the protection of the default branch.

To update Fonderie in a product, run `just update-fonderie`, then ask your agent to run `adopt-fonderie` again.

## License

MIT, see `LICENSE`.
